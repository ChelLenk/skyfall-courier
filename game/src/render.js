// render.js — chase-camera 3D in plain canvas: sky, sun, cloud layer, a
// projected terrain mesh (vale, patchwork fields, river, canyon, lake, rim
// mountains), runway 36 with threshold stripes, PAPI glidepath lights and
// night lighting, courier rings, pines, the town, tower, river bridge,
// windmill, sailboats, buoys, a hot-air balloon, circling traffic, bird
// flocks, visible thermal columns and storm lightning. Everything is drawn
// from the same terrainFt() the physics uses, so what you see is what you hit.

import { clamp, hash2, lerp } from './rng.js';
import { terrainFt, isWater, RUNWAY, THERMALS } from './world.js';

export function makeCamera(f, cockpit) {
  const rad = f.heading * Math.PI / 180;
  const fwd = { x: Math.sin(rad), z: Math.cos(rad) };
  const right = { x: Math.cos(rad), z: -Math.sin(rad) };
  const back = cockpit ? 6 : 300, up = cockpit ? 14 : 96;
  return {
    x: f.x - fwd.x * back, z: f.z - fwd.z * back, alt: f.alt + up,
    fwd, right, pitch: f.pitch, roll: f.roll, cockpit,
  };
}

export function projector(cam, W, H) {
  const focal = H * 1.05, cx = W / 2, cy = H * 0.52;
  const pitchOff = cam.pitch * H * 0.011;
  const cosR = Math.cos(-cam.roll * Math.PI / 180 * 0.72);
  const sinR = Math.sin(-cam.roll * Math.PI / 180 * 0.72);
  return (x, alt, z) => {
    const dx = x - cam.x, dz = z - cam.z;
    const depth = dx * cam.fwd.x + dz * cam.fwd.z;
    if (depth < 24) return null;
    const side = dx * cam.right.x + dz * cam.right.z;
    let sx = cx + (side / depth) * focal;
    let sy = cy + pitchOff - ((alt - cam.alt) / depth) * focal;
    const ox = sx - cx, oy = sy - cy;
    sx = cx + ox * cosR - oy * sinR;
    sy = cy + ox * sinR + oy * cosR;
    return { x: sx, y: sy, depth, scale: focal / depth };
  };
}

function terrainColor(h, water, night, slope, wx = 0, wz = 0, golden = false) {
  if (water) return night ? '#16324e' : golden ? '#3a6ea8' : '#2e7fb8';
  let c;
  if (slope > 950 && h < 2400) c = [156, 118, 84];
  else if (h < 620) {
    // Patchwork farm fields on the flat vale floor: wheat, pasture, plough.
    const cell = hash2(Math.floor(wx / 780), Math.floor(wz / 780));
    c = cell > 0.72 ? [196, 172, 92] : cell > 0.45 ? [126, 184, 96] : cell > 0.22 ? [104, 168, 84] : [150, 128, 88];
  }
  else if (h < 950) c = [96, 160, 82];
  else if (h < 1450) c = [74, 128, 74];
  else if (h < 1950) c = [128, 116, 88];
  else if (h < 2500) c = [150, 138, 128];
  else c = [235, 240, 245];
  const sh = clamp(1 - slope * 0.0016, 0.72, 1.08);
  const dim = night ? 0.52 : golden ? 0.94 : 1;
  const warm = golden ? [1.06, 0.94, 0.78] : [1, 1, 1];
  return `rgb(${c.map((v, i) => Math.round(clamp(v * sh * dim * warm[i], 0, 255))).join(',')})`;
}

