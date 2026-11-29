// A tiny 2D rigid-body engine: circles and oriented boxes, gravity, wind and
// a mouse spring. Fixed timestep, four solver passes, positional correction.
// Nothing here depends on the browser: the same step runs in the page and in
// the deterministic screenshot scenes.
import { STEP } from './config.js';

let nextId = 1;

export function makeBody(kind, options) {
  const body = {
    id: nextId++,
    kind, // 'circle' | 'box'
    x: options.x,
    y: options.y,
    vx: options.vx || 0,
    vy: options.vy || 0,
    angle: options.angle || 0,
    va: options.va || 0,
    radius: options.radius || 0,
    halfWidth: options.halfWidth || 0,
    halfHeight: options.halfHeight || 0,
    rest: options.rest ?? 0.35,
    friction: options.friction ?? 0.45,
    density: options.density ?? 1,
    color: options.color || '#ff8a3d',
    isStatic: !!options.isStatic,
    label: options.label || '',
    bornAt: options.bornAt || 0,
    startX: options.x,
    startY: options.y,
    startAngle: options.angle || 0,
  };
  if (kind === 'circle') {
    body.mass = Math.PI * body.radius * body.radius * body.density;
    body.inertia = 0.5 * body.mass * body.radius * body.radius;
  } else {
    const w = body.halfWidth * 2;
    const h = body.halfHeight * 2;
    body.mass = w * h * body.density;
    body.inertia = (body.mass * (w * w + h * h)) / 12;
  }
  if (body.isStatic) {
    body.invMass = 0;
    body.invInertia = 0;
  } else {
    body.invMass = 1 / body.mass;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

function corners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const w = body.halfWidth;
  const h = body.halfHeight;
  return [
    { x: body.x + (-w * c - -h * s), y: body.y + (-w * s + -h * c) },
    { x: body.x + (w * c - -h * s), y: body.y + (w * s + -h * c) },
    { x: body.x + (w * c - h * s), y: body.y + (w * s + h * c) },
    { x: body.x + (-w * c - h * s), y: body.y + (-w * s + h * c) },
  ];
}

function axesOf(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectBox(body, axis) {
  const points = corners(body);
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function applyImpulse(body, point, impulse) {
  if (body.invMass === 0) return;
  body.vx += impulse.x * body.invMass;
  body.vy += impulse.y * body.invMass;
  const rx = point.x - body.x;
  const ry = point.y - body.y;
  body.va += (rx * impulse.y - ry * impulse.x) * body.invInertia;
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= rr * rr || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  return { nx, ny, depth: rr - dist, px: a.x + nx * a.radius, py: a.y + ny * a.radius };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.halfWidth, Math.min(box.halfWidth, lx));
  const cy = Math.max(-box.halfHeight, Math.min(box.halfHeight, ly));
  const ddx = lx - cx;
  const ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.radius * circle.radius) return null;
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (distSq === 0) {
    // Centre inside the box: push out along the smallest penetration axis.
    const pxPen = box.halfWidth - Math.abs(lx);
    const pyPen = box.halfHeight - Math.abs(ly);
    if (pxPen < pyPen) {
      const sign = lx >= 0 ? 1 : -1;
      nx = sign * Math.cos(box.angle);
      ny = sign * Math.sin(box.angle);
      depth = pxPen + circle.radius;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -sign * Math.sin(box.angle);
      ny = sign * Math.cos(box.angle);
      depth = pyPen + circle.radius;
    }
    px = circle.x;
    py = circle.y;
  } else {
    const dist = Math.sqrt(distSq);
    const wnx = ddx / dist;
    const wny = ddy / dist;
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    nx = wnx * wc - wny * ws;
    ny = wnx * ws + wny * wc;
    depth = circle.radius - dist;
    px = box.x + (cx * wc - cy * ws);
    py = box.y + (cx * ws + cy * wc);
  }
  return { nx, ny, depth, px, py };
}

function collideBoxBox(a, b) {
  const axes = [...axesOf(a), ...axesOf(b)];
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis);
    const pb = projectBox(b, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: midpoint of the deepest corner of b inside a.
  let deepest = null;
  let deepestDepth = -Infinity;
  for (const p of corners(b)) {
    const local = {
      x: (p.x - a.x) * Math.cos(-a.angle) - (p.y - a.y) * Math.sin(-a.angle),
      y: (p.x - a.x) * Math.sin(-a.angle) + (p.y - a.y) * Math.cos(-a.angle),
    };
    const depthX = a.halfWidth - Math.abs(local.x);
    const depthY = a.halfHeight - Math.abs(local.y);
    const depth = Math.min(depthX, depthY);
    if (depth > deepestDepth) {
      deepestDepth = depth;
      deepest = p;
    }
  }
  return {
    nx: bestAxis.x,
    ny: bestAxis.y,
    depth: bestOverlap,
    px: deepest ? deepest.x : (a.x + b.x) / 2,
    py: deepest ? deepest.y : (a.y + b.y) / 2,
  };
}

function findContact(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = collideCircleBox(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py };
  }
  if (a.kind === 'box' && b.kind === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function resolveContact(a, b, hit) {
  const { nx, ny, depth, px, py } = hit;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional correction, split by inverse mass.
  const percent = 0.8;
  const slop = 0.5;
  const push = (Math.max(depth - slop, 0) / totalInv) * percent;
  a.x -= nx * push * a.invMass;
  a.y -= ny * push * a.invMass;
  b.x += nx * push * b.invMass;
  b.y += ny * push * b.invMass;

  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const vaPointX = a.vx - a.va * ray;
  const vaPointY = a.vy + a.va * rax;
  const vbPointX = b.vx - b.va * rby;
  const vbPointY = b.vy + b.va * rbx;
  const rvx = vbPointX - vaPointX;
  const rvy = vbPointY - vaPointY;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = Math.min(a.rest, b.rest);
    const rnA = rax * ny - ray * nx;
    const rnB = rbx * ny - rby * nx;
    const kn = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
    const jn = (-(1 + rest) * vn) / kn;
    const impulse = { x: jn * nx, y: jn * ny };
    applyImpulse(a, { x: px, y: py }, { x: -impulse.x, y: -impulse.y });
    applyImpulse(b, { x: px, y: py }, impulse);
  }
  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const rvx2 = (b.vx - b.va * rby) - (a.vx - a.va * ray);
  const rvy2 = (b.vy + b.va * rbx) - (a.vy + a.va * rax);
  const vt = rvx2 * tx + rvy2 * ty;
  if (vt !== 0) {
    const rtA = rax * ty - ray * tx;
    const rtB = rbx * ty - rby * tx;
    const kt = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / kt;
    jt = Math.max(-mu * Math.abs(vn), Math.min(mu * Math.abs(vn), jt));
    const impulse = { x: jt * tx, y: jt * ty };
    applyImpulse(a, { x: px, y: py }, { x: -impulse.x, y: -impulse.y });
    applyImpulse(b, { x: px, y: py }, impulse);
  }
}

export function stepWorld(world, dt) {
  const bodies = world.bodies;
  const gravity = world.gravity;
  const wind = world.wind;
  for (const body of bodies) {
    if (body.isStatic) continue;
    body.vy += gravity * dt;
    body.vx += wind * dt;
    body.vx *= 0.999;
    body.vy *= 0.999;
    body.va *= 0.995;
  }
  // Mouse spring.
  if (world.drag.body && !world.drag.body.isStatic) {
    const body = world.drag.body;
    const stiffness = 0.12;
    const damping = 0.86;
    const tx = world.drag.x + world.drag.offX;
    const ty = world.drag.y + world.drag.offY;
    body.vx = (body.vx + (tx - body.x) * stiffness) * damping;
    body.vy = (body.vy + (ty - body.y) * stiffness) * damping;
    body.va *= 0.9;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const hit = findContact(bodies[i], bodies[j]);
        if (hit) resolveContact(bodies[i], bodies[j], hit);
      }
    }
  }
  for (const body of bodies) {
    if (body.isStatic) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.va * dt;
    // Soft walls: keep everything inside the playfield.
    const margin = 4;
    if (body.kind === 'circle') {
      if (body.x - body.radius < margin) { body.x = margin + body.radius; body.vx = Math.abs(body.vx) * body.rest; }
      if (body.x + body.radius > world.width - margin) { body.x = world.width - margin - body.radius; body.vx = -Math.abs(body.vx) * body.rest; }
      if (body.y - body.radius < margin) { body.y = margin + body.radius; body.vy = Math.abs(body.vy) * body.rest; }
      if (body.y + body.radius > world.height - margin) { body.y = world.height - margin - body.radius; body.vy = -Math.abs(body.vy) * body.rest; }
    } else {
      const r = Math.max(body.halfWidth, body.halfHeight);
      if (body.x - r < margin) { body.x = margin + r; body.vx = Math.abs(body.vx) * body.rest; }
      if (body.x + r > world.width - margin) { body.x = world.width - margin - r; body.vx = -Math.abs(body.vx) * body.rest; }
      if (body.y - r < margin) { body.y = margin + r; body.vy = Math.abs(body.vy) * body.rest; }
      if (body.y + r > world.height - margin) { body.y = world.height - margin - r; body.vy = -Math.abs(body.vy) * body.rest; }
    }
    // Sleeping dust: tiny motion decays to still.
    if (Math.abs(body.vx) < 0.6 && Math.abs(body.vy) < 0.6 && Math.abs(body.va) < 0.02) {
      body.vx *= 0.9;
      body.vy *= 0.9;
      body.va *= 0.9;
    }
  }
  world.time += dt;
}

export { STEP };
