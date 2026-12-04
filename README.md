# Astra Surveyor

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Masque999/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Masque999/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). Fly the survey ship **SS Kestrel** through the Vela Reach star system, chart all six original worlds, manage fuel against an eight-minute mission clock, and log every discovery.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server — `node serve.ts` serves it at http://localhost:8080). No network, no build step.

- **WASD / Arrow keys** — thrust and steer (Newtonian drift: the ship keeps gliding when you let go)
- **Click** — set an autopilot nav target: a planet, Lantern Gate, or a waypoint in empty space
- **Hold E** — survey a planet in range (2.5 s; costs fuel, yields data and ore)
- **F** — dock at Lantern Gate: refuel, repair, and sell ore for credits
- **Mouse wheel** — zoom the star map
- **M** — mute

## The game

Six worlds, each with one site worth reaching: the lava world **Cindral** (Obsidian Flows), the ocean world **Pelagia** (the Abyssal Choir), the gas giant **Thistledown** (scoop free hydrogen at the Storm Eye), the iron world **Ferrum** (the derelict Rust Reliquary), the ice world **Nyx Veil** (the Frozen Archive), and ringed **Aurora Deep** (the Ring Shepherds). Solar flares roll in on a schedule, asteroids drift in the belt between Pelagia and Thistledown, and the mission clock never stops — a route is a decision. Survey all six worlds to complete the atlas.

Everything is original: the art is drawn in code on a canvas, the sounds are synthesized with the Web Audio API, and the names are invented. No assets are fetched from anywhere.

## Layout

- `game/` — the playable game (static files, `index.html` + `src/*.js`)
- `screenshots/` — real renders of the game taken in a browser
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny static server for local playtesting

## License

MIT — see [LICENSE](LICENSE).