export function drawWorld(ctx, W, H, state) {
  const { mission, flight: f, gates, scenery, time, particles } = state;
  const night = mission.kind === 'storm';
  const cam = makeCamera(f, state.cockpit);
  const project = projector(cam, W, H);

  // Sky, sun/moon, high cloud bands.
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, mission.sky[0]); sky.addColorStop(0.62, mission.sky[1]); sky.addColorStop(1, mission.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sunA = (mission.kind === 'canyon' ? -0.9 : 0.55) - (f.heading * Math.PI / 180);
  const sunX = W / 2 + Math.sin(sunA) * W * 0.42;
  const sunY = H * (night ? 0.16 : 0.24) + f.pitch * 4;
  if (Math.cos(sunA) > -0.25) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, night ? 90 : 190);
    glow.addColorStop(0, mission.sun); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, night ? 90 : 190, 0, 7); ctx.fill();
    ctx.fillStyle = mission.sun; ctx.beginPath(); ctx.arc(sunX, sunY, night ? 24 : 34, 0, 7); ctx.fill();
    if (night) { ctx.fillStyle = mission.sky[1]; ctx.beginPath(); ctx.arc(sunX + 13, sunY - 6, 20, 0, 7); ctx.fill(); }
  }
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 41) * W, sy = hash2(43, i) * H * 0.5;
      ctx.fillRect(sx, sy, hash2(i, 47) > 0.85 ? 2.4 : 1.4, 1.4);
    }
  }

  // Terrain mesh in camera space, far rows first.
  const ROWS = 34, COLS = 30;
  const grid = [];
  for (let r = 0; r <= ROWS; r++) {
    const depth = 180 * Math.pow(1.16, r); // 180 ft .. ~26,000 ft
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const side = (c / COLS - 0.5) * depth * 2.5;
      const wx = cam.x + cam.fwd.x * depth + cam.right.x * side;
      const wz = cam.z + cam.fwd.z * depth + cam.right.z * side;
      const h = terrainFt(wx, wz);
      row.push({ wx, wz, h, p: project(wx, h, wz), water: isWater(wx, wz) });
    }
    grid.push(row);
  }
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const h = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(d.h - a.h) + Math.abs(b.h - a.h);
      ctx.fillStyle = terrainColor(h, a.water && b.water, night, slope, a.wx, a.wz, mission.kind === 'lake' || mission.kind === 'canyon');
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      // Distance fog washes far ground into the sky colour.
      const fogA = clamp((a.p.depth - 9500) / 20000, 0, night ? 0.5 : 0.6);
      if (fogA > 0.02) { ctx.fillStyle = mission.fog + fogA + ')'; ctx.fill(); }
    }
  }

  drawRunway(ctx, project, mission, time, f);
  drawScenery(ctx, project, scenery, night, W, H, time, mission);
  if (mission.kind === 'alpine') drawThermals(ctx, project, time, W, H);
  drawGates(ctx, project, gates, state.nextGate, mission, time, W, H);
  drawSkyTraffic(ctx, project, time, night, W, H);
  drawClouds(ctx, project, f, time, night, state.seed);
  drawParticles(ctx, project, particles);

  if (mission.rain) { drawRain(ctx, W, H, time, f.speed); drawLightning(ctx, W, H, time); }
  // G grey-out: the edges close in as the bank steepens.
  if ((f.gForce || 1) > 2.6) {
    const gg = ctx.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.72);
    gg.addColorStop(0, 'rgba(0,0,0,0)');
    gg.addColorStop(1, `rgba(2,4,8,${clamp((f.gForce - 2.6) * 0.42, 0, 0.62)})`);
    ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
  }
  // Vignette keeps the eye on the aircraft and instruments.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,10,20,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  return { cam, project };
}

