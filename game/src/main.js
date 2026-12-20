// main.js — Skyfall Courier: title and sortie select across five missions and
// three difficulties, the flight loop, combo gate scoring, style points for
// low/knife-edge/barrel-roll flying, traffic near-misses, storm thunder,
// tutorial hints, campaign medals kept in localStorage, particles, messages,
// debrief with score breakdown, and ?shot= screenshot scenes that build rich
// deterministic states through the real flight model and renderer.
//   ?shot=flight | canyon | landing | title   (with ?seed=N)

import { MISSIONS, SCORE, DIFFICULTY, TUTORIAL, medalFor } from './config.js';
import { buildGates, buildScenery } from './world.js';
import { newFlight, stepFlight, landingGrade } from './flight.js';
import { drawWorld, trafficPos } from './render.js';
import { drawAircraft, drawCockpit, drawShadow } from './aircraft.js';
import { drawHud, drawTitle, drawDebrief, drawPause, drawHelp, titleLayout } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { clamp } from './rng.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new Sound();

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

// Campaign persistence: best score per sortie (medals derive from it).
function loadCampaign() {
  try { return JSON.parse(localStorage.getItem('skyfall-campaign') || '{}'); } catch { return {}; }
}
function saveCampaign() {
  try { localStorage.setItem('skyfall-campaign', JSON.stringify(state.campaign)); } catch { /* private mode */ }
}

const state = {
  mode: 'title', missionIndex: 0, mission: MISSIONS[0], difficulty: 1,
  flight: null, gates: [], nextGate: 0, scenery: buildScenery(seed),
  score: 0, combo: 0, breakdown: { gates: 0, style: 0, landing: 0, reserves: 0, par: 0 },
  time: 0, particles: [], message: '', messageT: 0, tutorial: '',
  cockpit: false, paused: false, help: false, grade: null, landedRunway: false,
  endTimer: 0, seed, stallBeep: 0, campaign: loadCampaign(),
  styleTick: 0, knifeT: 0, knifeCd: 0, rollSide: 0, rollT: 0, nearCd: 0, thunderT: 4,
};

function effectiveMission(index) {
  const base = MISSIONS[index], d = DIFFICULTY[state.difficulty];
  return { ...base, wind: base.wind * d.wind, gust: base.gust * d.gust, fuelBurn: d.fuel, scoreMul: d.score };
}

function startMission(index) {
  state.missionIndex = index;
  state.mission = effectiveMission(index);
  state.flight = newFlight(state.mission);
  state.gates = buildGates(state.mission);
  state.nextGate = 0;
  state.score = 0;
  state.combo = 0;
  state.breakdown = { gates: 0, style: 0, landing: 0, reserves: 0, par: 0 };
  state.particles = [];
  state.grade = null;
  state.landedRunway = false;
  state.paused = false;
  state.help = false;
  state._finalCalled = false;
  state.styleTick = 0; state.knifeT = 0; state.knifeCd = 0; state.rollSide = 0; state.nearCd = 0;
  state.mode = 'flying';
  say(`${state.mission.name} — ${state.mission.goal}`, 3.4);
  sound.radio();
  statusEl.textContent = `${state.mission.name}: ${state.mission.brief}`;
}

function toTitle() {
  state.mode = 'title';
  state.mission = effectiveMission(state.missionIndex);
  state.flight = newFlight(state.mission);
  // Scenic backdrop flight for the title.
  Object.assign(state.flight, { x: -500, z: -2400, alt: 1900, heading: 18, speed: 118, roll: -16, pitch: 3, throttle: 0.7, agl: 1200 });
  state.gates = buildGates(state.mission);
  state.nextGate = 0; state.score = 0; state.combo = 0; state.particles = []; state.tutorial = '';
}

function say(msg, secs = 2.6) { state.message = msg; state.messageT = secs; }

function burst(x, alt, z, color, n = 26, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * 2;
    state.particles.push({
      x, alt, z, vx: Math.cos(a) * speed * Math.random(), vz: Math.sin(a) * speed * Math.random(),
      vy: b * speed * 0.7, age: 0, life: 0.9 + Math.random() * 0.7, size: 13, color,
    });
  }
}

function addScore(pts, bucket) {
  const scaled = Math.round(pts * (state.mission.scoreMul || 1));
  state.score += scaled;
  if (bucket) state.breakdown[bucket] += scaled;
  return scaled;
}

