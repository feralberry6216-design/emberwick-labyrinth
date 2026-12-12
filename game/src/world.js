// World rules: halls, the lamp-keeper, stone wardens, keys, tools and scoring.
// Pure logic with no DOM, so the same code is play-tested headlessly in Node.
import { TUNING, hallSpec } from './config.js';
import { bfsFrom, cellKey, deadEnds, farthestCell, generateMaze, junctions, openNeighbours, pathBetween, wallRectangles } from './maze.js';
import { makeRandom } from './random.js';

export function createRun(seedText = 'emberwick') {
  return {
    seedText,
    screen: 'title',
    hallIndex: 0,
    score: 0,
    hearts: TUNING.startHearts,
    totalTime: 0,
    totalSteps: 0,
    totalGems: 0,
    totalKeys: 0,
    catches: 0,
    hallsCleared: 0,
    muted: false,
    hall: null,
    message: '',
    messageUntil: 0,
    events: [],
    frozen: false,
  };
}

export function startRun(run) {
  run.score = 0;
  run.hearts = TUNING.startHearts;
  run.totalTime = 0;
  run.totalSteps = 0;
  run.totalGems = 0;
  run.totalKeys = 0;
  run.catches = 0;
  run.hallsCleared = 0;
  run.hallIndex = 0;
  startHall(run, 0);
  run.screen = 'playing';
  return run;
}

function spreadPicks(rng, candidates, count, avoid, minGap) {
  const picked = [];
  const pool = rng.shuffle(candidates);
  for (const c of pool) {
    if (picked.length >= count) break;
    if (avoid.some((a) => a.x === c.x && a.y === c.y)) continue;
    if (picked.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < minGap)) continue;
    picked.push({ x: c.x, y: c.y });
  }
  for (const c of pool) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.x === c.x && p.y === c.y) && !avoid.some((a) => a.x === c.x && a.y === c.y)) picked.push({ x: c.x, y: c.y });
  }
  return picked;
}

export function startHall(run, hallIndex) {
  const spec = hallSpec(hallIndex);
  const seedText = `${run.seedText}-hall-${hallIndex + 1}`;
  const maze = generateMaze(spec.cols, spec.rows, spec.braid, seedText);
  const rng = makeRandom(`${seedText}-placement`);
  const start = { x: 0, y: spec.rows - 1 };
  const exitInfo = farthestCell(maze, start);
  const exit = exitInfo.cell;
  const { dist } = bfsFrom(maze, start);
  const ends = deadEnds(maze)
    .filter((c) => !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y))
    .sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0));

  // Ember keys hide in far dead ends: the detour IS the game.
  const keyCells = spreadPicks(rng, ends.slice(0, Math.max(10, ends.length >> 1)), spec.keys, [start, exit], 6);
  const used = [start, exit, ...keyCells];
  const gemCells = spreadPicks(rng, ends, spec.gems, used, 3);
  const oilCells = spreadPicks(rng, junctions(maze), spec.oil, [...used, ...gemCells], 7);
  const brazierCells = spreadPicks(rng, junctions(maze), 2, [...used, ...gemCells, ...oilCells], 9);
  const farCells = maze.cells.filter((c) => (dist.get(cellKey(c.x, c.y)) || 0) > exitInfo.distance * 0.45);
  const wardenCells = spreadPicks(rng, farCells, spec.wardens, used, 8);

  run.hallIndex = hallIndex;
  run.hall = {
    spec,
    maze,
    walls: wallRectangles(maze),
    start,
    exit,
    exitDistance: exitInfo.distance,
    player: { x: start.x + 0.5, y: start.y + 0.5, vx: 0, vy: 0, facing: 1, moving: false, stepPhase: 0 },
    checkpoint: { ...start },
    keys: keyCells.map((c) => ({ ...c, taken: false })),
    gems: gemCells.map((c) => ({ ...c, taken: false })),
    oils: oilCells.map((c) => ({ ...c, taken: false })),
    braziers: brazierCells.map((c) => ({ ...c, lit: false })),
    wardens: wardenCells.map((c, i) => ({
      x: c.x + 0.5, y: c.y + 0.5, home: c, path: [], pathIndex: 0,
      mode: 'patrol', stamina: 1, repathIn: i * 0.13, stunUntil: 0, alerted: false, phase: rng.next() * 6,
    })),
    explored: new Set(),
    chalk: new Set(),
    hintPath: [],
    hintUntil: 0,
    autoPath: [],
    time: 0,
    steps: 0,
    lastCell: { ...start },
    keysHeld: 0,
    gemsTaken: 0,
    combo: 0,
    comboUntil: 0,
    lanternFuel: TUNING.lanternMax,
    stamina: 1,
    invulnerableUntil: 0,
    rng: makeRandom(`${seedText}-wardens`),
    cleared: false,
  };
  revealAroundPlayer(run);
  say(run, `${spec.name} — find ${spec.keys} ember keys, then reach the EXIT portal.`, 5);
  return run.hall;
}

