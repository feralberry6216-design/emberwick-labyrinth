// Rendering: the lamp-lit board, the filling minimap, HUD and every screen.
// Big readable numbers first — the game must read at a glance, shrunk.
import { TUNING, VIEW } from './config.js';
import { cellKey } from './maze.js';
import { exploredPercent, formatTime, lanternRadius, playerCell } from './world.js';

const PALETTE = {
  ink: '#0b0e1a', panel: '#151a2e', panelEdge: '#2c3557',
  floorA: '#2e3560', floorB: '#272f55', floorLit: '#4a5180',
  wall: '#aab6e6', wallShadow: '#55619c',
  ember: '#ffb347', emberHot: '#ff7a29', exit: '#3dff9e',
  gem: '#57e6ff', chalk: '#f5f0dc', danger: '#ff4d5e', text: '#f2ead8', dim: '#a7aed1',
};

export function boardGeometry(hall) {
  const tile = Math.min(VIEW.boardW / hall.maze.cols, VIEW.boardH / hall.maze.rows);
  return {
    tile,
    cols: hall.maze.cols,
    rows: hall.maze.rows,
    x: VIEW.boardX + (VIEW.boardW - tile * hall.maze.cols) / 2,
    y: VIEW.boardY + (VIEW.boardH - tile * hall.maze.rows) / 2,
    w: tile * hall.maze.cols,
    h: tile * hall.maze.rows,
  };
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

function panel(ctx, x, y, w, h, fill = PALETTE.panel) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color = PALETTE.text, align = 'left', weight = 700, font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawGame(ctx, run, now) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, now);
  if (!run.hall) return;
  drawTopHud(ctx, run);
  drawBoard(ctx, run, now);
  drawSidebar(ctx, run, now);
  if (run.screen === 'title') drawTitleScreen(ctx, run, now);
  else if (run.screen === 'paused') drawOverlayScreen(ctx, run, 'PAUSED', 'The lantern waits. P or Enter to keep walking.', now);
  else if (run.screen === 'clear') drawClearScreen(ctx, run, now);
  else if (run.screen === 'victory') drawVictoryScreen(ctx, run, now);
  else if (run.screen === 'defeat') drawDefeatScreen(ctx, run, now);
}