function finishSortie() {
  const f = state.flight;
  if (!f.crashed) {
    state.grade = landingGrade(f);
    const landingPts = state.landedRunway ? SCORE.landing + Math.round(SCORE.smoothLanding * state.grade.bonus) : 250;
    addScore(landingPts, 'landing');
    addScore(Math.round(f.fuel * SCORE.fuelPerPercent + f.hull * SCORE.hullPerPercent), 'reserves');
    if (f.time <= state.mission.par && state.nextGate >= state.gates.length) addScore(SCORE.parBonus, 'par');
    const base = MISSIONS[state.missionIndex];
    const medal = medalFor(base, state.score);
    const prev = state.campaign[base.id]?.score || 0;
    if (state.score > prev) { state.campaign[base.id] = { score: state.score }; saveCampaign(); }
    if (medal >= 0) sound.medal(medal === 2); else sound.win();
  }
  state.mode = 'debrief';
  state.tutorial = '';
  statusEl.textContent = f.crashed ? 'Aircraft down.' : `Sortie complete. Score ${state.score}.`;
}

function handleEvents(events) {
  const f = state.flight;
  for (const ev of events) {
    if (ev === 'touchdown') { sound.thump(); say('TOUCHDOWN — brake with B, throttle idle to stop', 3); burst(f.x, f.alt, f.z, '#cfd8de', 18, 70); }
    else if (ev === 'rough') { sound.thump(); sound.scrape(); say('ROUGH FIELD LANDING — hull damaged', 3); burst(f.x, f.alt, f.z, '#b08954', 30, 110); }
    else if (ev === 'ditch') { sound.splash(); say('DITCHED — the lake caught you', 3.4); burst(f.x, f.alt + 20, f.z, '#7ee0ff', 44, 130); }
    else if (ev === 'crash') { sound.crash(); burst(f.x, f.alt + 30, f.z, '#ff7b54', 60, 190); burst(f.x, f.alt + 30, f.z, '#39424c', 40, 120); state.endTimer = 1.5; }
    else if (ev === 'landed-runway') { state.landedRunway = true; finishSortie(); }
    else if (ev === 'landed-field') { state.landedRunway = false; finishSortie(); }
    else if (ev === 'dry') say('TANK DRY — you are a glider now', 3.4);
    else if (ev === 'scrape') { sound.scrape(); say('SCRAPING THE TREETOPS — hull damage', 2.2); }
    else if (ev === 'edge') say('EDGE OF THE VALE — turn back', 2.2);
    else if (ev === 'takeoff') say('AIRBORNE', 1.6);
    else if (ev === 'overspeed') say('OVERSPEED — the airframe is complaining', 2.4);
    else if (ev === 'hot') say('ENGINE HOT — boost cut until she cools', 2.6);
  }
}

function checkGate() {
  const f = state.flight;
  if (state.nextGate >= state.gates.length) {
    if (!state._finalCalled) { state._finalCalled = true; say('ALL GATES FLOWN — land on runway 36 (gear G, flaps F, PAPI two-white two-red)', 4.2); sound.radio(); }
    return;
  }
  const g = state.gates[state.nextGate];
  const dist = Math.hypot(f.x - g.x, (f.alt - g.alt) * 0.9, f.z - g.z);
  if (dist < g.r) {
    const clean = dist < g.r * 0.48;
    g.done = true;
    state.nextGate++;
    state._finalCalled = false;
    state.combo = clean ? state.combo + 1 : 0;
    const comboMul = 1 + Math.max(0, state.combo - 1) * SCORE.comboStep;
    const pts = addScore((SCORE.gate + (clean ? SCORE.cleanGate : 0)) * comboMul, 'gates');
    sound.gate(clean, state.combo);
    burst(g.x, g.alt, g.z, clean ? '#ffd166' : '#7ee0ff', clean ? 46 : 26, 165);
    say(clean
      ? `GATE ${g.n} — DEAD CENTRE${state.combo >= 2 ? ` · COMBO ×${comboMul.toFixed(2)}` : ''}  +${pts}`
      : `GATE ${g.n} FLOWN  +${pts}`, 2.4);
  }
}