export function playerCell(hall) {
  return {
    x: Math.max(0, Math.min(hall.maze.cols - 1, Math.floor(hall.player.x))),
    y: Math.max(0, Math.min(hall.maze.rows - 1, Math.floor(hall.player.y))),
  };
}

export function lanternRadius(run) {
  const hall = run.hall;
  const fuelFactor = 0.45 + 0.55 * (hall.lanternFuel / TUNING.lanternMax);
  return hall.spec.lantern * fuelFactor;
}

export function revealAroundPlayer(run) {
  const hall = run.hall;
  const radius = lanternRadius(run) * 0.78;
  const pc = playerCell(hall);
  const span = Math.ceil(radius);
  for (let y = pc.y - span; y <= pc.y + span; y++) {
    for (let x = pc.x - span; x <= pc.x + span; x++) {
      if (x < 0 || y < 0 || x >= hall.maze.cols || y >= hall.maze.rows) continue;
      const dx = x + 0.5 - hall.player.x;
      const dy = y + 0.5 - hall.player.y;
      if (dx * dx + dy * dy <= radius * radius) hall.explored.add(cellKey(x, y));
    }
  }
}

export function exploredPercent(hall) {
  return Math.round((100 * hall.explored.size) / (hall.maze.cols * hall.maze.rows));
}

export function say(run, text, seconds = 3.5) {
  run.message = text;
  run.messageUntil = run.totalTime + seconds;
}

function emit(run, type, data = {}) {
  run.events.push({ type, ...data });
}

export function drainEvents(run) {
  const events = run.events;
  run.events = [];
  return events;
}

// ---- movement with wall collision (continuous, not grid hops) ----
function collideAxis(hall, axis) {
  const p = hall.player;
  const r = TUNING.playerRadius;
  for (const wall of hall.walls) {
    if (p.x + r <= wall.x || p.x - r >= wall.x + wall.w || p.y + r <= wall.y || p.y - r >= wall.y + wall.h) continue;
    if (axis === 'x') p.x = p.vx > 0 ? wall.x - r : wall.x + wall.w + r;
    else p.y = p.vy > 0 ? wall.y - r : wall.y + wall.h + r;
  }
  p.x = Math.max(r, Math.min(hall.maze.cols - r, p.x));
  p.y = Math.max(r, Math.min(hall.maze.rows - r, p.y));
}

function movePlayer(run, input, dt) {
  const hall = run.hall;
  const p = hall.player;
  let dx = input.dx || 0;
  let dy = input.dy || 0;

  if ((dx || dy) && hall.autoPath.length) hall.autoPath = [];
  if (!dx && !dy && hall.autoPath.length) {
    const target = hall.autoPath[0];
    const tx = target.x + 0.5 - p.x;
    const ty = target.y + 0.5 - p.y;
    if (Math.hypot(tx, ty) < 0.09) hall.autoPath.shift();
    else { dx = tx; dy = ty; }
  }
  const length = Math.hypot(dx, dy);
  p.moving = length > 0.01;
  if (!p.moving) { p.vx = 0; p.vy = 0; hall.stamina = Math.min(1, hall.stamina + dt * 0.35); return; }

  const wantDash = input.dash && hall.stamina > 0.04;
  const speed = wantDash ? TUNING.dashSpeed : TUNING.walkSpeed;
  hall.stamina = wantDash ? Math.max(0, hall.stamina - dt * 0.42) : Math.min(1, hall.stamina + dt * 0.22);
  p.vx = (dx / length) * speed;
  p.vy = (dy / length) * speed;
  if (Math.abs(dx) > 0.05) p.facing = dx > 0 ? 1 : -1;
  p.x += p.vx * dt;
  collideAxis(hall, 'x');
  p.y += p.vy * dt;
  collideAxis(hall, 'y');
  p.stepPhase += dt * speed * 2.4;

  const cell = playerCell(hall);
  if (cell.x !== hall.lastCell.x || cell.y !== hall.lastCell.y) {
    hall.lastCell = cell;
    hall.steps++;
    run.totalSteps++;
    emit(run, 'step');
  }
}

