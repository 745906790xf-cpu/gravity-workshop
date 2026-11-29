// Deterministic screenshot scenes: each one builds a preset from a fixed
// seed, steps the real physics forward a fixed number of steps, and returns
// the world ready to draw, so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { buildPreset, step, updateScore } from './world.js';

const SCENES = {
  // A tower mid-collapse: the wrecker ball has just smashed into it.
  tower: { preset: 'tower', seconds: 1.5 },
  // The car mid-flight off the ramp, balls bouncing around it.
  car: { preset: 'car', seconds: 1.9 },
  // Dominoes mid-topple, the pyramid about to fall.
  domino: { preset: 'domino', seconds: 4.5 },
  // A half-built bridge with balls rolling over it.
  bridge: { preset: 'bridge', seconds: 1.0 },
};

export function stageShot(name, world, seed = 1) {
  const scene = SCENES[name] || SCENES.tower;
  buildPreset(world, scene.preset, seed);
  const steps = Math.round(scene.seconds / STEP);
  for (let i = 0; i < steps; i++) {
    step(world, STEP);
  }
  updateScore(world);
  return scene.preset;
}

export function shotNames() {
  return Object.keys(SCENES);
}