// Style flying: low-and-fast ticks, knife-edge holds, barrel rolls and
// traffic near-misses all pay — the vale rewards showing off carefully.
function checkStyle(dt) {
  const f = state.flight;
  if (f.onGround || f.crashed) return;
  state.knifeCd = Math.max(0, state.knifeCd - dt);
  state.nearCd = Math.max(0, state.nearCd - dt);
  if ((f.agl ?? 999) < 200 && f.speed > 132) {
    state.styleTick += dt;
    if (state.styleTick >= 1) {
      state.styleTick = 0;
      addScore(SCORE.styleTick, 'style');
    }
  } else state.styleTick = 0;
  if (Math.abs(f.roll) > 55 && f.speed > 90) {
    state.knifeT += dt;
    if (state.knifeT > 2 && state.knifeCd <= 0) {
      state.knifeT = 0; state.knifeCd = 9;
      const pts = addScore(SCORE.knifeEdge, 'style');
      sound.style(); say(`KNIFE-EDGE  +${pts}`, 2);
    }
  } else state.knifeT = 0;
  const side = f.roll > 52 ? 1 : f.roll < -52 ? -1 : 0;
  if (side !== 0) {
    if (state.rollSide !== 0 && side !== state.rollSide && state.rollT > 0) {
      const pts = addScore(SCORE.barrelRoll, 'style');
      sound.style(); say(`BARREL ROLL  +${pts}`, 2.2);
      state.rollSide = 0; state.rollT = 0;
    } else if (state.rollSide === 0) { state.rollSide = side; state.rollT = 4; }
  }
  state.rollT = Math.max(0, state.rollT - dt);
  if (state.rollT <= 0) state.rollSide = 0;
  // Traffic near-miss.
  if (state.nearCd <= 0) {
    const tp = trafficPos(state.time);
    const d = Math.hypot(f.x - tp.x, f.alt - tp.alt, f.z - tp.z);
    if (d < 340 && d > 60) {
      state.nearCd = 14;
      const pts = addScore(SCORE.nearMiss, 'style');
      sound.radio(); say(`TRAFFIC NEAR-MISS  +${pts}`, 2.2);
    }
  }
}

function updateTutorial() {
  const f = state.flight;
  if (state.mode !== 'flying' || shot) { state.tutorial = ''; return; }
  if (f.time < 7) state.tutorial = TUTORIAL[0];
  else if (f.time < 14) state.tutorial = TUTORIAL[1];
  else if (state.nextGate < state.gates.length && f.time < 34) state.tutorial = TUTORIAL[2];
  else if (f.stalled) state.tutorial = TUTORIAL[3];
  else if (state.nextGate >= state.gates.length) state.tutorial = TUTORIAL[4];
  else state.tutorial = '';
}

const input = new Input(canvas, (action, ev) => {
  sound.ensure();
  if (shot) return;
  if (action === 'click' && state.mode === 'title') {
    const { cardW, cardH, gap, x0, y } = titleLayout(W, H);
    for (let i = 0; i < MISSIONS.length; i++) {
      const x = x0 + i * (cardW + gap);
      if (ev.clientX > x && ev.clientX < x + cardW && ev.clientY > y && ev.clientY < y + cardH) startMission(i);
    }
    return;
  }
  if (action.startsWith('mission')) {
    const i = Number(action.slice(-1)) - 1;
    if (state.mode === 'title' && MISSIONS[i]) { state.missionIndex = i; startMission(i); }
    return;
  }
  const f = state.flight;
  switch (action) {
    case 'confirm':
      if (state.mode === 'title') startMission(state.missionIndex);
      else if (state.mode === 'debrief') startMission((state.missionIndex + 1) % MISSIONS.length);
      break;
    case 'title': toTitle(); break;
    case 'restart': if (state.mode !== 'title') startMission(state.missionIndex); break;
    case 'pause': if (state.mode === 'flying') state.paused = !state.paused; break;
    case 'help': state.help = !state.help; break;
    case 'difficulty':
      if (state.mode === 'title') {
        state.difficulty = (state.difficulty + 1) % DIFFICULTY.length;
        state.mission = effectiveMission(state.missionIndex);
        sound.blip(700 + state.difficulty * 160, 0.14, 'triangle', 0.12);
      }
      break;
    case 'mute': sound.muted = !sound.muted; say(sound.muted ? 'SOUND OFF' : 'SOUND ON', 1.4); break;
    case 'camera': state.cockpit = !state.cockpit; say(state.cockpit ? 'COCKPIT CAMERA' : 'CHASE CAMERA', 1.4); break;
    case 'gear':
      if (state.mode === 'flying' && !f.onGround) { f.gear = !f.gear; say(f.gear ? 'GEAR DOWN — three greens' : 'GEAR UP', 1.8); sound.gear(f.gear); }
      break;
    case 'flaps':
      if (state.mode === 'flying') { f.flaps = !f.flaps; say(f.flaps ? 'FLAPS SET — slower stall, more drag' : 'FLAPS UP', 1.8); sound.blip(f.flaps ? 460 : 340, 0.14, 'triangle', 0.1); }
      break;
  }
});

