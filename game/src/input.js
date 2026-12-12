// Keyboard and mouse input: WASD/arrows to walk, Shift to dash,
// click any corridor to auto-walk there along the shortest route.
export function createInput(canvas, boardGeometry, handlers) {
  const held = new Set();
  const input = { dx: 0, dy: 0, dash: false };

  function refreshAxes() {
    input.dx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    input.dy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    input.dash = held.has('dash');
  }

  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'dash', ShiftRight: 'dash',
  };

  window.addEventListener('keydown', (event) => {
    if (keyMap[event.code]) {
      held.add(keyMap[event.code]);
      refreshAxes();
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    handlers.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) {
      held.delete(keyMap[event.code]);
      refreshAxes();
    }
  });
  window.addEventListener('blur', () => { held.clear(); refreshAxes(); });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onPointer(px, py, boardGeometry());
  });

  return input;
}

export function pixelToCell(px, py, geometry) {
  const x = Math.floor((px - geometry.x) / geometry.tile);
  const y = Math.floor((py - geometry.y) / geometry.tile);
  if (x < 0 || y < 0 || x >= geometry.cols || y >= geometry.rows) return null;
  return { x, y };
}
