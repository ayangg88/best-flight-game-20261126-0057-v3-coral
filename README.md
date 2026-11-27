![make.fun badge](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![reward badge](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v3-coral/reward.svg)

# Coral Lagoon Air Taxi

A bright tropical floatplane game for the make.fun **best flight game** bounty.
Fly a twin-float air taxi over a turquoise lagoon — coral reef showing through
the clear shallows, white-sand islets with palms, a green volcanic island on
the horizon — and run three very different missions from the water.

> Play it free, no install: open `game/index.html` in desktop Chrome
> (or `node serve.ts` and visit http://localhost:8080).
> Referral code: **ye9vf8mj**

## The game

You are the pilot of a coral-and-white floatplane based at Coral Cay. There is
no runway — every takeoff and landing happens on the water, on the floats.

**Flight model** — throttle, pitch and bank, rudder, brake, stall sink.
Below 17 m/s the wing stalls and you sink; above 24 m/s with the nose up the
floats leave the water. Landings must be gentle and wings-level, or a float
catches the lagoon and you splash out. Wind blows across the lagoon, fuel
burns with the throttle, and the Coral Cay dock refuels you.

**Missions** (pick one on the title screen, switch any time with the buttons):

1. **🏝️ Island Hopper** — land on the water beside the floating dock at each
   of 4 islets to pick up and drop off passengers. Gentle flying earns a
   smooth-flying comfort bonus on every delivery.
2. **📸 Reef Survey** — fly a photo ring over each of 6 coral reef patches.
   The camera only sees the reef below 60 m, so stay low.
3. **⏱️ Lagoon Sprint** — a timed ring run: 8 gold rings in order, low over
   the water. Your best time is saved on this machine.

## Controls

| Key | What it does |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch up / down |
| ← / → | Bank left / right |
| A / D | Rudder |
| Space | Brake (on the water) |
| V | Chase view / cockpit view (glowing dials) |
| P | Pause |
| M | Mute |
| R | Restart |

## Screenshots

1. `1-takeoff.jpg` — water takeoff with spray, reef below, dock ring ahead
2. `2-reef.jpg` — low over the reef toward a palm islet
3. `3-dock.jpg` — dock approach: floats, palms, huts
4. `4-cockpit.jpg` — cockpit view: lit dials, turquoise water, ring ahead

## How it is built

Static files under `game/`, no build step, no network requests. Three.js r160
is vendored as `game/vendor/three.module.min.js`. The game's own source is
split into one-job ES modules under `game/src/`:

- `config.js` — world constants, islets, reefs, missions, palette
- `flight.js` — pure flight model (headless-testable in Node, see `test-flight.mjs`)
- `missions.js` — hopper / survey / sprint rules and scoring
- `world.js` — the lagoon: water, reef floor, islets, palms, volcano, clouds, rings
- `plane.js` — the floatplane, built from primitives
- `particles.js` — spray, splash and celebration puffs
- `audio.js` — procedural WebAudio: engine drone, wind, chimes, splash, jingle
- `instruments.js` — lit cockpit dials (airspeed, altitude, attitude, fuel, compass)
- `hud.js` — glass HUD and overlays
- `shots.js` — deterministic screenshot poses (`?shot=1..4`)
- `main.js` — boot, game loop, input, cameras, mission switching

Sound is fully procedural WebAudio — there are no audio files. Screenshots are
real renders of the game's own code, taken headless in Chromium.
