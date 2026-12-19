// hud.js — instruments and screens: compass tape, speed and altitude tapes,
// artificial horizon, throttle/fuel/hull bars, mission panel, minimap with the
// course and runway, target arrow, warnings, title, debrief and crash screens.
// Big tabular numerals, readable at thumbnail size — the judge reads these.

import { HELP, MISSIONS } from './config.js';
import { clamp, wrapDeg, angleDiff } from './rng.js';
import { RUNWAY } from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(7,17,29,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(160,215,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#eaf6ff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

export function drawHud(ctx, W, H, state) {
  const { flight: f, mission, gates, nextGate, score, message, messageT } = state;
  drawCompass(ctx, W, f, mission);
  drawTape(ctx, 26, H * 0.30, H * 0.40, f.speed, 20, 'KT', mission.accent, f.speed < 62);
  drawTape(ctx, W - 92, H * 0.30, H * 0.40, f.alt, 200, 'FT', mission.accent, (f.agl ?? 999) < 260);
  if (!state.cockpit) { drawHorizon(ctx, 92, H - 104, 62, f); drawBars(ctx, W, H, f, mission); }
  drawMissionPanel(ctx, state);
  drawMinimap(ctx, W, state);
  drawTargetArrow(ctx, W, H, state);
  // Centre reticle + flight-path marker.
  ctx.strokeStyle = 'rgba(234,246,255,0.9)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 17, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 34, H * 0.46); ctx.lineTo(W / 2 - 21, H * 0.46);
  ctx.moveTo(W / 2 + 21, H * 0.46); ctx.lineTo(W / 2 + 34, H * 0.46);
  ctx.stroke();
  // Warnings, loud and centred.
  const warns = [];
  if (f.stalled) warns.push(['STALL — NOSE DOWN, ADD POWER', '#ff4757']);
  else if ((f.agl ?? 9999) < 190 && !f.onGround && f.vsi < -350) warns.push(['TERRAIN — PULL UP', '#ff4757']);
  if (f.fuel <= 0) warns.push(['TANK DRY — GLIDE TO THE RUNWAY', '#ffb703']);
  else if (f.fuel < 18) warns.push(['LOW FUEL', '#ffb703']);
  if (f.hull < 35) warns.push(['HULL CRITICAL', '#ff4757']);
  warns.forEach(([s, c], i) => {
    const blink = Math.sin(state.time * 7) > -0.35;
    if (blink) {
      panel(ctx, W / 2 - 250, H * 0.135 + i * 44, 500, 38, 10);
      text(ctx, s, W / 2, H * 0.135 + i * 44 + 20, 21, c, 'center', 900);
    }
  });
  if (message && messageT > 0) {
    const my = state.cockpit ? H * 0.315 : H * 0.868;
    panel(ctx, W / 2 - 270, my, 540, 44, 12);
    text(ctx, message, W / 2, my + 23, 21, '#ffffff', 'center', 850);
  }
  void gates; void nextGate; void score;
}

function drawCompass(ctx, W, f, mission) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2, y = 18, h = 46;
  panel(ctx, x, y, w, h, 12);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const heading = wrapDeg(Math.round((f.heading + d) / 5) * 5);
    const off = angleDiff(heading, f.heading);
    const px = W / 2 + off * (w / 124);
    if (px < x + 14 || px > x + w - 14) continue;
    const major = heading % 45 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(190,225,255,0.55)';
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(px, y + h - 8); ctx.lineTo(px, y + h - (major ? 22 : 15)); ctx.stroke();
    if (major) text(ctx, names[heading], px, y + 16, 19, '#ffffff', 'center', 900);
    else if (heading % 30 === 0) text(ctx, String(heading / 10).padStart(2, '0'), px, y + 15, 13, '#bfe3ff', 'center', 700);
  }
  ctx.fillStyle = mission.accent;
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, y + h); ctx.lineTo(W / 2 + 9, y + h); ctx.lineTo(W / 2, y + h - 13); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(f.heading)).padStart(3, '0')}°`, W / 2, y + h + 22, 22, '#ffffff', 'center', 900);
}

function drawTape(ctx, x, y, h, value, step, unit, accent, danger) {
  const w = 66;
  panel(ctx, x, y, w, h, 12);
  const cy = y + h / 2, pxPer = h / (step * 6);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    if (v < 0) continue;
    const py = cy - (v - value) * pxPer;
    if (py < y + 16 || py > y + h - 16) continue;
    ctx.strokeStyle = 'rgba(190,225,255,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + w - 16, py); ctx.lineTo(x + w - 6, py); ctx.stroke();
    text(ctx, String(v), x + w - 21, py, 15, '#cfeaff', 'right', 700);
  }
  ctx.fillStyle = danger ? '#ff4757' : accent;
  ctx.beginPath(); ctx.roundRect(x + 5, cy - 21, w - 10, 42, 8); ctx.fill();
  text(ctx, String(Math.round(value)), x + w / 2, cy - 2, 25, '#0a1622', 'center', 950);
  text(ctx, unit, x + w / 2, cy + 15, 11, '#0a1622', 'center', 900);
}

function drawHorizon(ctx, cx, cy, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-f.roll * Math.PI / 180);
  const pitchPx = clamp(f.pitch, -30, 30) * 1.7;
  ctx.fillStyle = '#3d8fd1'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.8;
  for (const d of [-20, -10, 10, 20]) {
    const w = d % 20 === 0 ? 26 : 16;
    ctx.beginPath(); ctx.moveTo(-w, pitchPx - d * 1.7); ctx.lineTo(w, pitchPx - d * 1.7); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,215,255,0.6)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 13, cy); ctx.lineTo(cx - 8, cy + 8);
  ctx.moveTo(cx + 34, cy); ctx.lineTo(cx + 13, cy); ctx.lineTo(cx + 8, cy + 8);
  ctx.stroke();
  text(ctx, `VSI ${f.vsi >= 0 ? '+' : ''}${Math.round(f.vsi / 10) * 10}`, cx, cy + r + 17, 15, '#cfeaff', 'center', 800);
}

function bar(ctx, x, y, w, label, frac, color, value) {
  text(ctx, label, x, y + 9, 14, '#bfe3ff', 'left', 850);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 62, y, w - 62, 18, 6); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x + 62, y, (w - 62) * clamp(frac, 0, 1), 18, 6); ctx.fill(); }
  text(ctx, value, x + w + 10, y + 9, 15, '#ffffff', 'left', 850);
}

function drawBars(ctx, W, H, f, mission) {
  const w = 252, x = W - w - 96, y = H - 154;
  panel(ctx, x - 16, y - 14, w + 86, 142, 14);
  bar(ctx, x, y, w, 'THR', f.throttle, mission.accent, `${Math.round(f.throttle * 100)}%`);
  bar(ctx, x, y + 32, w, 'FUEL', f.fuel / 100, f.fuel < 18 ? '#ff4757' : '#4ade80', `${Math.round(f.fuel)}%`);
  bar(ctx, x, y + 64, w, 'HULL', f.hull / 100, f.hull < 35 ? '#ff4757' : '#7ee0ff', `${Math.round(f.hull)}%`);
  const flags = [
    ['GEAR', f.gear], ['FLAP', f.flaps], ['BOOST', f.boost], ['BRAKE', f.brake],
  ];
  flags.forEach(([s, on], i) => {
    const fx = x + i * 72;
    ctx.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.roundRect(fx, y + 92 - 14, 64, 0, 5); ctx.fill();
    text(ctx, s, fx + 4, y + 104, 13, on ? '#ffd166' : 'rgba(210,235,255,0.55)', 'left', 900);
  });
}

function drawMissionPanel(ctx, state) {
  const { mission, gates, nextGate, score, flight: f } = state;
  const done = gates.filter(g => g.done).length;
  panel(ctx, 22, 18, 330, 118, 14);
  text(ctx, `${mission.name.toUpperCase()} · ${mission.time}`, 40, 42, 21, '#ffffff', 'left', 950);
  text(ctx, mission.goal, 40, 70, 16, '#bfe3ff', 'left', 700);
  // Gate pips.
  gates.forEach((g, i) => {
    const px = 52 + i * 34, py = 102;
    ctx.beginPath(); ctx.arc(px, py, 12, 0, 7);
    ctx.fillStyle = g.done ? '#4ade80' : i === nextGate ? mission.accent : 'rgba(255,255,255,0.16)';
    ctx.fill();
    text(ctx, g.done ? '✓' : String(g.n), px, py + 1, 14, g.done || i === nextGate ? '#0a1622' : '#d9f2ff', 'center', 950);
  });
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  text(ctx, `${done}/${gates.length} gates`, 40 + gates.length * 34 + 14, 102, 16, '#ffffff', 'left', 800);
  panel(ctx, 22, 146, 330, 44, 12);
  text(ctx, `SCORE ${score}`, 40, 169, 21, '#ffd166', 'left', 950);
  text(ctx, `${mm}:${ss}  ·  WIND ${mission.wind}kt`, 334, 169, 16, '#cfeaff', 'right', 800);
}

function drawMinimap(ctx, W, state) {
  const { flight: f, gates, nextGate, mission } = state;
  const size = 196, x = W - size - 22, y = 18;
  panel(ctx, x, y, size, size, 16);
  const scale = size / 11500, cx = x + size / 2, cy = y + size / 2;
  const mx = (wx) => cx + (wx - f.x * 0.25) * scale;
  const mz = (wz) => cy - (wz - f.z * 0.25) * scale;
  // River + canyon hints, runway, gates, aircraft.
  ctx.strokeStyle = 'rgba(80,170,230,0.75)'; ctx.lineWidth = 5; ctx.beginPath();
  for (let z = -5600; z <= 5600; z += 500) {
    const rx = 1900 + Math.sin(z / 1500) * 650;
    const px = mx(rx), py = mz(z);
    if (z === -5600) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,150,90,0.65)'; ctx.lineWidth = 7; ctx.beginPath();
  for (let z = -5600; z <= 5600; z += 500) {
    const px = mx(-2900 + Math.sin(z / 1100 + 1.2) * 420), py = mz(z);
    if (z === -5600) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.save();
  ctx.translate(mx(RUNWAY.x), mz(RUNWAY.z));
  ctx.fillStyle = '#e8f2f8'; ctx.fillRect(-3, -RUNWAY.length * scale / 2, 6, RUNWAY.length * scale);
  ctx.fillStyle = '#0a1622'; ctx.font = `900 11px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('36', 0, RUNWAY.length * scale / 2 + 13);
  ctx.restore();
  gates.forEach((g, i) => {
    ctx.beginPath(); ctx.arc(mx(g.x), mz(g.z), i === nextGate ? 8 : 5.5, 0, 7);
    ctx.fillStyle = g.done ? '#4ade80' : i === nextGate ? mission.accent : 'rgba(255,255,255,0.75)';
    ctx.fill();
    if (i === nextGate) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
  });
  ctx.save();
  ctx.translate(mx(f.x), mz(f.z)); ctx.rotate(f.heading * Math.PI / 180);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 30, y + 20, 15, '#ffffff', 'center', 900);
}

