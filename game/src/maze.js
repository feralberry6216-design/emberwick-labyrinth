// Maze generation and corridor pathfinding.
// A braided recursive-backtracker maze: loops are knocked through on purpose,
// so fleeing a warden is a route choice, not a coin flip at a dead end.
import { makeRandom } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const cellKey = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function generateMaze(cols, rows, braidChance, seedText) {
  const rng = makeRandom(seedText);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false, shade: rng.next() });
    }
  }
  const maze = { cols, rows, cells, seedText };
  const at = (x, y) => cells[y * cols + x];

  // Recursive backtracker (iterative, so big halls never blow the stack).
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: inBounds(maze, current.x + d.dx, current.y + d.dy) ? at(current.x + d.dx, current.y + d.dy) : null }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = rng.pick(options);
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braiding: remove extra walls, preferring dead ends, to create escape loops.
  let loops = 0;
  for (const cell of rng.shuffle(cells)) {
    const degree = openNeighbours(maze, cell.x, cell.y).length;
    const chance = degree <= 1 ? braidChance * 2.2 : braidChance * 0.55;
    if (rng.next() > chance) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && inBounds(maze, cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const d = rng.pick(closed);
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
    loops++;
  }
  maze.loops = loops;
  return maze;
}

export function cellAt(maze, x, y) {
  return inBounds(maze, x, y) ? maze.cells[y * maze.cols + x] : null;
}

export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  if (!cell) return [];
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.wall] && inBounds(maze, x + d.dx, y + d.dy)) out.push({ x: x + d.dx, y: y + d.dy, dir: d });
  }
  return out;
}

export function deadEnds(maze) {
  return maze.cells.filter((c) => openNeighbours(maze, c.x, c.y).length === 1);
}

export function junctions(maze) {
  return maze.cells.filter((c) => openNeighbours(maze, c.x, c.y).length >= 3);
}

// Breadth-first search over corridors. Returns { dist: Map, prev: Map }.
export function bfsFrom(maze, start) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const prev = new Map();
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const key = cellKey(n.x, n.y);
      if (dist.has(key)) continue;
      dist.set(key, d + 1);
      prev.set(key, cur);
      queue.push({ x: n.x, y: n.y });
    }
  }
  return { dist, prev };
}

export function pathBetween(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];
  const { dist, prev } = bfsFrom(maze, start);
  if (!dist.has(cellKey(goal.x, goal.y))) return [];
  const path = [{ x: goal.x, y: goal.y }];
  let cur = goal;
  while (!(cur.x === start.x && cur.y === start.y)) {
    cur = prev.get(cellKey(cur.x, cur.y));
    if (!cur) return [];
    path.push({ x: cur.x, y: cur.y });
  }
  return path.reverse();
}

export function farthestCell(maze, start) {
  const { dist } = bfsFrom(maze, start);
  let best = start, bestDist = -1;
  for (const [key, d] of dist) {
    if (d > bestDist) {
      bestDist = d;
      const [x, y] = key.split(',').map(Number);
      best = { x, y };
    }
  }
  return { cell: best, distance: bestDist };
}

// Wall rectangles in cell units, for circle-vs-wall movement collision.
export function wallRectangles(maze) {
  const rects = [];
  const t = 0.16;
  for (const cell of maze.cells) {
    if (cell.walls.n) rects.push({ x: cell.x - t / 2, y: cell.y - t / 2, w: 1 + t, h: t });
    if (cell.walls.w) rects.push({ x: cell.x - t / 2, y: cell.y - t / 2, w: t, h: 1 + t });
    if (cell.y === maze.rows - 1 && cell.walls.s) rects.push({ x: cell.x - t / 2, y: cell.y + 1 - t / 2, w: 1 + t, h: t });
    if (cell.x === maze.cols - 1 && cell.walls.e) rects.push({ x: cell.x + 1 - t / 2, y: cell.y - t / 2, w: t, h: 1 + t });
  }
  return rects;
}
