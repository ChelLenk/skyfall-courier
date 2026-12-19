// main.js — Skyfall Courier: title and sortie select, the flight loop, gate
// scoring, particles, messages, debrief, and ?shot= screenshot scenes that
// build rich deterministic states through the real flight model and renderer.
//   ?shot=flight | canyon | landing | title   (with ?seed=N)

import { MISSIONS, SCORE } from './config.js';
import { buildGates, buildScenery } from './world.js';
import { newFlight, stepFlight, landingGrade } from './flight.js';
import { drawWorld } from './render.js';
import { drawAircraft, drawCockpit, drawShadow } from './aircraft.js';
import { drawHud, drawTitle, drawDebrief, drawPause } from './hud.js';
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

const state = {
  mode: 'title', missionIndex: 0, mission: MISSIONS[0],
  flight: null, gates: [], nextGate: 0, scenery: buildScenery(seed),
  score: 0, time: 0, particles: [], message: '', messageT: 0,
  cockpit: false, paused: false, grade: null, landedRunway: false,
  endTimer: 0, seed, stallBeep: 0,
};

function startMission(index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.flight = newFlight(state.mission);
  state.gates = buildGates(state.mission);
  state.nextGate = 0;
  state.score = 0;
  state.particles = [];
  state.grade = null;
  state.landedRunway = false;
  state.paused = false;
  state.mode = 'flying';
  say(`${state.mission.name} — ${state.mission.goal}`, 3.4);
  statusEl.textContent = `${state.mission.name}: ${state.mission.brief}`;
}

