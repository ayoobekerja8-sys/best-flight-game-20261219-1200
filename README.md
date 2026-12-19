# Cincin Langit Senja

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ayoobekerja8-sys/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ayoobekerja8-sys/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A sunset flight game over a tropical archipelago. Pilot a small propeller
plane at golden hour, thread eight glowing rings in order around the
islands, then bring her home to the island runway before dark.

## How to play

1. Press **Enter** (or click *Start flight*) on the title screen.
2. Fly through the rings in order — the next ring glows gold, cleared rings
   turn dim green. An arrow and the compass point you to the active ring.
3. After ring 8, line up with the runway on the last island and land
   gently: low sink rate, moderate speed, heading along the strip.
4. Score = rings × 100 + time bonus + smooth-landing bonus. You have
   240 seconds. Crashing into terrain or water, or running out of time,
   ends the flight.

Watch your airspeed: fly too slowly and the nose drops in a stall. The
cockpit strip at the bottom of the screen is always lit — artificial
horizon, altimeter, airspeed and compass.

The sunset breeze blows from the north-west and gusts as you fly — the
wind gauge (top left) shows where it is pushing you, so correct your
heading on final approach. Over the volcano's glowing crater, rising
air gives you a free climb: ride the thermal to gain height without
throttle. A mini-map (bottom right) tracks your plane, the rings and
the runway across the archipelago.

## Controls

| Input | Action |
|---|---|
| ↑ / ↓ (Arrow keys) | Pitch down / up (nose follows the stick) |
| ← / → (Arrow keys) | Roll left / right (bank to turn) |
| W / S | Throttle up / down |
| Shift | Small boost while held |
| Space | Air brake |
| Mouse | Steer: pointer offset from screen centre pitches and rolls |
| Enter / click | Start flight, confirm |
| R | Restart |
| P | Pause |
| M | Mute |

## Run locally

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in a desktop browser. The game is fully
offline: Three.js is vendored under `game/vendor/`, every texture is
procedural, and no network request is made.

Screenshot staging (deterministic, seed 7):

```
http://localhost:8080/?shot=cover&seed=7
http://localhost:8080/?shot=ring&seed=7
http://localhost:8080/?shot=landing&seed=7
http://localhost:8080/?shot=win&seed=7
```

Hand the entry in with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Project structure

```
main.ts            make.fun hand-in (copies game/ + screenshots/, writes dossier.json)
serve.ts           tiny static server for local play
shots.json         screenshot staging list
vendor/            make.fun dossier library (unmodified)
game/
  index.html       shell, HUD, title / win / lose panels
  vendor/          three.min.js (Three.js r149, MIT)
  src/
    config.js      tuning + sunset palette
    random.js      deterministic RNG (mulberry32)
    terrain.js     procedural archipelago heightfield + runway island, village, lighthouse
    sky.js         sunset sky, sun, stars, layered clouds, birds
    plane.js       low-poly propeller plane with struts, stripes and prop blur
    mission.js     rings, guidance arrow, sailboats, landing detection
    flight.js      flight model (throttle, pitch, roll, stall, wind, volcano thermal, collisions)
    hud.js         HUD, wind gauge, mini-map + lit cockpit instrument strip
    input.js       keyboard + mouse
    audio.js       procedural WebAudio (engine, chimes, ambience)
    shots.js       deterministic screenshot staging
    main.js        boot, fixed-step loop, state machine, chase camera
screenshots/       1-cover.jpg … 4-win.jpg
```

## License

MIT — see [LICENSE](LICENSE). Three.js is MIT-licensed by its authors.