function update(dt) {
  state.time += dt;
  state.messageT = Math.max(0, state.messageT - dt);
  for (const p of state.particles) {
    p.age += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.alt += p.vy * dt; p.vy -= 60 * dt;
  }
  state.particles = state.particles.filter(p => p.age < p.life);
  if (state.mode !== 'flying' || state.paused || state.help) { sound.update(state.flight, false); return; }
  const f = state.flight;
  const events = stepFlight(f, input.read(), state.mission, dt, state.time * 0.9);
  handleEvents(events);
  checkGate();
  checkStyle(dt);
  updateTutorial();
  // Storm thunder rolls in behind the lightning.
  if (state.mission.rain) {
    state.thunderT -= dt;
    if (state.thunderT <= 0) { sound.thunder(); state.thunderT = 6 + Math.random() * 5; }
  }
  // Exhaust / wingtip vapour at speed and in hard turns.
  if (!f.onGround && (f.boost || Math.abs(f.roll) > 42) && Math.random() < 0.75) {
    state.particles.push({
      x: f.x, alt: f.alt - 8, z: f.z, vx: 0, vz: 0, vy: -14,
      age: 0, life: 0.8, size: f.boost ? 17 : 11, color: f.boost ? '#ffb703' : '#ffffff',
    });
  }
  if (f.stalled) {
    state.stallBeep -= dt;
    if (state.stallBeep <= 0) { sound.stall(); state.stallBeep = 0.55; }
  }
  if (f.crashed && state.endTimer > 0) {
    state.endTimer -= dt;
    if (state.endTimer <= 0) finishSortie();
  }
  sound.update(f, true);
}

function render() {
  const { project } = drawWorld(ctx, W, H, state);
  if (!state.cockpit) {
    drawShadow(ctx, project, state.flight);
    drawAircraft(ctx, W, H, state.flight, state.time, state.mission);
  } else {
    drawCockpit(ctx, W, H, state.flight, state.mission, state.time);
  }
  if (state.mode === 'title') drawTitle(ctx, W, H, state);
  else {
    drawHud(ctx, W, H, state);
    if (state.mode === 'debrief') drawDebrief(ctx, W, H, state);
    if (state.paused) drawPause(ctx, W, H);
  }
  if (state.help) drawHelp(ctx, W, H);
}

// ---- screenshot scenes: deterministic, through the real renderer -----------
function buildShot(name) {
  state.time = 12.3;
  if (name === 'canyon') {
    startMission(1);
    const z = -100, x = -2900 + Math.sin(z / 1100 + 1.2) * 420;
    Object.assign(state.flight, { x, z, alt: 835, heading: 357, speed: 121, roll: 17, pitch: 2, throttle: 0.74, fuel: 81, hull: 94, agl: 300, vsi: 180, temp: 71, gForce: 1.1 });
    state.gates[0].done = state.gates[1].done = true;
    state.nextGate = 2; state.score = 1425; state.combo = 2;
    state.breakdown.gates = 1425;
    say('GATE 3 — STAY UNDER THE RIM · COMBO ×1.25', 9);
  } else if (name === 'landing') {
    startMission(2);
    state.time = 14.61; // lightning flash frame
    Object.assign(state.flight, {
      x: 26, z: -1680, alt: 805, heading: 359, speed: 86, roll: -4, pitch: -3,
      throttle: 0.36, fuel: 44, hull: 88, gear: true, flaps: true, agl: 395, vsi: -520, temp: 58, gForce: 1,
    });
    state.gates.forEach(g => { g.done = true; });
    state.nextGate = state.gates.length; state.score = 2750; state.combo = 3;
    state.breakdown.gates = 2750;
    state.cockpit = true;
    say('RUNWAY 36 — GEAR DOWN, PAPI 2-WHITE 2-RED', 9);
  } else if (name === 'title') {
    state.missionIndex = 0;
    state.campaign = { rings: { score: 4650 }, canyon: { score: 2380 } };
    toTitle();
  } else { // flight (cover)
    startMission(0);
    Object.assign(state.flight, {
      x: -120, z: -2350, alt: 1290, heading: 5, speed: 126, roll: -15, pitch: 4,
      throttle: 0.79, fuel: 88, hull: 100, agl: 760, vsi: 640, temp: 74, gForce: 1.1,
    });
    state.gates[0].done = true; state.nextGate = 1;
    state.score = 1650; state.combo = 3; state.breakdown.gates = 1500; state.breakdown.style = 150;
    say('GATE 2 — DEAD CENTRE BUILDS THE COMBO', 9);
  }
  state.mode = name === 'title' ? 'title' : 'flying';
  state.tutorial = '';
}

if (shot) buildShot(shot); else toTitle();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
