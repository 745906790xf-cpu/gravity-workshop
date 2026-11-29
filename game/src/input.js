// Keyboard and mouse input: toolbar clicks pick tools and presets, canvas
// clicks spawn or drag bodies, keys are shortcuts for the same actions.
import { TOOLBAR_HEIGHT } from './config.js';
import { layoutToolbar } from './render.js';
import { bodyAt, buildPreset, clearDynamic, eraseAt, spawnBody } from './world.js';

export function createInput(world, canvas, onChange) {
  const input = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    dragging: false,
    spawned: false,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const pos = toWorld(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    input.mouseDown = true;
    input.dragging = false;
    input.spawned = false;
    if (pos.y < TOOLBAR_HEIGHT) {
      if (toolbarHit(world, pos.x, pos.y, layoutToolbar())) onChange();
      return;
    }
    if (world.tool === 'eraser') {
      eraseAt(world, pos.x, pos.y);
      onChange();
      return;
    }
    const body = bodyAt(world, pos.x, pos.y);
    if (body && !body.isStatic) {
      world.drag.body = body;
      world.drag.x = pos.x;
      world.drag.y = pos.y;
      world.drag.offX = body.x - pos.x;
      world.drag.offY = body.y - pos.y;
      input.dragging = true;
    } else if (!body) {
      spawnBody(world, world.tool, pos.x, pos.y, null);
      input.spawned = true;
      onChange();
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = toWorld(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    if (world.drag.body) {
      world.drag.x = pos.x;
      world.drag.y = pos.y;
    }
    if (input.mouseDown && world.tool === 'eraser' && pos.y >= TOOLBAR_HEIGHT) {
      eraseAt(world, pos.x, pos.y);
    }
  });

  function release() {
    input.mouseDown = false;
    input.dragging = false;
    world.drag.body = null;
  }
  canvas.addEventListener('mouseup', release);
  canvas.addEventListener('mouseleave', release);

  return input;
}

export function handleKey(world, key, onChange) {
  const lower = key.toLowerCase();
  const toolIndex = ['1', '2', '3', '4', '5', '6', '7'].indexOf(lower);
  if (toolIndex >= 0) {
    world.tool = ['ball', 'bouncy', 'box', 'plank', 'wrecker', 'static', 'eraser'][toolIndex];
    onChange();
    return true;
  }
  if (lower === ' ') {
    world.paused = !world.paused;
    onChange();
    return true;
  }
  if (lower === 'c') {
    clearDynamic(world);
    onChange();
    return true;
  }
  if (lower === 'g') {
    world.gravity = world.gravity >= 900 ? -900 : 900;
    onChange();
    return true;
  }
  const preset = { t: 'tower', b: 'bridge', d: 'domino', r: 'car' }[lower];
  if (preset) {
    buildPreset(world, preset, 1);
    onChange();
    return true;
  }
  return false;
}

export function toolbarHit(world, x, y, layout) {
  if (y >= TOOLBAR_HEIGHT) return false;
  for (const item of layout.tools) {
    if (x >= item.x && x <= item.x + item.w && y >= item.y && y <= item.y + item.h) {
      world.tool = item.id;
      return true;
    }
  }
  for (const item of layout.presets) {
    if (x >= item.x && x <= item.x + item.w && y >= item.y && y <= item.y + item.h) {
      buildPreset(world, item.id, 1);
      return true;
    }
  }
  for (const item of layout.buttons) {
    if (x >= item.x && x <= item.x + item.w && y >= item.y && y <= item.y + item.h) {
      if (item.id === 'pause') world.paused = !world.paused;
      if (item.id === 'clear') clearDynamic(world);
      if (item.id === 'flip') world.gravity = world.gravity >= 900 ? -900 : 900;
      return true;
    }
  }
  return false;
}
