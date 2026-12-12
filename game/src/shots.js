// Screenshot presets (?shot=cover|deep|title|victory): real play states,
// posed by actually walking routes through the generated halls, then frozen.
import { cellKey, pathBetween } from './maze.js';
import { advanceHall, playerCell, revealAroundPlayer, say, startHall, startRun } from './world.js';

function revealNearPath(run, cells, radius = 1.7) {
  const hall = run.hall;
  for (const cell of cells) {
    for (let y = cell.y - 3; y <= cell.y + 3; y++) {
      for (let x = cell.x - 3; x <= cell.x + 3; x++) {
        if (x < 0 || y < 0 || x >= hall.maze.cols || y >= hall.maze.rows) continue;
        if (Math.hypot(x - cell.x, y - cell.y) <= radius) hall.explored.add(cellKey(x, y));
      }
    }
  }
}

function walkRoute(run, goal, fraction) {
  const hall = run.hall;
  const path = pathBetween(hall.maze, playerCell(hall), goal);
  const take = Math.max(1, Math.floor(path.length * fraction));
  const walked = path.slice(0, take);
  revealNearPath(run, walked);
  const end = walked[walked.length - 1];
  hall.player.x = end.x + 0.5;
  hall.player.y = end.y + 0.5;
  hall.lastCell = { ...end };
  hall.steps += walked.length;
  run.totalSteps += walked.length;
  revealAroundPlayer(run);
  return path;
}

function placeWardenNear(run, index, cellsAway, mode) {
  const hall = run.hall;
  const pc = playerCell(hall);
  const candidates = hall.maze.cells
    .map((c) => ({ c, d: Math.abs(c.x - pc.x) + Math.abs(c.y - pc.y) }))
    .filter((o) => o.d >= cellsAway && o.d <= cellsAway + 2)
    .sort((a, b) => a.d - b.d);
  const spot = candidates[Math.floor(candidates.length / 3)]?.c || hall.exit;
  const warden = hall.wardens[index % hall.wardens.length];
  warden.x = spot.x + 0.5;
  warden.y = spot.y + 0.5;
  warden.mode = mode;
  hall.explored.add(cellKey(spot.x, spot.y));
}

export function poseShot(run, name) {
  if (name === 'title') {
    startRun(run);
    run.screen = 'title';
    walkRoute(run, run.hall.exit, 0.35);
    run.frozen = true;
    return true;
  }
  if (name === 'cover') {
    startRun(run);
    advanceHall(run); // Hall II: bigger maze, two wardens
    const hall = run.hall;
    const firstKey = hall.keys[0];
    walkRoute(run, firstKey, 1);
    firstKey.taken = true;
    hall.keysHeld = 1;
    run.totalKeys = 1;
    const gem = hall.gems.find((g) => !g.taken);
    if (gem) { gem.taken = true; hall.gemsTaken = 1; run.totalGems = 1; }
    walkRoute(run, hall.keys[1], 0.38);
    hall.chalk.add(cellKey(playerCell(hall).x - 2, playerCell(hall).y));
    hall.hintPath = pathBetween(hall.maze, playerCell(hall), hall.keys[1]);
    run.totalTime = 52.4;
    hall.time = 52.4;
    hall.hintUntil = run.totalTime + 4;
    hall.steps = 87;
    run.totalSteps = 87;
    run.score = 1240;
    hall.lanternFuel = 72;
    placeWardenNear(run, 0, 6, 'patrol');
    say(run, 'Ember key 1/3. Compass embers point to the next key — wardens patrol the dark.', 30);
    run.frozen = true;
    return true;
  }
  if (name === 'deep') {
    startRun(run);
    startHall(run, 3);
    run.screen = 'playing';
    const hall = run.hall;
    walkRoute(run, hall.keys[0], 1);
    hall.keys[0].taken = true;
    walkRoute(run, hall.keys[1], 1);
    hall.keys[1].taken = true;
    hall.keysHeld = 2;
    run.totalKeys = 2;
    walkRoute(run, hall.exit, 0.42);
    run.totalTime = 132.6;
    hall.time = 132.6;
    hall.steps = 214;
    run.totalSteps = 214;
    run.score = 3860;
    run.hearts = 2;
    run.catches = 1;
    hall.lanternFuel = 38;
    hall.stamina = 0.55;
    placeWardenNear(run, 0, 4, 'chase');
    placeWardenNear(run, 1, 7, 'patrol');
    say(run, 'A stone warden has your scent — dash (Shift) or break line of corridor!', 30);
    run.frozen = true;
    return true;
  }
  if (name === 'victory') {
    startRun(run);
    startHall(run, 4);
    const hall = run.hall;
    walkRoute(run, hall.exit, 1);
    for (const key of hall.keys) key.taken = true;
    hall.keysHeld = hall.spec.keys;
    revealNearPath(run, hall.maze.cells.filter((c) => (c.x + c.y) % 2 === 0), 1.6);
    run.hallsCleared = 5;
    run.totalTime = 612.8;
    hall.time = 218.4;
    hall.steps = 342;
    run.totalSteps = 1187;
    run.totalKeys = 17;
    run.totalGems = 31;
    run.catches = 2;
    run.hearts = 2;
    run.score = 9840;
    run.lastBonus = 1316;
    run.lastUnderPar = 32;
    run.screen = 'victory';
    run.frozen = true;
    return true;
  }
  return false;
}
