// render.js — chase-camera 3D in plain canvas: sky, sun, cloud layer, a
// projected terrain mesh (vale, river, canyon, lake, rim mountains), runway 36
// with threshold stripes and night lights, courier rings, pines, the town and
// the tower. Everything is drawn from the same terrainFt() the physics uses,
// so what you see is exactly what you can hit.

import { clamp, hash2, lerp } from './rng.js';
import { terrainFt, isWater, RUNWAY } from './world.js';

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

function terrainColor(h, water, night, slope) {
  if (water) return night ? '#16324e' : '#2e7fb8';
  let c;
  if (slope > 950 && h < 2400) c = [156, 118, 84];
  else if (h < 520) c = [126, 184, 96];
  else if (h < 950) c = [96, 160, 82];
  else if (h < 1450) c = [74, 128, 74];
  else if (h < 1950) c = [128, 116, 88];
  else if (h < 2500) c = [150, 138, 128];
  else c = [235, 240, 245];
  const sh = clamp(1 - slope * 0.0016, 0.72, 1.08);
  const dim = night ? 0.52 : 1;
  return `rgb(${c.map(v => Math.round(v * sh * dim)).join(',')})`;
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
      ctx.fillStyle = terrainColor(h, a.water && b.water, night, slope);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      // Distance fog washes far ground into the sky colour.
      const fogA = clamp((a.p.depth - 9500) / 20000, 0, night ? 0.5 : 0.6);
      if (fogA > 0.02) { ctx.fillStyle = mission.fog + fogA + ')'; ctx.fill(); }
    }
  }

  drawRunway(ctx, project, mission, time);
  drawScenery(ctx, project, scenery, night, W, H);
  drawGates(ctx, project, gates, state.nextGate, mission, time, W, H);
  drawClouds(ctx, project, f, time, night, state.seed);
  drawParticles(ctx, project, particles);

  if (mission.rain) drawRain(ctx, W, H, time, f.speed);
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

function drawRunway(ctx, project, mission, time) {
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
}

function drawScenery(ctx, project, scenery, night, W, H) {
  const items = [];
  for (const t of scenery.trees) items.push({ ...t, kind: 'tree' });
  for (const h of scenery.houses) items.push({ ...h, kind: 'house' });
  items.push({ ...scenery.tower, kind: 'tower' });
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
