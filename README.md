# LUMEN DRIFT — an original arcade arena shooter

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun rank](https://make.fun/badge/best-arcade-game-20261201-2000/agungherman/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun reward](https://make.fun/badge/best-arcade-game-20261201-2000/agungherman/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the make.fun bounty
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
("Make the best arcade game", $100, top 50 share the prize).

**LUMEN DRIFT** — pilot the Lumen, a little ship of light, through a neon
garden arena. Blast thorn motes, harvest glowspores, chain close kills for
combo pay, and survive wave after wave. Three lives. No mercy. Instant
restarts.

## How to play

- **WASD / arrow keys** — drift
- **Mouse** — aim · **Click / Space** — fire
- **Touch** — drag to drift; your Lumen auto-fires at the nearest thorn
- **P** — pause · **R** — instant restart after game over · **M** — mute

Enemies, each with its own shape and habit:

- **Chaser** — drifts at you, slow but relentless
- **Spitter** — keeps its distance and fires thorn shots
- **Splitter** — splits into two fast shards when blasted
- **Shard** — small, fast, everywhere at once

Scoring pays for risk: kills inside the danger ring earn a risk bonus, and
every kill or spore pickup inside the combo window raises the multiplier
(up to ×8). Clearing a wave pays 100 × the wave number. Power-ups drop
from blasted motes: Spread Shot, Rapid Fire, Thorn Shield, and a rare
Extra Life.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080/
```

Open `http://localhost:8080/` in a desktop browser. No build step, no
network: every file the game loads sits under `game/`, and all sound is
synthesized with the Web Audio API.

## Layout

| File | Job |
| --- | --- |
| `main.ts` | Entrypoint: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `serve.ts` | Local static server for playtesting |
| `game/index.html` | The page: canvas, HUD, start + game-over overlays |
| `game/src/style.css` | Neon-garden look for the page and HUD |
| `game/src/config.js` | Every tuning number in one place |
| `game/src/random.js` | Seeded RNG (mulberry32) for waves and drops |
| `game/src/audio.js` | Procedural WebAudio sounds — no audio files |
| `game/src/input.js` | Keyboard, mouse and touch input |
| `game/src/world.js` | The simulation: player, motes, waves, scoring, combo |
| `game/src/render.js` | Everything drawn on the canvas |
| `game/src/shots.js` | Staged screenshot scenes (`?shot=play&seed=1` …) |
| `game/src/main.js` | Wiring: frame loop, HUD updates, overlays |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |
| `shots.json` | How each screenshot in `screenshots/` was staged |
| `screenshots/` | 4 real renders of the game in a browser |

## License

MIT — see [LICENSE](LICENSE).
