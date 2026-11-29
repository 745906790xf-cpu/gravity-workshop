// Gravity Workshop boot: canvas setup, the game loop, shot staging from the
// URL (?shot=tower|car|domino|bridge&seed=1) and the ready flag the
// screenshot script waits for.
import { STEP, VIEW } from './config.js';
import { createInput, handleKey } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { buildPreset, createWorld, step, updateScore } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const world = createWorld(seed);
world.tool = 'ball';

let frames = 0;
let lastScoreAt = 0;

function onChange() {
  // Toolbar and key actions redraw on the next frame; nothing to do here.
}

createInput(world, canvas, onChange);
window.addEventListener('keydown', (event) => {
  if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
  handleKey(world, event.key, onChange);
});

const shot = params.get('shot');
if (shot) {
  stageShot(shot, world, seed);
  render(ctx, world);
  window.__shotReady = true;
} else {
  buildPreset(world, 'tower', seed);
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      step(world, STEP);
      accumulator -= STEP;
    }
    frames++;
    if (world.time - lastScoreAt > 0.5) {
      lastScoreAt = world.time;
      updateScore(world);
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const status = document.getElementById('status');
if (status) {
  status.textContent = 'Gravity Workshop: a physics sandbox. Build with balls, boxes and planks, then knock it all down.';
}
