// world.js — the vale: terrain height, river, canyon, runway 36, gates, town.
// One deterministic landscape every sortie shares; missions place their gates
// over it, so learning the ground is part of learning the game.

import { clamp, hash2 } from './rng.js';

export const RUNWAY = { x: 0, z: 0, length: 1500, width: 90, heading: 0, elevFt: 420 };
export const WORLD_R = 9000;

// Smooth value-noise hills, a river valley running north, a canyon to the west,
// a lake in the south-east and a flat airfield apron around the runway.
export function terrainFt(x, z) {
  const n = (sx, sz) => {
    const ix = Math.floor(x / sx), iz = Math.floor(z / sz);
    const fx = x / sx - ix, fz = z / sz - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  let h = 420 + n(2600, 2600) * 1500 + n(900, 900) * 520 + n(320, 320) * 130;
  // River valley: a meandering low ribbon east of the field.
  const riverX = 1900 + Math.sin(z / 1500) * 650;
  const rd = Math.abs(x - riverX);
  h = h * clamp(rd / 900, 0.32, 1) + 300 * clamp(1 - rd / 900, 0, 1);
  // Canyon: a deep slot west of the field with raised rims.
  const canyonX = -2900 + Math.sin(z / 1100 + 1.2) * 420;
  const cd = Math.abs(x - canyonX);
  if (cd < 1250) {
    const rim = 1750, floor = 520;
    const t = clamp(cd / 620, 0, 1);
    h = Math.max(h, rim * (1 - t * t) + floor * t * t * 0 + h * t * t);
    if (cd < 300) h = Math.min(h, floor + cd * 0.55);
  }
  // Lake basin south-east.
  const ld = Math.hypot(x - 3300, z + 3300);
  if (ld < 1500) h = Math.min(h, 330 + (ld / 1500) * 500);
  // Approach corridor: a gentle valley south of the threshold so final
  // approach is a glide, not a dive over a hill.
  if (z < 200 && z > -4300 && Math.abs(x) < 900) {
    const t = clamp((Math.abs(x) - 270) / 630, 0, 1);
    const corridor = 440 + clamp(-z / 4300, 0, 1) * 300;
    h = corridor + (h - corridor) * t * t;
  }
  // Airfield flattening around runway 36.
  const ad = Math.hypot(x / 1.6, z);
  if (ad < 1900) {
    const t = clamp((ad - 750) / 1150, 0, 1);
    h = RUNWAY.elevFt + (h - RUNWAY.elevFt) * t * t;
  }
  // Rim mountains at the edge of the world.
  const edge = Math.hypot(x, z);
  if (edge > 6800) h += (edge - 6800) * 0.85;
  return h;
}

export function isWater(x, z) {
  const riverX = 1900 + Math.sin(z / 1500) * 650;
  if (Math.abs(x - riverX) < 150) return true;
  return Math.hypot(x - 3300, z + 3300) < 1050;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 + 14 &&
    Math.abs(z - RUNWAY.z) < RUNWAY.length / 2;
}

// Gate courses per mission kind. Each gate: centre, radius, heading to fly it.
export function buildGates(mission) {
  const gates = [];
  if (mission.kind === 'rings') {
    const pts = [
      [0, 1500, -900], [650, 1650, 250], [1500, 1900, 1300], [2150, 1750, 2600],
      [1300, 2050, 3750], [150, 2250, 4450], [-1150, 2180, 3750], [-900, 2080, 2400],
    ];
    pts.forEach(([x, alt, z], i) => gates.push({ x, alt, z, r: 150, n: i + 1, done: false }));
  } else if (mission.kind === 'canyon') {
    for (let i = 0; i < 6; i++) {
      const z = -700 + i * 950;
      const x = -2900 + Math.sin(z / 1100 + 1.2) * 420;
      gates.push({ x, alt: 880 + (i % 2) * 130, z, r: 135, n: i + 1, done: false });
    }
  } else {
    const pts = [[450, 1800, -2600], [-350, 1650, -1250], [250, 1500, 150], [-150, 1250, 1350]];
    pts.forEach(([x, alt, z], i) => gates.push({ x, alt, z, r: 170, n: i + 1, done: false }));
  }
  return gates;
}

// Deterministic scenery anchors: pines on slopes, houses near the field, a tower.
export function buildScenery(seed) {
  const trees = [], houses = [];
  for (let i = 0; i < 420; i++) {
    const x = (hash2(i, seed) - 0.5) * 13000, z = (hash2(seed, i * 3) - 0.5) * 13000;
    const h = terrainFt(x, z);
    if (h > 620 && h < 2100 && !isWater(x, z) && Math.hypot(x, z) > 1300) trees.push({ x, z, h });
  }
  for (let i = 0; i < 46; i++) {
    const x = 520 + hash2(i, 7) * 900, z = -900 + hash2(9, i) * 1900;
    houses.push({ x, z, h: terrainFt(x, z), tone: hash2(i, 13) });
  }
  return { trees, houses, tower: { x: 260, z: -420, h: RUNWAY.elevFt } };
}
