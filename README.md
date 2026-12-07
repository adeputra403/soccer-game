# Liga Senja

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/adeputra403/soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/adeputra403/soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Liga Senja** is an original arcade soccer game for the make.fun bounty
[Make the best soccer game](https://make.fun/c/best-soccer-game-20261207-1600):
a full 5v5 match, Elang Senja (yellow) against Badak Biru (blue), two minutes
on the clock, played with keyboard and mouse in a desktop browser — fully
offline, no network requests, no external assets.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). Press **Enter** or click to kick off.

- **WASD / arrow keys** — move the active player (gold ring + arrow; the game
  switches to the teammate nearest the ball automatically)
- **Mouse click** — kick / pass toward the cursor; hold to charge a hard shot
- **Space** — sprint, and tackle when close to the ball carrier
- **P / Esc** — pause · **Enter** — start / play again

## The match

- 5v5 including goalkeepers, top-down pitch with marked areas, two goals
- Two-minute match (02:00 → 00:00), live scoreboard and clock, goal
  celebrations with a "GOOOL!" banner, confetti and crowd applause, then a
  kickoff; the final whistle opens the result panel with match stats
- Every player is identifiable at a glance: a big shirt number (1–5), a name
  and role at kickoff, keepers in the team's second colour (red / orange),
  and small kit variations (shoes, headband, size)
- Teammates hold formation and open up for passes; opponents press, pass
  out of trouble and shoot; keepers hold their line and dive at fast shots
- Synthesised WebAudio sounds (kick thump, whistle, cheers, applause, clock
  ticks, keeper saves) and effects (kick dust, ball trail, speed lines,
  screen shake on hard shots, fireworks — only when you win)

## Screenshots

Four deterministic renders from the game itself (`seed=44`):

1. `01-cover.png` — open play, 1–0, clock running
2. `02-goal.png` — the "GOOOL!" moment
3. `03-title.png` — title screen with both squads
4. `04-fulltime.png` — the full-time result panel

## Structure

- `game/index.html` — the page (one canvas, one module script)
- `game/src/config.js` — tuning, colours, rosters, formations
- `game/src/world.js` — match state machine (title, kickoff, play, goal,
  full time), clock, score, stats
- `game/src/physics.js` — ball rolling, bouncing, trapping, goals, posts
- `game/src/ai.js` — teammates, opponents, keepers, and the autopilot
- `game/src/render.js` — pitch, players, HUD, panels, banners
- `game/src/particles.js` — dust, trails, confetti, fireworks, crowd
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/input.js` — keyboard + mouse, charged kicks
- `game/src/shots.js` — the four deterministic screenshot scenes
- `game/src/random.js` — seeded RNG (same seed, same match)
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  `dossier.json` with the vendored make.fun library)
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see [LICENSE](LICENSE).