function quad(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

function drawRunway(ctx, project, mission, time, f) {
  const night = mission.kind === 'storm';
  const { x, z, length, width, elevFt } = RUNWAY;
  const c = [[-width / 2, -length / 2], [width / 2, -length / 2], [width / 2, length / 2], [-width / 2, length / 2]]
    .map(([dx, dz]) => project(x + dx, elevFt + 2, z + dz));
  quad(ctx, c, night ? '#232a33' : '#3c434c');
  // Threshold stripes, centreline dashes, big 36 numerals end.
  for (let i = 0; i < 6; i++) {
    const dx = -width / 2 + 10 + i * (width - 20) / 5;
    quad(ctx, [[dx - 4, -length / 2 + 26], [dx + 4, -length / 2 + 26], [dx + 4, -length / 2 + 118], [dx - 4, -length / 2 + 118]]
      .map(([a, b]) => project(x + a, elevFt + 4, z + b)), 'rgba(245,248,250,0.92)');
  }
  for (let dz = -length / 2 + 220; dz < length / 2 - 90; dz += 170) {
    quad(ctx, [[-3, dz], [3, dz], [3, dz + 82], [-3, dz + 82]]
      .map(([a, b]) => project(x + a, elevFt + 4, z + b)), 'rgba(245,248,250,0.85)');
  }
  // Edge + approach lights: amber jewels at night, pale markers by day.
  for (let dz = -length / 2; dz <= length / 2; dz += 150) {
    for (const dx of [-width / 2 - 12, width / 2 + 12]) {
      const p = project(x + dx, elevFt + 10, z + dz);
      if (!p) continue;
      const r = clamp(p.scale * 7, 1.2, 6);
      ctx.fillStyle = night ? '#ffd166' : 'rgba(255,240,200,0.75)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      if (night) { ctx.fillStyle = 'rgba(255,209,102,0.22)'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 7); ctx.fill(); }
    }
  }
  for (let i = 1; i <= 5; i++) {
    const p = project(x, elevFt + 8, z - length / 2 - i * 190);
    if (!p) continue;
    const blink = night && Math.sin(time * 5 - i) > 0.2;
    ctx.fillStyle = blink ? '#ffffff' : 'rgba(180,220,255,0.8)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 8, 1.4, 6), 0, 7); ctx.fill();
  }
  // PAPI glidepath lights beside the threshold: two white, two red means you
  // are on the 3-degree slope; all white is high, all red is low.
  if (f) {
    const dist = Math.max(1, Math.hypot(f.x - x, f.z - (z - length / 2)));
    const slopeDeg = Math.atan2(f.alt - elevFt, dist) * 180 / Math.PI;
    const whites = slopeDeg > 3.5 ? 4 : slopeDeg > 3.15 ? 3 : slopeDeg > 2.85 ? 2 : slopeDeg > 2.5 ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      const p = project(x - width / 2 - 42 - i * 26, elevFt + 12, z - length / 2 + 260);
      if (!p) continue;
      const r = clamp(p.scale * 9, 1.6, 7);
      ctx.fillStyle = i < whites ? '#ffffff' : '#ff4757';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      ctx.fillStyle = i < whites ? 'rgba(255,255,255,0.25)' : 'rgba(255,71,87,0.25)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
    }
  }
}