function drawBackdrop(ctx, now) {
  const glow = ctx.createRadialGradient(440, 430, 60, 440, 430, 760);
  glow.addColorStop(0, 'rgba(255,150,60,0.10)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,190,110,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + Math.sin(now * 0.4 + i) * 14) % VIEW.width;
    const y = (i * 97 + now * 9 * (1 + (i % 3))) % VIEW.height;
    ctx.globalAlpha = 0.12 + 0.1 * Math.sin(now * 2 + i * 1.7);
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function statBox(ctx, x, title, value, color = PALETTE.text, size = 30) {
  panel(ctx, x, 16, 138, 76);
  label(ctx, title, x + 69, 36, 15, PALETTE.dim, 'center', 800);
  label(ctx, value, x + 69, 66, size, color, 'center', 900);
}

function drawTopHud(ctx, run) {
  const hall = run.hall;
  label(ctx, 'EMBERWICK', 24, 38, 27, PALETTE.ember, 'left', 900, 'Georgia, serif');
  label(ctx, 'LABYRINTH', 24, 68, 27, PALETTE.text, 'left', 900, 'Georgia, serif');
  statBox(ctx, 196, `HALL ${run.hallIndex + 1}${hall.spec.endless ? ' ∞' : ' / 5'}`, hall.spec.name.split('·')[1]?.trim() || 'Hall', PALETTE.text, 17);
  statBox(ctx, 346, 'TIME', formatTime(hall.time), hall.time > hall.spec.par ? PALETTE.danger : PALETTE.text);
  statBox(ctx, 496, 'PAR', formatTime(hall.spec.par), PALETTE.dim);
  statBox(ctx, 646, 'STEPS', String(hall.steps));
  statBox(ctx, 796, 'SCORE', String(run.score), PALETTE.ember);
  panel(ctx, 946, 16, 310, 76);
  label(ctx, 'EMBER KEYS', 966, 36, 15, PALETTE.dim, 'left', 800);
  for (let i = 0; i < hall.spec.keys; i++) drawKeyIcon(ctx, 986 + i * 44, 66, 15, i < hall.keysHeld);
  label(ctx, '♥'.repeat(Math.max(0, run.hearts)) + '♡'.repeat(Math.max(0, TUNING.maxHearts - run.hearts)), 1236, 52, 25, PALETTE.danger, 'right', 900);
}

function drawKeyIcon(ctx, x, y, r, held) {
  ctx.save();
  ctx.strokeStyle = held ? PALETTE.ember : '#565f86';
  ctx.fillStyle = held ? PALETTE.emberHot : '#565f86';
  ctx.lineWidth = Math.max(3, r * 0.32);
  ctx.beginPath(); ctx.arc(x - r * 0.45, y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.05, y); ctx.lineTo(x + r * 1.05, y);
  ctx.moveTo(x + r * 0.65, y); ctx.lineTo(x + r * 0.65, y + r * 0.55);
  ctx.moveTo(x + r * 1.05, y); ctx.lineTo(x + r * 1.05, y + r * 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawBoard(ctx, run, now) {
  const hall = run.hall;
  const g = boardGeometry(hall);
  const t = g.tile;
  panel(ctx, g.x - 10, g.y - 10, g.w + 20, g.h + 20, '#10142a');

  // Floors: explored stone warms up, unseen stone stays cold and dim.
  for (const cell of hall.maze.cells) {
    const seen = hall.explored.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = seen ? ((cell.x + cell.y) % 2 ? PALETTE.floorLit : '#424a78') : ((cell.x + cell.y) % 2 ? PALETTE.floorA : PALETTE.floorB);
    ctx.fillRect(g.x + cell.x * t, g.y + cell.y * t, t + 0.5, t + 0.5);
    if (seen && cell.shade > 0.82) {
      ctx.fillStyle = 'rgba(255,179,71,0.13)';
      ctx.beginPath();
      ctx.arc(g.x + (cell.x + 0.5) * t, g.y + (cell.y + 0.5) * t, t * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHintTrail(ctx, run, g, now);
  drawChalkMarks(ctx, hall, g);
  drawBraziers(ctx, hall, g, now);
  drawPickups(ctx, hall, g, now);
  drawExitPortal(ctx, run, g, now);
  drawWalls(ctx, hall, g);
  for (const warden of hall.wardens) drawWarden(ctx, warden, g, now);
  drawKeeper(ctx, run, g, now);
  drawDarkness(ctx, run, g);
  drawExitBeacon(ctx, run, g, now);
}

function drawWalls(ctx, hall, g) {
  const t = g.tile;
  ctx.lineCap = 'round';
  for (const pass of [{ color: PALETTE.wallShadow, width: Math.max(5, t * 0.24), dy: 2.5 }, { color: PALETTE.wall, width: Math.max(3.5, t * 0.16), dy: 0 }]) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const cell of hall.maze.cells) {
      const x = g.x + cell.x * t;
      const y = g.y + cell.y * t + pass.dy;
      if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + t, y); }
      if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + t); }
      if (cell.y === hall.maze.rows - 1 && cell.walls.s) { ctx.moveTo(x, y + t); ctx.lineTo(x + t, y + t); }
      if (cell.x === hall.maze.cols - 1 && cell.walls.e) { ctx.moveTo(x + t, y); ctx.lineTo(x + t, y + t); }
    }
    ctx.stroke();
  }
}

function drawHintTrail(ctx, run, g, now) {
  const hall = run.hall;
  if (run.totalTime > hall.hintUntil) return;
  hall.hintPath.forEach((cell, i) => {
    const pulse = 0.55 + 0.45 * Math.sin(now * 6 - i * 0.7);
    ctx.fillStyle = `rgba(255,179,71,${0.35 + pulse * 0.55})`;
    ctx.beginPath();
    ctx.arc(g.x + (cell.x + 0.5) * g.tile, g.y + (cell.y + 0.5) * g.tile, Math.max(3, g.tile * 0.14), 0, Math.PI * 2);
    ctx.fill();
  });
  if (hall.autoPath.length) {
    ctx.fillStyle = 'rgba(245,240,220,0.5)';
    for (const cell of hall.autoPath) {
      ctx.beginPath();
      ctx.arc(g.x + (cell.x + 0.5) * g.tile, g.y + (cell.y + 0.5) * g.tile, Math.max(2, g.tile * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawChalkMarks(ctx, hall, g) {
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = Math.max(2.5, g.tile * 0.09);
  ctx.lineCap = 'round';
  for (const key of hall.chalk) {
    const [cx, cy] = key.split(',').map(Number);
    const x = g.x + (cx + 0.5) * g.tile;
    const y = g.y + (cy + 0.5) * g.tile;
    const r = g.tile * 0.24;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
}

function drawBraziers(ctx, hall, g, now) {
  for (const b of hall.braziers) {
    const x = g.x + (b.x + 0.5) * g.tile;
    const y = g.y + (b.y + 0.5) * g.tile;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.moveTo(x - g.tile * 0.3, y + g.tile * 0.12);
    ctx.lineTo(x + g.tile * 0.3, y + g.tile * 0.12);
    ctx.lineTo(x + g.tile * 0.16, y + g.tile * 0.36);
    ctx.lineTo(x - g.tile * 0.16, y + g.tile * 0.36);
    ctx.closePath(); ctx.fill();
    const flame = b.lit ? 1 : 0.35;
    const flicker = 1 + Math.sin(now * 9 + b.x) * 0.16;
    ctx.fillStyle = b.lit ? PALETTE.emberHot : '#7a6a55';
    ctx.beginPath();
    ctx.ellipse(x, y - g.tile * 0.08 * flame, g.tile * 0.17 * flame, g.tile * 0.3 * flame * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.ellipse(x, y - g.tile * 0.02, g.tile * 0.08 * flame, g.tile * 0.16 * flame * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx, hall, g, now) {
  for (const key of hall.keys) {
    if (key.taken) continue;
    const x = g.x + (key.x + 0.5) * g.tile;
    const y = g.y + (key.y + 0.5) * g.tile + Math.sin(now * 3 + key.x) * 2;
    const halo = ctx.createRadialGradient(x, y, 2, x, y, g.tile * 0.75);
    halo.addColorStop(0, 'rgba(255,150,50,0.55)');
    halo.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - g.tile, y - g.tile, g.tile * 2, g.tile * 2);
    drawKeyIcon(ctx, x, y, Math.max(10, g.tile * 0.34), true);
  }
  for (const gem of hall.gems) {
    if (gem.taken) continue;
    const x = g.x + (gem.x + 0.5) * g.tile;
    const y = g.y + (gem.y + 0.5) * g.tile + Math.sin(now * 4 + gem.y * 2) * 1.6;
    const r = Math.max(6, g.tile * 0.22);
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.75, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.75, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.3, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  for (const oil of hall.oils) {
    if (oil.taken) continue;
    const x = g.x + (oil.x + 0.5) * g.tile;
    const y = g.y + (oil.y + 0.5) * g.tile;
    const r = Math.max(7, g.tile * 0.24);
    ctx.fillStyle = '#c98a2d';
    roundRect(ctx, x - r * 0.65, y - r * 0.5, r * 1.3, r * 1.35, r * 0.35); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    roundRect(ctx, x - r * 0.3, y - r * 1.05, r * 0.6, r * 0.6, 3); ctx.fill();
    label(ctx, 'OIL', x, y + r * 0.25, Math.max(8, r * 0.62), '#2a1c05', 'center', 900);
  }
}

function drawExitPortal(ctx, run, g, now) {
  const hall = run.hall;
  const x = g.x + (hall.exit.x + 0.5) * g.tile;
  const y = g.y + (hall.exit.y + 0.5) * g.tile;
  const open = hall.keysHeld >= hall.spec.keys;
  const r = g.tile * (0.42 + Math.sin(now * 3.2) * 0.035);
  const halo = ctx.createRadialGradient(x, y, 2, x, y, g.tile * 1.25);
  halo.addColorStop(0, open ? 'rgba(61,255,158,0.65)' : 'rgba(61,255,158,0.28)');
  halo.addColorStop(1, 'rgba(61,255,158,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - g.tile * 1.4, y - g.tile * 1.4, g.tile * 2.8, g.tile * 2.8);
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = Math.max(4, g.tile * 0.13);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = open ? '#d8ffe9' : '#1d7a4d';
  ctx.lineWidth = Math.max(2, g.tile * 0.06);
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, now * 1.6, now * 1.6 + Math.PI * 1.5); ctx.stroke();
  if (!open) {
    ctx.strokeStyle = PALETTE.ember;
    ctx.lineWidth = Math.max(3, g.tile * 0.09);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y - r * 0.7); ctx.lineTo(x + r * 0.7, y + r * 0.7);
    ctx.moveTo(x + r * 0.7, y - r * 0.7); ctx.lineTo(x - r * 0.7, y + r * 0.7);
    ctx.stroke();
  }
}

function drawExitBeacon(ctx, run, g, now) {
  // The portal's light spills over the dark: the way out is always marked.
  const hall = run.hall;
  const x = g.x + (hall.exit.x + 0.5) * g.tile;
  const y = g.y + (hall.exit.y + 0.5) * g.tile;
  const open = hall.keysHeld >= hall.spec.keys;
  ctx.save();
  ctx.shadowColor = PALETTE.exit;
  ctx.shadowBlur = 16;
  label(ctx, open ? 'EXIT →' : '🔒 EXIT', x, y - g.tile * 0.78, Math.max(17, g.tile * 0.52), PALETTE.exit, 'center', 900);
  ctx.restore();
  const bob = Math.sin(now * 4) * 3;
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - g.tile * 0.52 + bob);
  ctx.lineTo(x + 9, y - g.tile * 0.52 + bob);
  ctx.lineTo(x, y - g.tile * 0.34 + bob);
  ctx.closePath(); ctx.fill();
}

function drawKeeper(ctx, run, g, now) {
  const hall = run.hall;
  const p = hall.player;
  const x = g.x + p.x * g.tile;
  const y = g.y + p.y * g.tile;
  const r = Math.max(11, g.tile * 0.36);
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase)) * r * 0.14 : Math.sin(now * 2.2) * 1.2;
  if (run.totalTime < hall.invulnerableUntil && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.85, r * 0.8, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  // Teal cloak, hood, and the lantern that pushes the dark back.
  ctx.fillStyle = '#1f8a8c';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.05 - bob);
  ctx.quadraticCurveTo(x + r * 0.95, y - r * 0.2 - bob, x + r * 0.72, y + r * 0.85);
  ctx.quadraticCurveTo(x, y + r * 0.55, x - r * 0.72, y + r * 0.85);
  ctx.quadraticCurveTo(x - r * 0.95, y - r * 0.2 - bob, x, y - r * 1.05 - bob);
  ctx.fill();
  ctx.fillStyle = '#14666b';
  ctx.beginPath(); ctx.arc(x, y - r * 0.52 - bob, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9a8';
  ctx.beginPath(); ctx.arc(x + p.facing * r * 0.1, y - r * 0.45 - bob, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26304d';
  ctx.beginPath();
  ctx.arc(x + p.facing * r * 0.22, y - r * 0.5 - bob, r * 0.07, 0, Math.PI * 2);
  ctx.arc(x + p.facing * r * 0.02, y - r * 0.5 - bob, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  const lx = x + p.facing * r * 0.95;
  const ly = y + r * 0.18 - bob;
  const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, r * 2.1);
  halo.addColorStop(0, 'rgba(255,190,90,0.75)');
  halo.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lx - r * 2.2, ly - r * 2.2, r * 4.4, r * 4.4);
  ctx.fillStyle = '#3a2c18';
  roundRect(ctx, lx - r * 0.24, ly - r * 0.34, r * 0.48, r * 0.68, 4); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  roundRect(ctx, lx - r * 0.15, ly - r * 0.22, r * 0.3, r * 0.44, 3); ctx.fill();
  ctx.globalAlpha = 1;
  label(ctx, 'YOU', x, y - r * 1.5 - bob, Math.max(13, g.tile * 0.36), '#ffe9b0', 'center', 900);
}

function drawWarden(ctx, warden, g, now) {
  const x = g.x + warden.x * g.tile;
  const y = g.y + warden.y * g.tile;
  const r = Math.max(12, g.tile * 0.4);
  const stomp = Math.abs(Math.sin(warden.phase)) * r * 0.1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = warden.mode === 'rest' ? '#5c6478' : '#79839e';
  roundRect(ctx, x - r * 0.78, y - r * 0.95 - stomp, r * 1.56, r * 1.8, r * 0.32); ctx.fill();
  ctx.fillStyle = '#454f68';
  roundRect(ctx, x - r * 0.78, y + r * 0.28 - stomp, r * 1.56, r * 0.57, r * 0.24); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,40,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y - r * 0.8 - stomp); ctx.lineTo(x - r * 0.1, y - r * 0.3 - stomp); ctx.lineTo(x - r * 0.35, y + r * 0.1 - stomp);
  ctx.moveTo(x + r * 0.45, y - r * 0.6 - stomp); ctx.lineTo(x + r * 0.2, y - r * 0.05 - stomp);
  ctx.stroke();
  const eye = warden.mode === 'chase' ? PALETTE.danger : warden.mode === 'rest' ? '#39415c' : PALETTE.ember;
  ctx.save();
  if (warden.mode === 'chase') { ctx.shadowColor = PALETTE.danger; ctx.shadowBlur = 14; }
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.42 - stomp, r * 0.13, 0, Math.PI * 2);
  ctx.arc(x + r * 0.3, y - r * 0.42 - stomp, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (warden.mode === 'chase') label(ctx, '!', x, y - r * 1.45 - stomp, Math.max(20, g.tile * 0.6), PALETTE.danger, 'center', 900);
  if (warden.mode === 'rest') label(ctx, 'z z', x + r * 0.7, y - r * 1.25, Math.max(14, g.tile * 0.4), PALETTE.dim, 'center', 800);
}

function drawDarkness(ctx, run, g) {
  const hall = run.hall;
  const x = g.x + hall.player.x * g.tile;
  const y = g.y + hall.player.y * g.tile;
  const radius = lanternRadius(run) * g.tile;
  const grad = ctx.createRadialGradient(x, y, radius * 0.35, x, y, radius * 1.55);
  grad.addColorStop(0, 'rgba(4,6,16,0)');
  grad.addColorStop(0.62, `rgba(4,6,16,${hall.spec.dark * 0.28})`);
  grad.addColorStop(1, `rgba(4,6,16,${hall.spec.dark * 0.62})`);
  ctx.save();
  ctx.beginPath();
  ctx.rect(g.x - 8, g.y - 8, g.w + 16, g.h + 16);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(g.x - 8, g.y - 8, g.w + 16, g.h + 16);
  ctx.restore();
}

function drawSidebar(ctx, run, now) {
  const hall = run.hall;
  const x = VIEW.sideX;
  const w = VIEW.sideW;
  panel(ctx, x, VIEW.boardY, w, 664);
  label(ctx, 'MAP — fills as you explore', x + 18, VIEW.boardY + 26, 19, PALETTE.ember, 'left', 900);
  label(ctx, `${exploredPercent(hall)}%`, x + w - 18, VIEW.boardY + 26, 26, PALETTE.text, 'right', 900);
  drawMinimap(ctx, run, x + 18, VIEW.boardY + 48, w - 36, 212);

  let y = VIEW.boardY + 282;
  label(ctx, 'OBJECTIVE', x + 18, y, 15, PALETTE.dim, 'left', 800);
  y += 30;
  const objective = hall.keysHeld >= hall.spec.keys
    ? 'Portal unsealed — reach the EXIT!'
    : `Find ${hall.spec.keys - hall.keysHeld} more ember key(s) in dead ends, then EXIT.`;
  wrapText(ctx, objective, x + 18, y, w - 36, 24, 20, PALETTE.text);
  y += 52;
  meter(ctx, x + 18, y, w - 36, 'LANTERN OIL', hall.lanternFuel / 100, PALETTE.ember);
  y += 42;
  meter(ctx, x + 18, y, w - 36, 'DASH STAMINA', hall.stamina, PALETTE.gem);
  y += 46;
  label(ctx, 'TOOLS', x + 18, y, 15, PALETTE.dim, 'left', 800);
  y += 26;
  const tools = [
    'WASD / arrows — walk · Shift — dash',
    'Click a corridor — auto-walk there',
    'C — chalk · H — compass hint (−150)',
    'P — pause · R — restart · M — mute',
  ];
  for (const line of tools) { label(ctx, line, x + 18, y, 16.5, PALETTE.text, 'left', 600); y += 24; }
  y += 6;
  panel(ctx, x + 14, y, w - 28, 68, '#1d2444');
  const fresh = run.totalTime < run.messageUntil;
  wrapText(ctx, fresh ? run.message : 'Wardens tire when they chase. Braziers are checkpoints. Gems reward the wrong turn.', x + 28, y + 24, w - 56, 23, 18, fresh ? '#ffe9b0' : PALETTE.dim);
}

function meter(ctx, x, y, w, title, fraction, color) {
  label(ctx, title, x, y, 14, PALETTE.dim, 'left', 800);
  roundRect(ctx, x, y + 12, w, 14, 7);
  ctx.fillStyle = '#262e52';
  ctx.fill();
  roundRect(ctx, x, y + 12, Math.max(10, w * Math.max(0, Math.min(1, fraction))), 14, 7);
  ctx.fillStyle = color;
  ctx.fill();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      label(ctx, line, x, cy, size, color, 'left', 600);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) label(ctx, line, x, cy, size, color, 'left', 600);
  return cy;
}

function drawMinimap(ctx, run, x, y, w, h) {
  const hall = run.hall;
  const tile = Math.min(w / hall.maze.cols, h / hall.maze.rows);
  const ox = x + (w - tile * hall.maze.cols) / 2;
  const oy = y + (h - tile * hall.maze.rows) / 2;
  roundRect(ctx, ox - 6, oy - 6, tile * hall.maze.cols + 12, tile * hall.maze.rows + 12, 10);
  ctx.fillStyle = '#0d1124';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (const cell of hall.maze.cells) {
    if (!hall.explored.has(cellKey(cell.x, cell.y))) continue;
    ctx.fillStyle = '#c9a45c';
    ctx.fillRect(ox + cell.x * tile + 0.5, oy + cell.y * tile + 0.5, tile - 1, tile - 1);
    ctx.fillStyle = '#e8cf96';
    if (!cell.walls.e) ctx.fillRect(ox + (cell.x + 1) * tile - 1, oy + cell.y * tile + tile * 0.3, 2, tile * 0.4);
    if (!cell.walls.s) ctx.fillRect(ox + cell.x * tile + tile * 0.3, oy + (cell.y + 1) * tile - 1, tile * 0.4, 2);
  }
  for (const key of hall.keys) {
    if (key.taken || !hall.explored.has(cellKey(key.x, key.y))) continue;
    ctx.fillStyle = PALETTE.emberHot;
    ctx.beginPath(); ctx.arc(ox + (key.x + 0.5) * tile, oy + (key.y + 0.5) * tile, Math.max(3, tile * 0.32), 0, Math.PI * 2); ctx.fill();
  }
  for (const warden of hall.wardens) {
    const wc = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
    if (!hall.explored.has(cellKey(wc.x, wc.y))) continue;
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath(); ctx.arc(ox + warden.x * tile, oy + warden.y * tile, Math.max(3, tile * 0.3), 0, Math.PI * 2); ctx.fill();
  }
  // Exit star is always charted: the way out is worth finding, not guessing.
  const ex = ox + (hall.exit.x + 0.5) * tile;
  const ey = oy + (hall.exit.y + 0.5) * tile;
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? tile * 0.28 : tile * 0.62;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = ex + Math.cos(a) * r;
    const py = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  const pc = playerCell(hall);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1f8a8c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ox + hall.player.x * tile, oy + hall.player.y * tile, Math.max(4, tile * 0.36), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  label(ctx, 'EXIT ★', ex, ey - tile * 0.95, 14, PALETTE.exit, 'center', 900);
  label(ctx, 'YOU', ox + (pc.x + 0.5) * tile, oy + pc.y * tile - 8, 12, '#ffffff', 'center', 900);
}

function dimBoard(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(5,7,18,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function statsTable(ctx, run, cx, y) {
  const hall = run.hall;
  const rows = [
    ['Halls cleared', `${run.hallsCleared} / 5`],
    ['Total time', formatTime(run.totalTime)],
    ['Steps counted', String(run.totalSteps)],
    ['Ember keys', String(run.totalKeys)],
    ['Gems', String(run.totalGems)],
    ['Times caught', String(run.catches)],
    ['Map explored', `${exploredPercent(hall)}%`],
    ['FINAL SCORE', String(run.score)],
  ];
  rows.forEach(([name, value], i) => {
    const last = i === rows.length - 1;
    label(ctx, name, cx - 210, y + i * 34, last ? 24 : 21, last ? PALETTE.ember : PALETTE.dim, 'left', last ? 900 : 600);
    label(ctx, value, cx + 210, y + i * 34, last ? 30 : 23, last ? PALETTE.ember : PALETTE.text, 'right', 900);
  });
  return y + rows.length * 34;
}

function drawTitleScreen(ctx, run, now) {
  dimBoard(ctx, 0.45);
  panel(ctx, 250, 118, 780, 574, 'rgba(17,21,42,0.96)');
  label(ctx, '🔥', 640, 182, 44, PALETTE.ember, 'center');
  label(ctx, 'EMBERWICK LABYRINTH', 640, 238, 54, PALETTE.ember, 'center', 900, 'Georgia, serif');
  label(ctx, 'Relight the undercroft, hall by hall. The EXIT portal stays sealed', 640, 288, 22, PALETTE.text, 'center', 600);
  label(ctx, 'until every ember key is pulled from its dead end.', 640, 318, 22, PALETTE.text, 'center', 600);
  const lines = [
    '🗝  Ember keys hide in dead ends — detours are the game',
    '🗺  Your map fills as the lantern reveals each corridor',
    '🗿  Stone wardens chase by corridor, then tire — break away',
    '💎  Gems pay for wrong turns · chalk, compass and dash help',
    '⏱  Beat par, count every step, keep your 3 hearts',
  ];
  lines.forEach((line, i) => label(ctx, line, 640, 372 + i * 40, 22, PALETTE.text, 'center', 600));
  const pulse = 0.75 + 0.25 * Math.sin(now * 4);
  ctx.globalAlpha = pulse;
  label(ctx, 'Press ENTER or click to light the lantern', 640, 606, 27, PALETTE.exit, 'center', 900);
  ctx.globalAlpha = 1;
  label(ctx, 'WASD / arrows walk · Shift dash · click corridor to auto-walk · C chalk · H hint', 640, 650, 18, PALETTE.dim, 'center', 600);
}

function drawOverlayScreen(ctx, run, title, subtitle, now) {
  dimBoard(ctx, 0.66);
  panel(ctx, 390, 250, 500, 300, 'rgba(17,21,42,0.97)');
  label(ctx, title, 640, 340, 52, PALETTE.ember, 'center', 900, 'Georgia, serif');
  label(ctx, subtitle, 640, 410, 21, PALETTE.text, 'center', 600);
  label(ctx, `Time ${formatTime(run.hall.time)} · Steps ${run.hall.steps} · Score ${run.score}`, 640, 470, 22, PALETTE.dim, 'center', 700);
}

function drawClearScreen(ctx, run, now) {
  dimBoard(ctx, 0.6);
  panel(ctx, 330, 150, 620, 520, 'rgba(17,21,42,0.97)');
  label(ctx, 'HALL RELIT! 🔥', 640, 218, 48, PALETTE.exit, 'center', 900, 'Georgia, serif');
  label(ctx, `${run.hall.spec.name} cleared in ${formatTime(run.hall.time)} (par ${formatTime(run.hall.spec.par)})`, 640, 272, 22, PALETTE.text, 'center', 600);
  label(ctx, `Clear bonus +${run.lastBonus || 0}${run.lastUnderPar ? ` · ${run.lastUnderPar}s under par` : ''}`, 640, 310, 22, PALETTE.ember, 'center', 800);
  statsTable(ctx, run, 640, 362);
  label(ctx, 'Press ENTER for the next, darker hall', 640, 640, 25, PALETTE.exit, 'center', 900);
}

function drawVictoryScreen(ctx, run, now) {
  dimBoard(ctx, 0.52);
  panel(ctx, 310, 108, 660, 600, 'rgba(17,21,42,0.97)');
  label(ctx, '🏆 EMBERWICK RELIT!', 640, 176, 50, PALETTE.ember, 'center', 900, 'Georgia, serif');
  label(ctx, 'All five halls burn bright again. The wardens sleep.', 640, 226, 23, PALETTE.text, 'center', 600);
  label(ctx, `Final hall ${formatTime(run.hall.time)} · par ${formatTime(run.hall.spec.par)} · bonus +${run.lastBonus || 0}`, 640, 264, 21, PALETTE.dim, 'center', 700);
  statsTable(ctx, run, 640, 318);
  label(ctx, 'ENTER — descend into the Endless Halls', 640, 636, 25, PALETTE.exit, 'center', 900);
  label(ctx, 'R — new run from Hall I', 640, 672, 20, PALETTE.dim, 'center', 700);
}

function drawDefeatScreen(ctx, run, now) {
  dimBoard(ctx, 0.7);
  panel(ctx, 330, 140, 620, 540, 'rgba(24,16,34,0.97)');
  label(ctx, 'THE LANTERN GOES OUT', 640, 210, 44, PALETTE.danger, 'center', 900, 'Georgia, serif');
  label(ctx, `The wardens caught you in ${run.hall.spec.name}.`, 640, 262, 22, PALETTE.text, 'center', 600);
  statsTable(ctx, run, 640, 318);
  label(ctx, 'Press ENTER or R to relight and try again', 640, 648, 25, PALETTE.exit, 'center', 900);
}
