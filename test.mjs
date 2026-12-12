// Headless play-test: an autopilot walks real routes (click-to-walk BFS)
// through Hall I — every ember key, then the unsealed EXIT — using the same
// updateWorld the browser runs. Wardens, catches and respawns are live.
import assert from 'node:assert';
import { advanceHall, createRun, playerCell, setAutoWalk, startRun, updateWorld } from './game/src/world.js';
import { pathBetween } from './game/src/maze.js';

const run = createRun('emberwick');
startRun(run);
assert.equal(run.screen, 'playing');
assert.ok(run.hall.keys.length >= 2, 'hall has ember keys');
assert.ok(pathBetween(run.hall.maze, run.hall.start, run.hall.exit).length > 10, 'exit reachable');

const dt = 1 / 60;
let ticks = 0;
function walkTo(cell, label) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (!setAutoWalk(run, cell)) return;
    while (run.hall.autoPath.length && run.screen === 'playing' && ticks < 60 * 600) {
      updateWorld(run, { dx: 0, dy: 0, dash: true }, dt);
      ticks++;
    }
    const pc = playerCell(run.hall);
    if (pc.x === cell.x && pc.y === cell.y) return;
    if (run.screen !== 'playing') return;
  }
  throw new Error(`autopilot never reached ${label}`);
}

for (const key of [...run.hall.keys]) walkTo({ x: key.x, y: key.y }, 'ember key');
assert.equal(run.hall.keysHeld, run.hall.spec.keys, 'all keys collected');
walkTo(run.hall.exit, 'exit portal');
assert.equal(run.screen, 'clear', `hall cleared (screen=${run.screen})`);
assert.ok(run.score > 0, 'score counted');
assert.ok(run.hall.steps > 20, 'steps counted');
assert.ok(run.hall.time > 0, 'run timed');
console.log(`Hall I cleared: time=${run.hall.time.toFixed(1)}s steps=${run.hall.steps} score=${run.score} hearts=${run.hearts} catches=${run.catches}`);

advanceHall(run);
assert.equal(run.screen, 'playing');
assert.equal(run.hallIndex, 1);
for (const key of [...run.hall.keys]) walkTo({ x: key.x, y: key.y }, 'hall II key');
walkTo(run.hall.exit, 'hall II exit');
console.log(`Hall II result: screen=${run.screen} time=${run.hall.time.toFixed(1)}s steps=${run.hall.steps} score=${run.score} hearts=${run.hearts}`);
console.log('test.mjs: OK');