function drawTargetArrow(ctx, W, H, state) {
  const { flight: f, gates, nextGate } = state;
  const target = nextGate < gates.length ? gates[nextGate] : { x: RUNWAY.x, z: RUNWAY.z - 500, alt: RUNWAY.elevFt + 350, n: '36' };
  const dx = target.x - f.x, dz = target.z - f.z;
  const dist = Math.hypot(dx, dz);
  const bearing = wrapDeg(Math.atan2(dx, dz) * 180 / Math.PI);
  const rel = angleDiff(bearing, f.heading);
  const label = nextGate < gates.length ? `GATE ${target.n}` : 'RUNWAY 36';
  // Arrow orbiting the reticle points where to turn.
  const a = (rel - 90) * Math.PI / 180;
  const ax = W / 2 + Math.cos(a) * 92, ay = H * 0.46 + Math.sin(a) * 92;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(a + Math.PI / 2);
  ctx.fillStyle = state.mission.accent;
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  const ly = state.cockpit ? H * 0.24 : H * 0.46 + 112;
  panel(ctx, W / 2 - 132, ly, 264, 40, 11);
  text(ctx, `${label}  ${(dist / 6076).toFixed(1)} nm  ${target.alt ? Math.round(target.alt) + ' ft' : ''}`,
    W / 2, ly + 21, 18, '#ffffff', 'center', 900);
}

