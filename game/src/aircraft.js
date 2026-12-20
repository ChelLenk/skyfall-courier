// aircraft.js — the Kestrel K-9 drawn in code: chase view with banked wings,
// tail feathers, canopy glass, spinning prop blur, nav lights, gear and flaps,
// a landing-light beam at night and damage smoke when the hull is hurt; plus a
// cockpit view with a lit instrument panel and yoke for storm flying.

import { clamp } from './rng.js';
import { terrainFt } from './world.js';

export function drawShadow(ctx, project, f) {
  const ground = terrainFt(f.x, f.z);
  const p = project(f.x, ground + 4, f.z);
  if (!p) return;
  const agl = clamp(f.alt - ground, 0, 2600);
  const w = clamp(560 * p.scale, 8, 300) * (1 - agl / 4200);
  ctx.globalAlpha = clamp(0.42 - agl / 5200, 0.05, 0.42);
  ctx.fillStyle = '#0a1a12';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w, w * 0.16, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.14, w * 0.34, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawAircraft(ctx, W, H, f, time, mission) {
  const night = mission.kind === 'storm';
  const cx = W / 2, cy = H * 0.63 - f.pitch * H * 0.004;
  const S = Math.min(W, H) / 720 * 0.76; // design scale
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * Math.PI / 180 * 0.82);
  ctx.scale(S, S);

  const body = night ? '#d8e2ea' : '#f4f7f9';
  const shade = night ? '#93a7b8' : '#b9c9d4';
  const stripe = mission.accent;
  const dark = '#22303c';

  // Prop blur disc ahead of the cowling, with two blade ghosts.
  const propR = 118;
  const blur = ctx.createRadialGradient(0, -58, 8, 0, -58, propR);
  blur.addColorStop(0, 'rgba(220,232,240,0.05)');
  blur.addColorStop(0.82, 'rgba(220,232,240,0.16)');
  blur.addColorStop(1, 'rgba(220,232,240,0)');
  ctx.fillStyle = blur;
  ctx.beginPath(); ctx.ellipse(0, -58, propR, propR * 0.94, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,42,52,0.35)'; ctx.lineWidth = 7;
  for (const a of [time * 38, time * 38 + Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 16, -58 + Math.sin(a) * 15);
    ctx.lineTo(Math.cos(a) * propR * 0.92, -58 + Math.sin(a) * propR * 0.86);
    ctx.stroke();
  }

  // Main wings: swept, tapered, with aileron lines, flaps and tip tanks.
  for (const dir of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, dir * 330, 0);
    wing.addColorStop(0, body); wing.addColorStop(1, shade);
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(dir * 26, -34);
    ctx.lineTo(dir * 322, 26 + (f.roll * dir > 0 ? 6 : -2));
    ctx.lineTo(dir * 330, 48);
    ctx.lineTo(dir * 30, 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(34,48,60,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // Stripe + aileron hinge + flap (drops when flaps are set).
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(dir * 238, 8); ctx.lineTo(dir * 322, 26); ctx.lineTo(dir * 330, 48); ctx.lineTo(dir * 244, 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(34,48,60,0.45)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(dir * 120, 22); ctx.lineTo(dir * 300, 42); ctx.stroke();
    if (f.flaps) {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(dir * 44, 34); ctx.lineTo(dir * 150, 30); ctx.lineTo(dir * 150, 52); ctx.lineTo(dir * 44, 56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Tip tank + nav light (red left, green right, strobing at night).
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(dir * 330, 38, 15, 10, dir * 0.2, 0, 7); ctx.fill();
    const strobe = !night || Math.sin(time * 6) > 0.55;
    ctx.fillStyle = dir < 0 ? '#ff4757' : '#2ed573';
    if (strobe) { ctx.beginPath(); ctx.arc(dir * 342, 36, 6, 0, 7); ctx.fill(); }
    if (night) {
      ctx.fillStyle = dir < 0 ? 'rgba(255,71,87,0.25)' : 'rgba(46,213,115,0.25)';
      ctx.beginPath(); ctx.arc(dir * 342, 36, 20, 0, 7); ctx.fill();
    }
  }

  // Fuselage from tail (near, large) to cowling (far, small): perspective stack.
  const fus = ctx.createLinearGradient(-46, 0, 46, 0);
  fus.addColorStop(0, shade); fus.addColorStop(0.5, body); fus.addColorStop(1, shade);
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-17, 118);            // tail cone bottom-left
  ctx.quadraticCurveTo(-44, 30, -38, -22);
  ctx.quadraticCurveTo(-30, -74, -13, -96);  // cowling left
  ctx.lineTo(13, -96);
  ctx.quadraticCurveTo(30, -74, 38, -22);
  ctx.quadraticCurveTo(44, 30, 17, 118);
  ctx.quadraticCurveTo(0, 130, -17, 118);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,60,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  // Courier stripe along the spine + cargo pod.
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(-8, 116); ctx.quadraticCurveTo(-13, 0, -7, -88); ctx.lineTo(7, -88);
  ctx.quadraticCurveTo(13, 0, 8, 116); ctx.quadraticCurveTo(0, 124, -8, 116);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(34,48,60,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 62, 30, 44, 0, 0, 7); ctx.fill();

  // Canopy glass with sky reflection and pilot silhouette.
  const glass = ctx.createLinearGradient(0, -86, 0, -8);
  glass.addColorStop(0, night ? '#9fd8ff' : '#cfeeff');
  glass.addColorStop(0.55, night ? '#2c5d84' : '#5aa7cf');
  glass.addColorStop(1, '#1d3d55');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-21, -6);
  ctx.quadraticCurveTo(-24, -62, 0, -84);
  ctx.quadraticCurveTo(24, -62, 21, -6);
  ctx.quadraticCurveTo(0, 8, -21, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-8, -58, 6, 20, 0.35, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(18,28,38,0.8)';
  ctx.beginPath(); ctx.arc(0, -34, 10, 0, 7); ctx.fill(); // helmet
  ctx.fillRect(-13, -26, 26, 20);                          // shoulders

  // Tail: vertical fin with K-9 flash, horizontal stabilisers, rudder line.
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(-5, 118); ctx.lineTo(-4, 34); ctx.quadraticCurveTo(0, 16, 7, 30);
  ctx.lineTo(10, 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(2, 82); ctx.rotate(-Math.PI / 2); ctx.fillText('K-9', 0, 8); ctx.restore();
  for (const dir of [-1, 1]) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(dir * 12, 96); ctx.lineTo(dir * 118, 122); ctx.lineTo(dir * 122, 140); ctx.lineTo(dir * 14, 126);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(34,48,60,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(dir * 92, 114); ctx.lineTo(dir * 118, 122); ctx.lineTo(dir * 122, 140); ctx.lineTo(dir * 96, 132);
    ctx.closePath(); ctx.fill();
  }

  // Landing gear: legs, spats and wheels when down.
  if (f.gear) {
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = dark; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(dir * 52, 30); ctx.lineTo(dir * 66, 92); ctx.stroke();
      ctx.fillStyle = '#141c24';
      ctx.beginPath(); ctx.ellipse(dir * 68, 104, 13, 19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8fa5b3';
      ctx.beginPath(); ctx.arc(dir * 68, 104, 6, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = dark; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -34); ctx.stroke();
    ctx.fillStyle = '#141c24';
    ctx.beginPath(); ctx.ellipse(0, -26, 9, 14, 0, 0, 7); ctx.fill();
  }
  // Landing-light beam at night (gear down), pooling ahead of the cowling.
  if (night && f.gear) {
    const beam = ctx.createRadialGradient(0, -96, 4, 0, -330, 260);
    beam.addColorStop(0, 'rgba(255,240,190,0.5)');
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-12, -96); ctx.lineTo(12, -96); ctx.lineTo(150, -380); ctx.lineTo(-150, -380);
    ctx.closePath(); ctx.fill();
  }
  // Damage smoke: a hurt or overheating engine trails grey, then black.
  const smoke = f.hull < 55 || (f.temp || 0) > 112;
  if (smoke && !f.onGround) {
    for (let i = 0; i < 7; i++) {
      const t = ((time * 1.7 + i / 7) % 1);
      const sx = Math.sin(time * 3 + i * 2.1) * 14 * t, sy = 40 + t * 230;
      ctx.globalAlpha = (1 - t) * (f.hull < 30 ? 0.5 : 0.32);
      ctx.fillStyle = f.hull < 30 ? '#22262c' : '#5a646e';
      ctx.beginPath(); ctx.arc(sx, sy, 12 + t * 42, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Exhaust shimmer + boost flame.
  if (f.boost) {
    const flame = ctx.createRadialGradient(0, 126, 2, 0, 168, 52);
    flame.addColorStop(0, 'rgba(255,214,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,122,54,0.65)');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(0, 152, 20, 44 + Math.sin(time * 40) * 7, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Cockpit: glareshield, six lit gauges, yoke that moves with the stick.
export function drawCockpit(ctx, W, H, f, mission, time) {
  const panelY = H * 0.74;
  ctx.fillStyle = '#10161f';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, panelY + 30);
  ctx.quadraticCurveTo(W / 2, panelY - 46, W, panelY + 30);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a2431';
  ctx.fillRect(0, panelY + 26, W, 5);
  // Windscreen posts.
  ctx.strokeStyle = 'rgba(10,16,24,0.9)'; ctx.lineWidth = Math.max(10, W * 0.014);
  ctx.beginPath(); ctx.moveTo(W * 0.06, H * 0.74); ctx.lineTo(W * 0.2, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.94, H * 0.74); ctx.lineTo(W * 0.8, 0); ctx.stroke();

  const gauges = [
    ['KT', f.speed, 220], ['ALT', (f.alt % 1000) / 10, 100], ['HDG', f.heading / 3.6, 100],
    ['VSI', 50 + clamp(f.vsi / 40, -48, 48), 100], ['FUEL', f.fuel, 100], ['HULL', f.hull, 100],
  ];
  const gw = Math.min(W * 0.105, 132), gap = gw * 1.22;
  const x0 = W / 2 - gap * 2.5;
  gauges.forEach(([label, val, max], i) => {
    const gx = x0 + i * gap, gy = panelY + H * 0.105, r = gw * 0.44;
    ctx.fillStyle = '#060b12'; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = mission.accent; ctx.lineWidth = 2.4; ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t / 10 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(220,240,255,0.75)'; ctx.lineWidth = t % 5 ? 1.4 : 2.6;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(val / max, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#eaf6ff'; ctx.font = `800 ${Math.max(11, r * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(label, gx, gy + r * 0.62);
  });
  // Yoke.
  const yx = W / 2, yy = H * 0.965;
  ctx.save(); ctx.translate(yx, yy); ctx.rotate(f.roll * Math.PI / 180 * 0.55);
  ctx.strokeStyle = '#2b3947'; ctx.lineWidth = Math.max(9, W * 0.01); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.085, 0); ctx.quadraticCurveTo(0, -H * 0.045, W * 0.085, 0); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = mission.accent;
  ctx.beginPath(); ctx.arc(yx, yy - H * 0.012, Math.max(7, W * 0.008), 0, 7); ctx.fill();
  void time;
}
