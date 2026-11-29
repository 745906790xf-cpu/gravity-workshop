// Canvas rendering: sky, ground, bodies, the build toolbar and the
// scoreboard. All drawing is flat shapes and text, no images, no network.
import { COLORS, GROUND_Y, PRESETS, TOOLBAR_HEIGHT, TOOLS, VIEW, WALL } from './config.js';

export function layoutToolbar() {
  const tools = [];
  let x = 14;
  for (const tool of TOOLS) {
    tools.push({ ...tool, x, y: 12, w: 74, h: 40 });
    x += 80;
  }
  const presets = [];
  x += 16;
  for (const preset of PRESETS) {
    presets.push({ ...preset, x, y: 12, w: 84, h: 40 });
    x += 90;
  }
  const buttons = [];
  x += 16;
  for (const button of [
    { id: 'pause', label: 'Pause' },
    { id: 'clear', label: 'Clear' },
    { id: 'flip', label: 'Flip gravity' },
  ]) {
    buttons.push({ ...button, x, y: 12, w: 92, h: 40 });
    x += 98;
  }
  return { tools, presets, buttons };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = body.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  if (body.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // A spoke so spin is visible.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(body.radius * 0.8, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (body.label === 'preset' || body.color === '#22242e') {
      ctx.beginPath();
      ctx.arc(0, 0, body.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fill();
    }
  } else {
    roundRect(ctx, -body.halfWidth, -body.halfHeight, body.halfWidth * 2, body.halfHeight * 2, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-body.halfWidth + 5, 0);
    ctx.lineTo(body.halfWidth - 5, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function render(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Faint blueprint grid.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = WALL; x < VIEW.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, TOOLBAR_HEIGHT);
    ctx.lineTo(x, GROUND_Y);
    ctx.stroke();
  }
  for (let y = TOOLBAR_HEIGHT + 40; y < GROUND_Y; y += 64) {
    ctx.beginPath();
    ctx.moveTo(WALL, y);
    ctx.lineTo(VIEW.width - WALL, y);
    ctx.stroke();
  }

  // Ground with a lighter top edge.
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(0, GROUND_Y, VIEW.width, 6);

  for (const body of world.bodies) {
    if (body.isStatic && body.y > GROUND_Y - 40 && body.halfWidth > 200) continue;
    drawBody(ctx, body);
  }

  // Drag line from the grabbed body to the cursor.
  if (world.drag.body) {
    ctx.beginPath();
    ctx.moveTo(world.drag.body.x, world.drag.body.y);
    ctx.lineTo(world.drag.x, world.drag.y);
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawToolbar(ctx, world);
  drawScoreboard(ctx, world);
}

function drawToolbar(ctx, world) {
  ctx.fillStyle = COLORS.toolbar;
  ctx.fillRect(0, 0, VIEW.width, TOOLBAR_HEIGHT);
  ctx.fillStyle = COLORS.toolbarEdge;
  ctx.fillRect(0, TOOLBAR_HEIGHT - 2, VIEW.width, 2);

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const layout = layoutToolbar();
  ctx.font = 'bold 13px sans-serif';
  for (const tool of layout.tools) {
    const active = world.tool === tool.id;
    ctx.fillStyle = active ? '#ffd166' : '#232f4d';
    roundRect(ctx, tool.x, tool.y, tool.w, tool.h, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#1a2233' : '#dfe6ff';
    ctx.textAlign = 'center';
    ctx.fillText(tool.label, tool.x + tool.w / 2, tool.y + tool.h / 2 + 1);
  }
  for (const preset of layout.presets) {
    ctx.fillStyle = '#1d2c50';
    roundRect(ctx, preset.x, preset.y, preset.w, preset.h, 8);
    ctx.fill();
    ctx.fillStyle = '#bcd0ff';
    ctx.textAlign = 'center';
    ctx.fillText(preset.label, preset.x + preset.w / 2, preset.y + preset.h / 2 + 1);
  }
  for (const button of layout.buttons) {
    const on = button.id === 'pause' && world.paused;
    ctx.fillStyle = on ? '#ff6b6b' : '#232f4d';
    roundRect(ctx, button.x, button.y, button.w, button.h, 8);
    ctx.fill();
    ctx.fillStyle = '#dfe6ff';
    ctx.textAlign = 'center';
    ctx.fillText(button.id === 'pause' && world.paused ? 'Resume' : button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
  ctx.textAlign = 'left';
}

function drawScoreboard(ctx, world) {
  const parts = world.bodies.filter((b) => !b.isStatic).length;
  const line = world.paused
    ? 'PAUSED — Space to resume'
    : `Parts ${parts}   Toppled ${world.toppled}/${world.presetTotal}   Gravity ${world.gravity}   Wind ${world.wind > 0 ? '+' : ''}${world.wind}`;
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(238,242,255,0.85)';
  ctx.fillText(line, VIEW.width - 16, VIEW.height - 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(159,176,208,0.9)';
  ctx.fillText('Drag parts to throw them · Click empty space to spawn · 1–7 tools · T/B/D/R presets', 16, VIEW.height - 12);
}