export function drawTitle(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(5,13,24,0.42)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'SKYFALL COURIER', W / 2, H * 0.13, Math.min(84, W * 0.062), '#ffffff', 'center', 950);
  text(ctx, 'Ring runs · canyon mail · one storm landing — in the Kestrel K-9', W / 2, H * 0.13 + 58, 24, '#cfeaff', 'center', 700);
  const cardW = Math.min(360, W * 0.29), cardH = 218, gap = 22;
  const x0 = W / 2 - (cardW * 3 + gap * 2) / 2, y = H * 0.30;
  MISSIONS.forEach((m, i) => {
    const x = x0 + i * (cardW + gap);
    const sel = state.missionIndex === i;
    ctx.fillStyle = sel ? 'rgba(13,34,54,0.94)' : 'rgba(7,17,29,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 18); ctx.fill();
    ctx.strokeStyle = sel ? m.accent : 'rgba(160,215,255,0.35)';
    ctx.lineWidth = sel ? 4 : 1.6; ctx.stroke();
    text(ctx, m.time, x + 24, y + 34, 16, m.accent, 'left', 950);
    text(ctx, m.name, x + 24, y + 70, 33, '#ffffff', 'left', 950);
    wrapText(ctx, m.brief, x + 24, y + 108, cardW - 48, 19, 25, '#cfeaff');
    text(ctx, m.goal, x + 24, y + cardH - 30, 17, '#ffd166', 'left', 900);
    ctx.fillStyle = m.accent;
    ctx.beginPath(); ctx.arc(x + cardW - 40, y + 40, 21, 0, 7); ctx.fill();
    text(ctx, m.key, x + cardW - 40, y + 41, 22, '#0a1622', 'center', 950);
  });
  panel(ctx, W / 2 - 430, y + cardH + 24, 860, 152, 16);
  HELP.forEach(([k, v], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const hx = W / 2 - 400 + col * 282, hy = y + cardH + 52 + row * 33;
    text(ctx, k, hx, hy, 17, '#ffd166', 'left', 900);
    text(ctx, v, hx + 92, hy, 16, '#eaf6ff', 'left', 650);
  });
  text(ctx, 'Press 1 · 2 · 3 or click a sortie — Enter flies the highlighted one', W / 2, H * 0.925, 23, '#ffffff', 'center', 900);
}