function drawScenery(ctx, project, scenery, night, W, H, time = 0, mission = {}) {
  const items = [];
  for (const t of scenery.trees) items.push({ ...t, kind: 'tree' });
  for (const h of scenery.houses) items.push({ ...h, kind: 'house' });
  for (const b of scenery.boats || []) items.push({ ...b, kind: 'boat' });
  for (const b of scenery.buoys || []) items.push({ ...b, kind: 'buoy' });
  items.push({ ...scenery.tower, kind: 'tower' });
  if (scenery.bridge) items.push({ ...scenery.bridge, kind: 'bridge' });
  if (scenery.windmill) items.push({ ...scenery.windmill, kind: 'windmill' });
  if (scenery.windsock) items.push({ ...scenery.windsock, kind: 'windsock' });
  const drawn = [];
  for (const it of items) {
    const p = project(it.x, it.h, it.z);
    if (p && p.depth < 15000 && p.x > -80 && p.x < W + 80 && p.y > -80 && p.y < H + 80) drawn.push({ it, p });
  }
  drawn.sort((a, b) => b.p.depth - a.p.depth);
  for (const { it, p } of drawn.slice(0, 260)) {
    const s = p.scale;
    if (it.kind === 'tree') {
      const th = clamp(64 * s, 2, 90), tw = th * 0.42;
      ctx.fillStyle = night ? '#10241c' : '#1e5631';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - th); ctx.lineTo(p.x - tw / 2, p.y); ctx.lineTo(p.x + tw / 2, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = night ? '#0a1a13' : '#2c6e3e';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - th * 1.18); ctx.lineTo(p.x - tw * 0.34, p.y - th * 0.42); ctx.lineTo(p.x + tw * 0.34, p.y - th * 0.42);
      ctx.closePath(); ctx.fill();
    } else if (it.kind === 'house') {
      const w = clamp(95 * s, 2, 120), hgt = w * 0.52;
      ctx.fillStyle = night ? '#1b2635' : (it.tone > 0.5 ? '#e8dcc8' : '#d9c3a5');
      ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
      ctx.fillStyle = night ? '#101823' : '#9c4a32';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.58, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.55); ctx.lineTo(p.x + w * 0.58, p.y - hgt);
      ctx.closePath(); ctx.fill();
      if (night) { ctx.fillStyle = '#ffd166'; ctx.fillRect(p.x - w * 0.22, p.y - hgt * 0.62, Math.max(2, w * 0.16), Math.max(2, hgt * 0.3)); }
    } else if (it.kind === 'boat') {
      const w = clamp(120 * s, 3, 90), bob = Math.sin(time * 1.4 + it.tone * 9) * w * 0.04;
      ctx.fillStyle = night ? '#22344a' : '#f4f7f9';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - w * 0.95 + bob); ctx.lineTo(p.x + w * 0.34, p.y - w * 0.12 + bob); ctx.lineTo(p.x - w * 0.06, p.y - w * 0.12 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = it.tone > 0.5 ? '#e4572e' : '#2e7fb8';
      ctx.fillRect(p.x - w * 0.42, p.y - w * 0.14 + bob, w * 0.84, w * 0.16);
    } else if (it.kind === 'buoy') {
      const w = clamp(52 * s, 2, 44), bob = Math.sin(time * 2 + it.x * 0.01) * w * 0.12;
      ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(p.x, p.y - w * 0.3 + bob, w * 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - w * 0.34, p.y - w * 0.42 + bob, w * 0.68, w * 0.2);
      if (night) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(p.x, p.y - w * 0.78 + bob, Math.max(1.6, w * 0.12), 0, 7); ctx.fill(); }
    } else if (it.kind === 'bridge') {
      const w = clamp(760 * s, 8, 620), hgt = clamp(150 * s, 3, 130);
      ctx.strokeStyle = night ? '#31455e' : '#8a5a3b'; ctx.lineWidth = clamp(16 * s, 1.6, 13);
      ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y - hgt * 0.35); ctx.quadraticCurveTo(p.x, p.y - hgt, p.x + w / 2, p.y - hgt * 0.35); ctx.stroke();
      ctx.lineWidth = clamp(7 * s, 1, 6);
      for (let k = -3; k <= 3; k++) {
        const bx = p.x + k * w / 7, by = p.y - hgt * (0.98 - Math.abs(k) * 0.14);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, p.y); ctx.stroke();
      }
      ctx.fillStyle = night ? '#ffd166' : '#fff3c4';
      for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.arc(p.x + k * w / 7, p.y - hgt * (1.02 - Math.abs(k) * 0.14), clamp(7 * s, 1.2, 5), 0, 7); ctx.fill(); }
    } else if (it.kind === 'windmill') {
      const hgt = clamp(340 * s, 8, 330), w = hgt * 0.3;
      ctx.fillStyle = night ? '#1b2635' : '#e8dcc8';
      ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.24, p.y - hgt); ctx.lineTo(p.x + w * 0.24, p.y - hgt); ctx.lineTo(p.x + w / 2, p.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night ? '#101823' : '#9c4a32';
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.34, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.22); ctx.lineTo(p.x + w * 0.34, p.y - hgt); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = night ? '#5a7186' : '#f4f7f9'; ctx.lineWidth = clamp(9 * s, 1.4, 8); ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const a = time * 0.55 + k * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - hgt * 1.02);
        ctx.lineTo(p.x + Math.cos(a) * hgt * 0.52, p.y - hgt * 1.02 + Math.sin(a) * hgt * 0.52); ctx.stroke();
      }
    } else if (it.kind === 'windsock') {
      const hgt = clamp(120 * s, 5, 110);
      ctx.strokeStyle = '#cfd8de'; ctx.lineWidth = clamp(6 * s, 1.2, 5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - hgt); ctx.stroke();
      const sway = Math.sin(time * 2.2) * hgt * 0.08, droop = clamp(1 - (mission.wind || 6) / 22, 0.12, 0.8);
      ctx.fillStyle = '#ff7b54';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - hgt);
      ctx.lineTo(p.x + hgt * 0.85, p.y - hgt + hgt * droop * 0.55 + sway);
      ctx.lineTo(p.x + hgt * 0.8, p.y - hgt + hgt * droop * 0.55 + hgt * 0.14 + sway);
      ctx.lineTo(p.x, p.y - hgt + hgt * 0.2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x + hgt * 0.3, p.y - hgt + hgt * droop * 0.2 + sway * 0.5, hgt * 0.16, hgt * 0.17);
    } else {
      const w = clamp(46 * s, 3, 70), hgt = clamp(310 * s, 8, 380);
      ctx.fillStyle = night ? '#1c2a3d' : '#cfd8de';
      ctx.fillRect(p.x - w * 0.22, p.y - hgt, w * 0.44, hgt);
      ctx.fillStyle = night ? '#27405e' : '#e4572e';
      ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt * 0.16);
      ctx.fillStyle = night ? '#bfe9ff' : '#22475e';
      ctx.fillRect(p.x - w * 0.42, p.y - hgt * 0.97, w * 0.84, hgt * 0.09);
    }
  }
}