export function setAutoWalk(run, cell) {
  const hall = run.hall;
  if (!hall || run.screen !== 'playing') return false;
  const path = pathBetween(hall.maze, playerCell(hall), cell);
  if (path.length < 2) return false;
  hall.autoPath = path.slice(1);
  emit(run, 'clickwalk', { cells: path.length - 1 });
  return true;
}

// ---- tools that change the route ----
export function dropChalk(run) {
  const hall = run.hall;
  const cell = playerCell(hall);
  const key = cellKey(cell.x, cell.y);
  if (hall.chalk.has(key)) hall.chalk.delete(key);
  else hall.chalk.add(key);
  emit(run, 'chalk');
}

export function buyCompassHint(run) {
  const hall = run.hall;
  if (run.score < TUNING.hintCost) { say(run, `Compass hint costs ${TUNING.hintCost} points — grab gems first.`); emit(run, 'denied'); return false; }
  const remaining = hall.keys.filter((k) => !k.taken);
  const goal = remaining.length
    ? remaining.sort((a, b) => manhattan(playerCell(hall), a) - manhattan(playerCell(hall), b))[0]
    : hall.exit;
  run.score -= TUNING.hintCost;
  hall.hintPath = pathBetween(hall.maze, playerCell(hall), goal);
  hall.hintUntil = run.totalTime + TUNING.hintSeconds;
  say(run, remaining.length ? 'Compass embers point to the nearest ember key.' : 'Compass embers point to the EXIT portal.');
  emit(run, 'hint');
  return true;
}

const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---- wardens: patrol, chase by corridor BFS, tire, and catch ----
function updateWarden(run, warden, dt) {
  const hall = run.hall;
  if (run.totalTime < warden.stunUntil) return;
  warden.repathIn -= dt;
  const wCell = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
  const pCell = playerCell(hall);
  const { dist } = bfsFrom(hall.maze, wCell);
  const playerDist = dist.get(cellKey(pCell.x, pCell.y)) ?? 999;
  const canSee = playerDist <= TUNING.wardenSightCells;

  if (canSee && warden.mode !== 'chase' && warden.stamina > 0.25) {
    warden.mode = 'chase';
    if (!warden.alerted) { emit(run, 'alert'); say(run, 'A stone warden has your scent — break line of corridor!'); }
    warden.alerted = true;
  }
  if (warden.mode === 'chase') {
    warden.stamina = Math.max(0, warden.stamina - dt * 0.16);
    if (warden.stamina <= 0 || playerDist > TUNING.wardenSightCells + 5) {
      warden.mode = 'rest';
      say(run, 'The warden grinds to a halt, spent. Move now.');
    }
  } else if (warden.mode === 'rest') {
    warden.stamina = Math.min(1, warden.stamina + dt * 0.30);
    if (warden.stamina > 0.65) { warden.mode = 'patrol'; warden.alerted = false; }
  } else {
    warden.stamina = Math.min(1, warden.stamina + dt * 0.2);
  }

  if (warden.repathIn <= 0 || !warden.path.length) {
    warden.repathIn = 0.45;
    let goal = pCell;
    if (warden.mode !== 'chase') {
      const options = hall.maze.cells.filter((c) => {
        const d = dist.get(cellKey(c.x, c.y)) ?? 999;
        return d >= 5 && d <= 11;
      });
      goal = options.length ? hall.rng.pick(options) : warden.home;
    }
    warden.path = pathBetween(hall.maze, wCell, goal).slice(1);
  }

  const speed = warden.mode === 'chase' ? TUNING.wardenChaseSpeed
    : warden.mode === 'rest' ? 0.55 : TUNING.wardenPatrolSpeed;
  const target = warden.path[0];
  if (target) {
    const tx = target.x + 0.5 - warden.x;
    const ty = target.y + 0.5 - warden.y;
    const len = Math.hypot(tx, ty);
    if (len < 0.08) warden.path.shift();
    else { warden.x += (tx / len) * speed * dt; warden.y += (ty / len) * speed * dt; }
  }
  warden.phase += dt * (warden.mode === 'chase' ? 9 : 4);

  const gap = Math.hypot(warden.x - hall.player.x, warden.y - hall.player.y);
  if (gap < TUNING.catchDistance && run.totalTime >= hall.invulnerableUntil) catchPlayer(run, warden);
}