function toTitle() {
  state.mode = 'title';
  state.mission = MISSIONS[state.missionIndex];
  state.flight = newFlight(state.mission);
  // Scenic backdrop flight for the title.
  Object.assign(state.flight, { x: -500, z: -2400, alt: 1900, heading: 18, speed: 118, roll: -16, pitch: 3, throttle: 0.7 });
  state.gates = buildGates(state.mission);
  state.nextGate = 0; state.score = 0; state.particles = [];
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

function finishSortie() {
  const f = state.flight;
  if (!f.crashed) {
    state.grade = landingGrade(f);
    state.score += state.landedRunway ? SCORE.landing + Math.round(SCORE.smoothLanding * state.grade.bonus) : 250;
    state.score += Math.round(f.fuel * SCORE.fuelPerPercent + f.hull * SCORE.hullPerPercent);
    if (f.time <= state.mission.par && state.nextGate >= state.gates.length) state.score += SCORE.parBonus;
    sound.win();
  }
  state.mode = 'debrief';
  statusEl.textContent = f.crashed ? 'Aircraft down.' : `Sortie complete. Score ${state.score}.`;
}

function handleEvents(events) {
  const f = state.flight;
  for (const ev of events) {
    if (ev === 'touchdown') { sound.thump(); say('TOUCHDOWN — brake with B, throttle idle to stop', 3); burst(f.x, f.alt, f.z, '#cfd8de', 18, 70); }
    else if (ev === 'rough') { sound.thump(); sound.scrape(); say('ROUGH FIELD LANDING — hull damaged', 3); burst(f.x, f.alt, f.z, '#b08954', 30, 110); }
    else if (ev === 'crash') { sound.crash(); burst(f.x, f.alt + 30, f.z, '#ff7b54', 60, 190); burst(f.x, f.alt + 30, f.z, '#39424c', 40, 120); state.endTimer = 1.5; }
    else if (ev === 'landed-runway') { state.landedRunway = true; finishSortie(); }
    else if (ev === 'landed-field') { state.landedRunway = false; finishSortie(); }
    else if (ev === 'dry') say('TANK DRY — you are a glider now', 3.4);
    else if (ev === 'scrape') { sound.scrape(); say('SCRAPING THE TREETOPS — hull damage', 2.2); }
    else if (ev === 'edge') say('EDGE OF THE VALE — turn back', 2.2);
    else if (ev === 'takeoff') say('AIRBORNE', 1.6);
  }
}

function checkGate() {
  const f = state.flight;
  if (state.nextGate >= state.gates.length) {
    if (!state._finalCalled) { state._finalCalled = true; say('ALL GATES FLOWN — land on runway 36 (gear G, flaps F)', 4); }
    return;
  }
  const g = state.gates[state.nextGate];
  const dist = Math.hypot(f.x - g.x, (f.alt - g.alt) * 0.9, f.z - g.z);
  if (dist < g.r) {
    const clean = dist < g.r * 0.48;
    g.done = true;
    state.nextGate++;
    state._finalCalled = false;
    const pts = SCORE.gate + (clean ? SCORE.cleanGate : 0);
    state.score += pts;
    sound.gate(clean);
    burst(g.x, g.alt, g.z, clean ? '#ffd166' : '#7ee0ff', clean ? 42 : 26, 160);
    say(clean ? `GATE ${g.n} — DEAD CENTRE  +${pts}` : `GATE ${g.n} FLOWN  +${pts}`, 2.4);
  }
}

const input = new Input(canvas, (action, ev) => {
  sound.ensure();
  if (shot) return;
  if (action === 'click' && state.mode === 'title') {
    const cardW = Math.min(360, W * 0.29), gap = 22;
    const x0 = W / 2 - (cardW * 3 + gap * 2) / 2, y = H * 0.30;
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * (cardW + gap);
      if (ev.clientX > x && ev.clientX < x + cardW && ev.clientY > y && ev.clientY < y + 218) startMission(i);
    }
    return;
  }
  if (action.startsWith('mission')) {
    const i = Number(action.slice(-1)) - 1;
    if (state.mode === 'title') { state.missionIndex = i; startMission(i); }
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
    case 'mute': sound.muted = !sound.muted; say(sound.muted ? 'SOUND OFF' : 'SOUND ON', 1.4); break;
    case 'camera': state.cockpit = !state.cockpit; say(state.cockpit ? 'COCKPIT CAMERA' : 'CHASE CAMERA', 1.4); break;
    case 'gear':
      if (state.mode === 'flying' && !f.onGround) { f.gear = !f.gear; say(f.gear ? 'GEAR DOWN — three greens' : 'GEAR UP', 1.8); sound.blip(f.gear ? 520 : 380, 0.14, 'triangle', 0.1); }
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
  if (state.mode !== 'flying' || state.paused) { sound.update(state.flight, false); return; }
  const f = state.flight;
  const events = stepFlight(f, input.read(), state.mission, dt, state.time * 0.9);
  handleEvents(events);
  checkGate();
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
}

// ---- screenshot scenes: deterministic, through the real renderer -----------
function buildShot(name) {
  state.time = 12.3;
  if (name === 'canyon') {
    startMission(1);
    const z = -100, x = -2900 + Math.sin(z / 1100 + 1.2) * 420;
    Object.assign(state.flight, { x, z, alt: 835, heading: 357, speed: 121, roll: 17, pitch: 2, throttle: 0.74, fuel: 81, hull: 94, agl: 300, vsi: 180 });
    state.gates[0].done = state.gates[1].done = true;
    state.nextGate = 2; state.score = 1100;
    say('GATE 3 — STAY UNDER THE RIM', 9);
  } else if (name === 'landing') {
    startMission(2);
    Object.assign(state.flight, {
      x: 26, z: -1680, alt: 805, heading: 359, speed: 86, roll: -4, pitch: -3,
      throttle: 0.36, fuel: 44, hull: 88, gear: true, flaps: true, agl: 395, vsi: -520,
    });
    state.gates.forEach(g => { g.done = true; });
    state.nextGate = state.gates.length; state.score = 2750;
    state.cockpit = true;
    say('RUNWAY 36 — GEAR DOWN, FLAPS SET, ON THE LIGHTS', 9);
  } else if (name === 'title') {
    state.missionIndex = 0;
    toTitle();
  } else { // flight (cover)
    startMission(0);
    Object.assign(state.flight, {
      x: -120, z: -2350, alt: 1290, heading: 5, speed: 126, roll: -15, pitch: 4,
      throttle: 0.79, fuel: 88, hull: 100, agl: 760, vsi: 640,
    });
    state.score = 0;
    say('GATE 1 — THREAD THE RING, THEN THE VALE IS YOURS', 9);
  }
  state.mode = name === 'title' ? 'title' : 'flying';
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
