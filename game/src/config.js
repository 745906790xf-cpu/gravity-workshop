// Gravity Workshop: constants for the world, the canvas and the tools.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120;
export const TOOLBAR_HEIGHT = 64;
export const GROUND_Y = 668;
export const WALL = 18;

export const GRAVITY_DEFAULT = 900;
export const GRAVITY_MIN = -900;
export const GRAVITY_MAX = 1800;
export const WIND_MAX = 320;

export const MAX_BODIES = 220;

export const TOOLS = [
  { id: 'ball', key: '1', label: 'Ball', color: '#ff8a3d' },
  { id: 'bouncy', key: '2', label: 'Bouncy', color: '#37e08b' },
  { id: 'box', key: '3', label: 'Box', color: '#4da3ff' },
  { id: 'plank', key: '4', label: 'Plank', color: '#c98a4b' },
  { id: 'wrecker', key: '5', label: 'Wrecker', color: '#e5484d' },
  { id: 'static', key: '6', label: 'Block', color: '#8b93a7' },
  { id: 'eraser', key: '7', label: 'Eraser', color: '#e5e7eb' },
];

export const PRESETS = [
  { id: 'tower', key: 't', label: 'Tower' },
  { id: 'bridge', key: 'b', label: 'Bridge' },
  { id: 'domino', key: 'd', label: 'Dominoes' },
  { id: 'car', key: 'c', label: 'Car ramp' },
];

export const COLORS = {
  skyTop: '#1b2a4a',
  skyBottom: '#0d1526',
  ground: '#2c3550',
  groundTop: '#3d4a6e',
  toolbar: '#141b2e',
  toolbarEdge: '#2b3a5c',
  text: '#eef2ff',
  muted: '#9fb0d0',
  accent: '#ffd166',
  danger: '#ff6b6b',
};
