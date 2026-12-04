# STARWAKE — Chart the Drifting Void

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanxiang-huang/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/guanxiang-huang/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

You are the survey pilot of the scout ship *Kestrel*, mapping the uncharted Veyl Reach. Eight sites, one six-minute survey window, and fuel that makes every route a decision. Thrust between planets, scan what you find, mind the solar flares, and bring the chart home.

Pilot a survey ship through the Veyl Reach and chart all 8 sites before the survey window closes. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## The game

- **Fly with drift** — thrust, steer, brake and boost; the ship keeps its momentum, so every burn is a commitment.
- **Eight sites worth reaching** — a supply ring, a lava world, an ocean world, a gas giant, a silent derelict, an ice moon, a shattered ore belt and a garden world, each with its own survey story.
- **Fuel is the puzzle** — thrust burns it, Haven Ring refills it, and Gorm's clouds let you scoop helium-3 on the fly.
- **Scan to chart** — hold position inside scan range and the survey completes; each chart pays survey points, cargo and a line in the ship's log.
- **Hazards** — tumbling asteroids, a burning star, and solar flares that punish anyone caught too close to Veyl.
- **A living log and chart** — the discovery log, cargo manifest, minimap and survey clock are always on screen.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D or ← / → | Steer |
| S / ↓ | Brake |
| Shift | Boost (burns fuel fast) |
| E | Scan the nearest site in range |
| Click | Set a waypoint — the ship flies itself there; click a site to scan it |
| M | Mute / unmute |
| R | Fly again after the mission ends |

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`, its art is canvas vector drawing and its sounds are synthesized live with WebAudio.

## Files

- `game/` — the playable game (`index.html` + `src/`: config, world, render, audio, input, shots, main)
- `screenshots/` — four real renders of the game's own code (title, flight, scan, survey complete)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `test/chrome.test.mjs` — headless-Chrome play test and screenshot driver

---

<sub>Entered on [make.fun](https://make.fun/?ref=macxqxbm&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
