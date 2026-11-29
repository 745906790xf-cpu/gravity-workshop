// The world: bodies, tools, presets and the scoreboard a sandbox keeps
// (parts built, parts toppled, time). Presets are built from one seed so a
// screenshot scene always stages the same way.
import { GROUND_Y, MAX_BODIES, TOOLBAR_HEIGHT, VIEW, WALL } from './config.js';
import { makeBody, stepWorld } from './physics.js';
import { makeRandom, pick } from './random.js';

const BALL_COLORS = ['#ff8a3d', '#ffd166', '#4da3ff', '#37e08b', '#e5484d', '#b388ff'];

export function createWorld(seed = 1) {
  const world = {
    width: VIEW.width,
    height: VIEW.height,
    time: 0,
    gravity: 900,
    wind: 0,
    paused: false,
    bodies: [],
    drag: { body: null, x: 0, y: 0, offX: 0, offY: 0 },
    tool: 'ball',
    presetName: '',
    presetTotal: 0,
    toppled: 0,
    spawned: 0,
    seed,
  };
  addStatic(world, VIEW.width / 2, GROUND_Y + 26, VIEW.width / 2, 26, '#2c3550');
  addStatic(world, WALL / 2, VIEW.height / 2, WALL / 2, VIEW.height / 2, '#2c3550');
  addStatic(world, VIEW.width - WALL / 2, VIEW.height / 2, WALL / 2, VIEW.height / 2, '#2c3550');
  return world;
}

export function addStatic(world, x, y, halfWidth, halfHeight, color) {
  const body = makeBody('box', { x, y, halfWidth, halfHeight, color, isStatic: true, rest: 0.3, friction: 0.8 });
  world.bodies.push(body);
  return body;
}

export function spawnBody(world, tool, x, y, random) {
  if (world.bodies.length >= MAX_BODIES) return null;
  let body = null;
  const angle = random ? (random() - 0.5) * 0.2 : 0;
  if (tool === 'ball') {
    body = makeBody('circle', { x, y, radius: 20 + (random ? random() * 10 : 6), color: pick(random || Math.random, BALL_COLORS), rest: 0.45 });
  } else if (tool === 'bouncy') {
    body = makeBody('circle', { x, y, radius: 16, color: '#37e08b', rest: 0.92, friction: 0.2 });
  } else if (tool === 'box') {
    const size = 20 + (random ? random() * 14 : 8);
    body = makeBody('box', { x, y, halfWidth: size, halfHeight: size, angle, color: '#4da3ff', rest: 0.25 });
  } else if (tool === 'plank') {
    body = makeBody('box', { x, y, halfWidth: 58, halfHeight: 7, angle: angle * 0.5, color: '#c98a4b', rest: 0.2, friction: 0.7 });
  } else if (tool === 'wrecker') {
    body = makeBody('circle', { x, y, radius: 34, color: '#e5484d', rest: 0.2, density: 3.2 });
  } else if (tool === 'static') {
    body = makeBody('box', { x, y, halfWidth: 30, halfHeight: 30, angle, color: '#8b93a7', isStatic: true, rest: 0.3 });
  }
  if (body) {
    body.bornAt = world.time;
    world.bodies.push(body);
    world.spawned++;
  }
  return body;
}

export function eraseAt(world, x, y) {
  let best = null;
  let bestDist = 48;
  for (const body of world.bodies) {
    if (body.isStatic && body.y > GROUND_Y - 40) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const reach = body.kind === 'circle' ? body.radius + 14 : Math.max(body.halfWidth, body.halfHeight) + 10;
    if (dist < Math.max(bestDist, reach) && dist < bestDist + reach) {
      best = body;
      bestDist = dist;
    }
  }
  if (best) {
    world.bodies = world.bodies.filter((b) => b !== best);
    return true;
  }
  return false;
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const body = world.bodies[i];
    if (body.isStatic && body.y > GROUND_Y - 40) continue;
    const dx = x - body.x;
    const dy = y - body.y;
    if (body.kind === 'circle') {
      if (dx * dx + dy * dy <= (body.radius + 6) * (body.radius + 6)) return body;
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= body.halfWidth + 6 && Math.abs(ly) <= body.halfHeight + 6) return body;
    }
  }
  return null;
}

export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.presetName = '';
  world.presetTotal = 0;
  world.toppled = 0;
}

function countToppled(world) {
  let fallen = 0;
  for (const body of world.bodies) {
    if (body.isStatic || !body.label.startsWith('preset')) continue;
    const tipped = Math.abs(((body.angle - body.startAngle) % Math.PI + Math.PI * 3) % (Math.PI * 2) - Math.PI) > 1.0;
    const dropped = body.y - body.startY > 170;
    if (tipped || dropped) fallen++;
  }
  world.toppled = fallen;
}

export function updateScore(world) {
  countToppled(world);
}

function presetBody(world, body) {
  body.label = 'preset';
  world.bodies.push(body);
  world.presetTotal++;
  return body;
}