function drawGates(ctx, project, gates, nextGate, mission, time, W, H) {
  const sorted = gates.map((g, i) => ({ g, i, p: project(g.x, g.alt, g.z) }))
    .filter(o => o.p).sort((a, b) => b.p.depth - a.p.depth);
  for (const { g, i, p } of sorted) {
    const isNext = i === nextGate;
    if (g.done || i > nextGate + 1) continue;
    const r = Math.max(7, g.r * p.scale);
    if (p.x < -r * 2 || p.x > W + r * 2 || p.y < -r * 2 || p.y > H + r * 2) continue;
    // Beacon column to the ground for the active gate.
    if (isNext) {
      const ground = project(g.x, terrainFt(g.x, g.z), g.z);
      if (ground) {
        const grad = ctx.createLinearGradient(0, p.y, 0, ground.y);
        grad.addColorStop(0, 'rgba(255,183,3,0.5)'); grad.addColorStop(1, 'rgba(255,183,3,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - Math.max(2, r * 0.06), p.y, Math.max(4, r * 0.12), ground.y - p.y);
      }
    }
    const pulse = isNext ? 1 + Math.sin(time * 4.5) * 0.05 : 1;
    ctx.lineWidth = clamp(r * 0.09, 2.5, 15);
    ctx.strokeStyle = g.done ? 'rgba(74,222,128,0.28)' : isNext ? mission.accent : 'rgba(255,255,255,0.82)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.lineWidth = clamp(r * 0.035, 1.2, 6);
    ctx.strokeStyle = g.done ? 'rgba(74,222,128,0.2)' : isNext ? '#fff7e0' : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, 7); ctx.stroke();
    // Chevron studs around the ring, and the gate number on a tab.
    ctx.fillStyle = ctx.strokeStyle;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + (isNext ? time * 0.7 : 0);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse, clamp(r * 0.07, 1.6, 8), 0, 7);
      ctx.fill();
    }
    if (r > 26) {
      ctx.font = `800 ${clamp(r * 0.34, 13, 44)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = g.done ? '#4ade80' : isNext ? '#ffffff' : 'rgba(255,255,255,0.75)';
      ctx.fillText(g.done ? '✓' : String(g.n), p.x, p.y - r * pulse - clamp(r * 0.22, 10, 30));
    }
  }
}

function drawClouds(ctx, project, f, time, night, seed) {
  for (let i = 0; i < 26; i++) {
    const cx = (hash2(i, seed + 3) - 0.5) * 16000 + Math.sin(time * 0.008 + i) * 240;
    const cz = (hash2(seed + 5, i) - 0.5) * 16000;
    const alt = 3500 + hash2(i, 9) * 1600;
    const p = project(cx, alt, cz);
    if (!p || p.depth > 22000) continue;
    const w = clamp(1150 * p.scale, 26, 430), h = w * 0.24;
    ctx.fillStyle = night ? 'rgba(28,44,68,0.75)' : 'rgba(255,255,255,0.78)';
    for (const [ox, oy, s] of [[-0.32, 0.08, 0.62], [0, -0.1, 0.85], [0.34, 0.06, 0.58], [0.05, 0.16, 0.95]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * w, p.y + oy * h, w * s * 0.5, h * s, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = night ? 'rgba(10,18,32,0.35)' : 'rgba(170,200,225,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + h * 0.32, w * 0.46, h * 0.42, 0, 0, 7); ctx.fill();
  }
}

function drawParticles(ctx, project, particles) {
  for (const pt of particles) {
    const p = project(pt.x, pt.alt, pt.z);
    if (!p) continue;
    const r = clamp(pt.size * p.scale, 1, 26) * (1 + pt.age * 1.6);
    ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1) * 0.85;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Visible thermal columns: slow spiralling motes rising over warm slopes, so
// Alpine Post lift can be read from the cockpit, not guessed.
function drawThermals(ctx, project, time, W, H) {
  for (const t of THERMALS) {
    const base = project(t.x, terrainFt(t.x, t.z), t.z);
    const top = project(t.x, 4600, t.z);
    if (!base || !top || base.x < -200 || base.x > W + 200) continue;
    const w = clamp(t.r * base.scale, 14, 340);
    const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
    grad.addColorStop(0, 'rgba(255,240,200,0)');
    grad.addColorStop(1, 'rgba(255,240,200,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
    ctx.fillStyle = 'rgba(255,250,225,0.8)';
    for (let i = 0; i < 14; i++) {
      const ph = (time * 0.07 + hash2(i, t.x)) % 1;
      const a = ph * 9 + i * 2.4;
      const px = base.x + Math.cos(a) * w * 0.34 * (1 - ph * 0.4);
      const py = base.y + (top.y - base.y) * ph;
      if (py > -10 && py < H + 10) { ctx.beginPath(); ctx.arc(px, py, clamp(9 * base.scale, 1.2, 5), 0, 7); ctx.fill(); }
    }
  }
}

// Living sky: a striped balloon drifting the vale, one traffic aircraft
// flying a lazy circuit of the field, and a bird flock crossing at dusk.
export function trafficPos(time) {
  const a = time * 0.045;
  return { x: Math.cos(a) * 2600, z: Math.sin(a) * 2600 - 400, alt: 2300 + Math.sin(time * 0.3) * 90, heading: ((Math.atan2(-Math.sin(a), Math.cos(a)) * 180 / Math.PI) + 360) % 360 };
}
function drawSkyTraffic(ctx, project, time, night, W, H) {
  // Balloon.
  const bx = -1400 + Math.sin(time * 0.016) * 900, bz = 1500 + Math.cos(time * 0.011) * 700;
  const balt = 2650 + Math.sin(time * 0.24) * 70;
  const bp = project(bx, balt, bz);
  if (bp && bp.depth < 16000 && bp.x > -160 && bp.x < W + 160 && bp.y > -200 && bp.y < H) {
    const r = clamp(230 * bp.scale, 5, 120);
    const stripes = ['#e4572e', '#ffd166', '#2e7fb8', '#f4f7f9', '#e4572e'];
    stripes.forEach((c, i) => {
      ctx.fillStyle = night ? '#31455e' : c;
      ctx.beginPath();
      ctx.ellipse(bp.x + (i - 2) * r * 0.36, bp.y, r * 0.42, r, 0, 0, 7);
      ctx.fill();
    });
    ctx.strokeStyle = 'rgba(30,42,52,0.7)'; ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    ctx.moveTo(bp.x - r * 0.4, bp.y + r * 0.82); ctx.lineTo(bp.x - r * 0.16, bp.y + r * 1.32);
    ctx.moveTo(bp.x + r * 0.4, bp.y + r * 0.82); ctx.lineTo(bp.x + r * 0.16, bp.y + r * 1.32);
    ctx.stroke();
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(bp.x - r * 0.2, bp.y + r * 1.3, r * 0.4, r * 0.3);
    if (night) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(bp.x, bp.y + r * 1.18, Math.max(1.6, r * 0.07), 0, 7); ctx.fill(); }
  }
  // Traffic aircraft on its circuit, nav lights blinking.
  const tp = trafficPos(time);
  const pp = project(tp.x, tp.alt, tp.z);
  if (pp && pp.depth < 15000 && pp.x > -120 && pp.x < W + 120 && pp.y > -80 && pp.y < H) {
    const s = clamp(300 * pp.scale, 4, 90);
    ctx.save(); ctx.translate(pp.x, pp.y); ctx.rotate(Math.sin(time * 0.045) * 0.35);
    ctx.fillStyle = night ? '#93a7b8' : '#f4f7f9';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.15, 0, 0, 7); ctx.fill();
    ctx.fillRect(-s * 0.08, -s * 0.5, s * 0.16, s * 1.0);
    ctx.fillStyle = '#e4572e'; ctx.fillRect(s * 0.42, -s * 0.3, s * 0.14, s * 0.6);
    if (Math.sin(time * 6) > 0.3) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -s * 0.5, Math.max(1.4, s * 0.07), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ff4757'; ctx.beginPath(); ctx.arc(0, s * 0.5, Math.max(1.2, s * 0.06), 0, 7); ctx.fill();
    ctx.restore();
  }
  // Bird flock: a loose V crossing the vale, wings beating.
  const fx = ((time * 95) % 15000) - 7500, fz = 900 + Math.sin(time * 0.05) * 500;
  ctx.strokeStyle = night ? 'rgba(160,190,220,0.55)' : 'rgba(34,48,60,0.75)';
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
    const p = project(fx - rank * 130, 2050 + Math.sin(time * 0.8 + i) * 26, fz + side * rank * 120);
    if (!p || p.depth > 12000) continue;
    const w = clamp(64 * p.scale, 2, 26), flap = Math.sin(time * 9 + i * 1.3) * w * 0.42;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap); ctx.quadraticCurveTo(p.x - w * 0.3, p.y + w * 0.16, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.3, p.y + w * 0.16, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

function drawLightning(ctx, W, H, time) {
  // A bolt every ~7 s: two-frame flash plus a jagged fork over the rim.
  const cycle = time % 7.3;
  if (cycle > 0.22) return;
  const a = cycle < 0.07 ? 0.22 : cycle < 0.13 ? 0.05 : 0.17;
  ctx.fillStyle = `rgba(205,225,255,${a})`;
  ctx.fillRect(0, 0, W, H);
  const seed = Math.floor(time / 7.3);
  let x = W * (0.18 + hash2(seed, 3) * 0.64), y = H * 0.04;
  ctx.strokeStyle = 'rgba(235,245,255,0.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i < 7; i++) {
    x += (hash2(seed + i, 7) - 0.5) * W * 0.07; y += H * 0.075;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawRain(ctx, W, H, time, speed) {
  ctx.strokeStyle = 'rgba(174,216,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 170; i++) {
    const x = (hash2(i, 71) * W + time * (260 + speed)) % W;
    const y = (hash2(73, i) * H + time * 980) % H;
    ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 24);
  }
  ctx.stroke();
}

export { lerp };
