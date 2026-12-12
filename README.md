# Emberwick Labyrinth

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/feralberry6216-design/emberwick-labyrinth/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/feralberry6216-design/emberwick-labyrinth/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

You are the lamp-keeper's apprentice, relighting the Emberwick undercroft hall
by hall. Each hall is a seeded, braided maze: the EXIT portal stays sealed
until every ember key is pulled from its dead end, your lantern reveals the
corridors and fills the map as you go, and stone wardens patrol the dark —
they chase by corridor, tire, and cost you a heart and 10 seconds when they
catch you. Gems reward wrong turns; chalk marks, a compass hint, dashing,
oil flasks and brazier checkpoints change the route. Five halls, then endless.

Entered in the make.fun best maze game competition:
https://make.fun/c/best-maze-game-20261212-1200

## Play

Serve `game/` with any static server (or `node serve.ts`) and open it in a
desktop browser. No build step, no network requests, no libraries — canvas
and synthesised WebAudio only.

- WASD / arrows — walk · Shift — dash
- Click a corridor — auto-walk there
- C — chalk mark · H — compass hint (−150 points)
- P — pause · R — restart · M — mute · Enter — confirm

## Layout

- `game/src/maze.js` — braided maze generation and corridor BFS
- `game/src/world.js` — halls, wardens, keys, tools, scoring (pure logic)
- `game/src/render.js` — lamp-lit board, filling minimap, HUD, screens
- `game/src/input.js`, `audio.js`, `shots.js`, `config.js`, `random.js`
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json`