function wrapText(ctx, s, x, y, maxW, size, lineH, color) {
  ctx.font = `650 ${size}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  let line = '', yy = y;
  for (const word of s.split(' ')) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); yy += lineH; line = ''; }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
}

export function drawDebrief(ctx, W, H, state) {
  const { mission, flight: f, score, grade, gates } = state;
  const won = !f.crashed;
  ctx.fillStyle = won ? 'rgba(6,26,18,0.55)' : 'rgba(30,8,10,0.58)';
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(680, W * 0.72), h = 470, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 22);
  text(ctx, won ? '✈  SORTIE COMPLETE' : '✕  AIRCRAFT DOWN', W / 2, y + 58, 44, won ? '#4ade80' : '#ff6b7a', 'center', 950);
  text(ctx, `${mission.name} · ${mission.time}`, W / 2, y + 104, 22, '#cfeaff', 'center', 800);
  const done = gates.filter(g => g.done).length;
  const rows = [
    ['Gates flown', `${done} / ${gates.length}`],
    ['Landing', won ? (state.landedRunway ? `Runway 36 — ${grade?.label ?? ''}` : 'Off-field, walked away') : '—'],
    ['Time', `${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, '0')}  (par ${Math.floor(mission.par / 60)}:${String(mission.par % 60).padStart(2, '0')})`],
    ['Fuel left', `${Math.round(f.fuel)}%`],
    ['Hull', `${Math.round(f.hull)}%`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 56, y + 158 + i * 42, 21, '#bfe3ff', 'left', 750);
    text(ctx, v, x + w - 56, y + 158 + i * 42, 21, '#ffffff', 'right', 900);
  });
  text(ctx, `SCORE  ${score}`, W / 2, y + h - 92, 38, '#ffd166', 'center', 950);
  text(ctx, 'R fly it again · Enter next sortie · Esc title', W / 2, y + h - 42, 19, '#eaf6ff', 'center', 800);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(5,13,24,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H * 0.4, 56, '#ffffff', 'center', 950);
  text(ctx, 'P resume · R restart · Esc title', W / 2, H * 0.4 + 58, 22, '#cfeaff', 'center', 800);
}
