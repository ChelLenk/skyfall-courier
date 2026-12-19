# skyfall-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ChelLenk/skyfall-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ChelLenk/skyfall-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Skyfall Courier** — fly the Kestrel K-9 courier plane over one hand-built vale (river,
canyon, lake, town, rim mountains and runway 36) on three sorties with
different goals, light and weather: **Ring Runner** at dawn threads 8 courier
rings over the vale; **Canyon Mail** at dusk drops through 6 low gates under
the canyon rim; **Storm Landing** at night flies 4 lit rings in rain and
gusts, then lands on the lit runway. Every sortie ends with a real landing:
gear, flaps, sink rate and touchdown speed are graded (GREASED IT to HEAVY),
and an off-field arrival costs hull.

The flight model rewards throttle and turn discipline: banked turns tighten
as you slow, controls go mushy near the stall, the nose drops in a stall
until speed returns, boost gulps fuel, flaps lower the stall but add drag,
gear adds drag, wind bends your ground track and gusts shove the airframe.
Fuel is a decision, not a timer — run dry and you glide. Hull damage comes
from treetop scrapes, rough fields and heavy arrivals; bend it to zero and
the sortie ends in the dirt. Scoring pays for dead-centre gates, smooth
landings, fuel and hull brought home, and beating par.

Instruments are flown, not decorative: a compass tape with heading readout,
speed and altitude tapes, an artificial horizon with VSI, throttle/fuel/hull
bars with GEAR/FLAP/BOOST/BRAKE flags, a mission panel with gate pips, a
minimap showing river, canyon, runway and course, a target arrow with range
and gate altitude, and stall/terrain/fuel warnings. Chase and cockpit
cameras (the cockpit has six lit gauges and a moving yoke), synthesised
engine/wind/chime audio, and all art drawn in code — no network, no assets,
fully offline from static files.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Controls: **1–3** pick a sortie (or click) · **W/S** throttle · **↑↓** pitch ·
**←→ / A D** bank and turn · mouse drag steers, wheel trims throttle ·
**Shift/Space** boost · **F** flaps · **G** gear · **B** brake · **C** camera ·
**P** pause · **M** mute · **R** restart. Add `?seed=N` to replay a sky;
`?shot=flight|canyon|landing|title` renders the screenshot scenes.

Source layout: `game/src/config.js` (missions, aircraft, scoring),
`world.js` (terrain, river, canyon, runway, gates, scenery),
`flight.js` (flight model, stall, fuel, landing grades),
`render.js` (chase-camera terrain mesh, runway, rings, clouds, rain),
`aircraft.js` (the Kestrel K-9 and cockpit), `hud.js` (instruments,
minimap, title and debrief screens), `input.js`, `audio.js`, `rng.js`,
`main.js` (sortie flow, gate scoring, screenshot scenes).

---

<sub>Entered on [make.fun](https://make.fun/?ref=vy39te9w&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
