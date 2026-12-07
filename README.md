# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/adeputra403/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/adeputra403/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Liga Senja** — a 5v5 arcade soccer game in the browser: Elang Senja (yellow, you) vs Badak Biru (blue, AI) for two minutes under the evening sky. Dribble, pass, charge a shot, sprint, tackle — then hear the crowd and the fireworks when you win. Indonesian, offline, no build step, all art and sound made in code (Canvas 2D + synthesized WebAudio).

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **WASD / arrow keys** — move the ringed player (the game switches to the teammate nearest the ball).
- **Mouse click** — kick toward the cursor; hold to charge a harder shot. Click near a teammate to pass to them.
- **Space** — sprint (drains stamina) / tackle when defending.
- **P / Esc** — pause. **Enter** — start / play again.
- Score more than Badak Biru in 2:00. The goalkeeper dives at shots, the crowd reacts to goals, and a win ends in fireworks.

## The teams

Elang Senja — #1 Rajawali (keeper, red), #2 Garuda, #3 Camar, #4 Alap-alap, #5 Bondol (striker). Badak Biru — #1 Tanduk (keeper, orange), #2 Baja, #3 Cula, #4 Gempur, #5 Tangguh. Big numbers, name + role at kickoff, a different keeper kit, an active-player ring with a stamina bar, and small kit variants make every player tellable apart at a glance.

## Shots

`screenshots/` holds four deterministic renders of the game's own code (`?shot=cover|goal|title|fulltime&seed=44`): live play at 1–0, the goal celebration, the title screen, and the full-time 2–0 win.

## Files

- `game/` — the static game: `index.html` plus one ES module per job (`config`, `random`, `input`, `physics`, `ai`, `audio`, `particles`, `world`, `render`, `shots`, `main`).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play (`node serve.ts`, port 8080).

---

Entered on [make.fun](https://make.fun/?ref=w5935vn3&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards
