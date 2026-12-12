// Emberwick Labyrinth — tuning tables for the five halls and the endless descent.
export const VIEW = { width: 1280, height: 800, boardX: 24, boardY: 108, boardW: 856, boardH: 664, sideX: 900, sideW: 356 };

export const HALLS = [
  { name: 'Hall I · Ashen Entry', cols: 19, rows: 13, keys: 2, wardens: 1, gems: 5, oil: 2, braid: 0.10, lantern: 4.3, dark: 0.70, par: 75 },
  { name: 'Hall II · Cinder Vaults', cols: 23, rows: 15, keys: 3, wardens: 2, gems: 7, oil: 2, braid: 0.14, lantern: 4.0, dark: 0.78, par: 110 },
  { name: 'Hall III · The Wickworks', cols: 27, rows: 17, keys: 3, wardens: 3, gems: 9, oil: 3, braid: 0.18, lantern: 3.7, dark: 0.84, par: 150 },
  { name: 'Hall IV · Soot Galleries', cols: 31, rows: 19, keys: 4, wardens: 4, gems: 11, oil: 3, braid: 0.22, lantern: 3.4, dark: 0.89, par: 195 },
  { name: 'Hall V · Heart of Emberwick', cols: 35, rows: 21, keys: 5, wardens: 5, gems: 13, oil: 4, braid: 0.26, lantern: 3.1, dark: 0.92, par: 250 },
];

export function hallSpec(index) {
  if (index < HALLS.length) return { ...HALLS[index], endless: false };
  const extra = index - HALLS.length + 1;
  const base = HALLS[HALLS.length - 1];
  return {
    ...base,
    name: `Endless Hall ${extra} · The Deep Wick`,
    cols: Math.min(45, base.cols + extra * 2),
    rows: Math.min(27, base.rows + extra),
    keys: Math.min(7, base.keys + Math.ceil(extra / 2)),
    wardens: Math.min(8, base.wardens + extra),
    gems: base.gems + extra * 2,
    braid: Math.min(0.34, base.braid + extra * 0.02),
    lantern: Math.max(3.1, base.lantern - extra * 0.12),
    par: base.par + extra * 45,
    endless: true,
  };
}

export const TUNING = {
  walkSpeed: 4.35,
  dashSpeed: 7.1,
  playerRadius: 0.30,
  wardenPatrolSpeed: 1.45,
  wardenChaseSpeed: 3.05,
  wardenSightCells: 7,
  catchDistance: 0.5,
  startHearts: 3,
  maxHearts: 5,
  catchTimePenalty: 10,
  hintCost: 150,
  hintSeconds: 4.5,
  gemBaseScore: 100,
  keyScore: 350,
  oilScore: 40,
  hallClearScore: 1000,
  lanternDrainPerSecond: 0.55,
  lanternMax: 100,
};