function catchPlayer(run, warden) {
  const hall = run.hall;
  run.hearts--;
  run.catches++;
  hall.time += TUNING.catchTimePenalty;
  hall.combo = 0;
  hall.autoPath = [];
  warden.stunUntil = run.totalTime + 2.5;
  warden.mode = 'rest';
  warden.stamina = 0;
  emit(run, 'caught');
  if (run.hearts <= 0) {
    run.screen = 'defeat';
    emit(run, 'lose');
    return;
  }
  hall.player.x = hall.checkpoint.x + 0.5;
  hall.player.y = hall.checkpoint.y + 0.5;
  hall.lastCell = { ...hall.checkpoint };
  hall.invulnerableUntil = run.totalTime + 2.5;
  hall.lanternFuel = Math.max(hall.lanternFuel, 45);
  say(run, `Caught! −1 heart, +${TUNING.catchTimePenalty}s. You wake at the last lit brazier.`, 4.5);
  revealAroundPlayer(run);
}

// ---- pickups, checkpoints, the sealed exit ----
function checkPickups(run) {
  const hall = run.hall;
  const cell = playerCell(hall);
  for (const key of hall.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      hall.keysHeld++;
      run.totalKeys++;
      run.score += TUNING.keyScore;
      emit(run, 'key');
      say(run, hall.keysHeld >= hall.spec.keys
        ? 'All ember keys held — the EXIT portal is unsealed. Run!'
        : `Ember key ${hall.keysHeld}/${hall.spec.keys}. The portal seal weakens.`, 4);
    }
  }
  for (const gem of hall.gems) {
    if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
      gem.taken = true;
      hall.gemsTaken++;
      run.totalGems++;
      hall.combo = run.totalTime < hall.comboUntil ? hall.combo + 1 : 1;
      hall.comboUntil = run.totalTime + 6;
      const gained = TUNING.gemBaseScore + (hall.combo - 1) * 50;
      run.score += gained;
      emit(run, 'gem', { combo: hall.combo });
      if (hall.combo >= 3) say(run, `Gem combo ×${hall.combo} (+${gained}). Dead ends pay.`);
    }
  }
  for (const oil of hall.oils) {
    if (!oil.taken && oil.x === cell.x && oil.y === cell.y) {
      oil.taken = true;
      hall.lanternFuel = TUNING.lanternMax;
      run.score += TUNING.oilScore;
      emit(run, 'oil');
      say(run, 'Oil flask — lantern refilled, the dark pulls back.');
    }
  }
  for (const brazier of hall.braziers) {
    if (brazier.x === cell.x && brazier.y === cell.y && (hall.checkpoint.x !== cell.x || hall.checkpoint.y !== cell.y)) {
      hall.checkpoint = { x: cell.x, y: cell.y };
      if (!brazier.lit) { brazier.lit = true; run.score += 75; }
      emit(run, 'brazier');
      say(run, 'Brazier lit — checkpoint set. A catch now costs less ground.');
    }
  }
  if (cell.x === hall.exit.x && cell.y === hall.exit.y) {
    if (hall.keysHeld >= hall.spec.keys) clearHall(run);
    else if (!hall.exitWarnedAt || run.totalTime - hall.exitWarnedAt > 4) {
      hall.exitWarnedAt = run.totalTime;
      emit(run, 'denied');
      say(run, `The EXIT portal is sealed: ${hall.spec.keys - hall.keysHeld} ember key(s) still hide in dead ends.`, 4);
    }
  }
}

export function clearHall(run) {
  const hall = run.hall;
  hall.cleared = true;
  const underPar = Math.max(0, Math.round(hall.spec.par - hall.time));
  const bonus = TUNING.hallClearScore + underPar * 10 + exploredPercent(hall) * 2;
  run.score += bonus;
  run.hallsCleared++;
  run.lastBonus = bonus;
  run.lastUnderPar = underPar;
  emit(run, 'portal');
  run.screen = run.hallIndex >= 4 && !hall.spec.endless ? 'victory' : 'clear';
  if (run.screen === 'victory') emit(run, 'win');
}

export function advanceHall(run) {
  startHall(run, run.hallIndex + 1);
  run.screen = 'playing';
}

export function updateWorld(run, input, dt) {
  if (run.screen !== 'playing' || run.frozen) return;
  const hall = run.hall;
  run.totalTime += dt;
  hall.time += dt;
  hall.lanternFuel = Math.max(14, hall.lanternFuel - TUNING.lanternDrainPerSecond * dt);
  movePlayer(run, input, dt);
  revealAroundPlayer(run);
  checkPickups(run);
  if (run.screen !== 'playing') return;
  for (const warden of hall.wardens) {
    updateWarden(run, warden, dt);
    if (run.screen !== 'playing') break;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export { openNeighbours, pathBetween };
