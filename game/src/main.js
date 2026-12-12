// Emberwick Labyrinth — entry point: wires input, world, rendering and sound.
import { isMuted, playEvent, setMuted } from './audio.js';
import { createInput, pixelToCell } from './input.js';
import { boardGeometry, drawGame } from './render.js';
import { poseShot } from './shots.js';
import { advanceHall, buyCompassHint, createRun, drainEvents, dropChalk, setAutoWalk, startRun, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'emberwick';
const run = createRun(seed);
startRun(run);
run.screen = 'title';

const shot = params.get('shot');
if (shot) poseShot(run, shot);

function confirmAction() {
  if (run.screen === 'title' || run.screen === 'defeat') startRun(run);
  else if (run.screen === 'clear' || run.screen === 'victory') advanceHall(run);
  else if (run.screen === 'paused') run.screen = 'playing';
}

const input = createInput(canvas, () => boardGeometry(run.hall), {
  onKey(code) {
    if (code === 'Enter' || code === 'Space') confirmAction();
    else if (code === 'KeyP' || code === 'Escape') {
      if (run.screen === 'playing') run.screen = 'paused';
      else if (run.screen === 'paused') run.screen = 'playing';
    } else if (code === 'KeyR') startRun(run);
    else if (code === 'KeyM') setMuted(!isMuted());
    else if (code === 'KeyC' && run.screen === 'playing') dropChalk(run);
    else if (code === 'KeyH' && run.screen === 'playing') buyCompassHint(run);
    else if (code === 'KeyE' && run.screen === 'victory') advanceHall(run);
  },
  onPointer(px, py, geometry) {
    if (run.screen !== 'playing') { confirmAction(); return; }
    const cell = pixelToCell(px, py, geometry);
    if (cell) setAutoWalk(run, cell);
  },
});

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  updateWorld(run, input, dt);
  for (const event of drainEvents(run)) playEvent(event);
  drawGame(ctx, run, timestamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
