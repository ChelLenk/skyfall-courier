# skyfall-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ChelLenk/skyfall-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ChelLenk/skyfall-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Skyfall Courier** — a five-sortie flight game. Fly the Kestrel K-9 courier plane over one hand-built vale
(patchwork fields, river and bridge, canyon, lake with sailboats, town,
windmill, rim mountains and runway 36) on **five sorties** with different
goals, light and weather: **Ring Runner** at dawn threads 8 courier rings over
the vale; **Canyon Mail** at dusk drops through 6 low gates under the canyon
rim; **Storm Landing** at night flies 4 lit rings in rain, gusts and
lightning, then lands on the lit runway by PAPI lights; **Lake Skim** at
golden hour skims 7 buoy gates over the lake and up the river; **Alpine Post**
at midday climbs 6 high rings over the rim riding visible thermals, then
glides home. Every sortie ends with a real landing: gear, flaps, sink rate and
touchdown speed are graded (GREASED IT to HEAVY), an off-field arrival costs
hull, and the lake catches you with a ditching. A striped balloon, circling
traffic and bird flocks share the sky.

The flight model rewards throttle and turn discipline: banked turns tighten
as you slow and raise the stall speed, controls go mushy near the stall, the
nose drops in a stall until speed returns, rudder crabs the crosswind,
elevator trim holds a cruise, ground effect floats the flare, steep banks
pull G and grey out the edges, overspeed shakes the airframe, boost gulps
fuel and cooks the engine until it cuts, flaps lower the stall but add drag,
gear adds drag, wind bends your ground track, gusts rock the wings, and
thermals lift you over the rim. Fuel is a decision, not a timer — run dry and
you glide. Hull damage comes from treetop scrapes, rough fields, heavy
arrivals and heat; a hurt engine trails smoke, and bend the hull to zero and
the sortie ends in the dirt.

Scoring is a chase, not a tally: dead-centre gates build a **combo
multiplier**, low-and-fast flying, knife-edge holds, barrel rolls and traffic
near-misses earn **style points**, and smooth landings, fuel and hull brought
home and beating par all pay. Each sortie has **bronze / silver / gold
medals**, best scores persist as a campaign, and three **difficulties**
(Cadet / Pilot / Ace, press V) scale wind, gusts and fuel burn against a
score multiplier. The debrief breaks the score down line by line.

Instruments are flown, not decorative: a compass tape with heading readout,
speed and altitude tapes, an artificial horizon with VSI, throttle / fuel /
hull / engine-temp bars with GEAR/FLAP/BOOST/BRAKE flags, G-meter, trim and
AGL readouts, a mission panel with gate pips, combo and medal chase, a
minimap showing river, lake, canyon, runway and course, a target arrow with
range and gate altitude, PAPI glidepath lights, an animated windsock, thermal
lift readout, tutorial hints on your first flight, a pilot-notes help overlay
(H), and stall / terrain / fuel / overspeed / engine-hot warnings. Chase and
cockpit cameras (the cockpit has six lit gauges and a moving yoke, the chase
view a night landing-light beam), synthesised engine / wind / rain / thunder /
radio / chime audio, and all art drawn in code — no network, no assets, fully
offline from static files.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Controls: **1–5** pick a sortie (or click) · **V** difficulty · **W/S**
throttle · **↑↓** pitch · **←→ / A D** bank and turn · **Q/E** rudder ·
**./,** trim · mouse drag steers, wheel trims throttle · **Shift/Space**
boost · **F** flaps · **G** gear · **B** brake · **C** camera · **H** help ·
**P** pause · **M** mute · **R** restart. Add `?seed=N` to replay a sky;
`?shot=flight|canyon|landing|title` renders the screenshot scenes.

Source layout: `game/src/config.js` (missions, difficulty, medals, scoring),
`world.js` (terrain, river, canyon, lake, runway, gates, thermals, scenery),
`flight.js` (flight model, stall, G, engine temp, fuel, landing grades),
`render.js` (chase-camera terrain mesh, patchwork fields, runway + PAPI,
rings, bridge, balloon, traffic, birds, thermals, lightning, rain),
`aircraft.js` (the Kestrel K-9, landing light, damage smoke, cockpit),
`hud.js` (instruments, minimap, title, help and debrief screens),
`input.js`, `audio.js`, `rng.js`,
`main.js` (sortie flow, combo/style scoring, campaign, screenshot scenes).

---

<sub>Entered on [make.fun](https://make.fun/?ref=vy39te9w&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