export function buildPreset(world, name, seed = 1) {
  clearDynamic(world);
  const random = makeRandom(seed);
  world.presetName = name;
  world.seed = seed;
  if (name === 'tower') {
    // A brick tower with a plank roof and balls waiting on top.
    const cx = 640;
    let y = GROUND_Y - 18;
    for (let row = 0; row < 9; row++) {
      const offset = row % 2 === 0 ? 0 : 34;
      for (let col = -1; col <= 1; col++) {
        presetBody(world, makeBody('box', {
          x: cx + col * 68 + offset * (col === 0 ? 0 : 1) * 0 + (row % 2 === 0 ? 0 : -17),
          y, halfWidth: 32, halfHeight: 16,
          color: row % 2 === 0 ? '#c96f4b' : '#d08a4b', rest: 0.2, friction: 0.7,
        }));
      }
      y -= 34;
    }
    presetBody(world, makeBody('box', { x: cx, y: y + 8, halfWidth: 116, halfHeight: 8, color: '#c98a4b', rest: 0.2 }));
    for (let i = 0; i < 3; i++) {
      presetBody(world, makeBody('circle', { x: cx - 60 + i * 60, y: y - 26, radius: 18, color: BALL_COLORS[i], rest: 0.5 }));
    }
    // A wrecker ball swinging in from the side.
    presetBody(world, makeBody('circle', { x: 320, y: 300, radius: 34, color: '#e5484d', rest: 0.2, density: 3.2, vx: 520 }));
  } else if (name === 'bridge') {
    // Two pillars and a plank bridge, with balls rolling over it.
    addStatic(world, 300, GROUND_Y - 70, 26, 70, '#8b93a7');
    addStatic(world, 980, GROUND_Y - 70, 26, 70, '#8b93a7');
    for (let i = 0; i < 9; i++) {
      presetBody(world, makeBody('box', {
        x: 340 + i * 76, y: GROUND_Y - 148, halfWidth: 40, halfHeight: 7,
        color: '#c98a4b', rest: 0.15, friction: 0.6,
      }));
    }
    for (let i = 0; i < 4; i++) {
      presetBody(world, makeBody('circle', { x: 300 + i * 60, y: 380 - i * 20, radius: 19, color: BALL_COLORS[i % BALL_COLORS.length], rest: 0.55 }));
    }
  } else if (name === 'domino') {
    // A domino run curving across the floor, ending at a block pyramid.
    let x = 180;
    let y = GROUND_Y - 58;
    for (let i = 0; i < 14; i++) {
      presetBody(world, makeBody('box', {
        x, y, halfWidth: 7, halfHeight: 56, angle: 0.06,
        color: i % 2 === 0 ? '#4da3ff' : '#ffd166', rest: 0.1, friction: 0.5,
      }));
      x += 46;
      if (i === 6) y -= 2;
    }
    const px = x + 90;
    let py = GROUND_Y - 16;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3 - row; col++) {
        presetBody(world, makeBody('box', {
          x: px + col * 36 + row * 18, y: py, halfWidth: 17, halfHeight: 15,
          color: '#c96f4b', rest: 0.2,
        }));
      }
      py -= 32;
    }
    presetBody(world, makeBody('box', { x: 128, y: GROUND_Y - 58, halfWidth: 7, halfHeight: 56, angle: 0.35, color: '#e5484d', rest: 0.1 }));
  } else if (name === 'car') {
    // A ramp sloping down to the right, ending in mid-air: the little car
    // (box body + two wheel circles) rolls down it and launches off the end.
    addStatic(world, 430, 500, 260, 14, '#8b93a7').angle = 0.25;
    const carY = 400;
    presetBody(world, makeBody('box', { x: 250, y: carY, halfWidth: 52, halfHeight: 16, angle: 0.25, color: '#4da3ff', rest: 0.3, vx: 80 }));
    presetBody(world, makeBody('circle', { x: 216, y: carY + 22, radius: 17, color: '#22242e', rest: 0.4, vx: 80 }));
    presetBody(world, makeBody('circle', { x: 286, y: carY + 22, radius: 17, color: '#22242e', rest: 0.4, vx: 80 }));
    for (let i = 0; i < 5; i++) {
      presetBody(world, makeBody('circle', { x: 780 + i * 44, y: 300 + (random() - 0.5) * 120, radius: 17, color: BALL_COLORS[i % BALL_COLORS.length], rest: 0.6 }));
    }
    presetBody(world, makeBody('box', { x: 1080, y: GROUND_Y - 16, halfWidth: 30, halfHeight: 15, color: '#c96f4b', rest: 0.2 }));
    presetBody(world, makeBody('box', { x: 1080, y: GROUND_Y - 48, halfWidth: 30, halfHeight: 15, color: '#d08a4b', rest: 0.2 }));
  }
  updateScore(world);
}

export function step(world, dt) {
  if (!world.paused) stepWorld(world, dt);
}
