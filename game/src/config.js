// config.js — missions, aircraft limits, palettes, difficulty and scoring for
// Skyfall Courier. Five sorties with different goals, light and weather: a dawn
// ring course, a dusk canyon mail run flown low, a night storm landing on
// instruments, a golden-hour lake skim over buoys, and a midday alpine climb
// riding thermals over the rim. Every sortie ends with a graded landing.

export const AIRCRAFT = {
  name: 'Kestrel K-9 Courier',
  stallKnots: 54,
  cruiseKnots: 118,
  maxKnots: 196,
  ceilingFt: 9800,
  fuelMinutes: 9,
  hull: 100,
};

// Difficulty scales wind, gusts and fuel burn, and pays a score multiplier:
// Cadet forgives, Ace pays. Cycled on the title screen with V.
export const DIFFICULTY = [
  { id: 'cadet', name: 'CADET', wind: 0.55, gust: 0.45, fuel: 0.8, score: 0.85, blurb: 'calm air, gentle scoring' },
  { id: 'pilot', name: 'PILOT', wind: 1, gust: 1, fuel: 1, score: 1, blurb: 'the vale as charted' },
  { id: 'ace', name: 'ACE', wind: 1.45, gust: 1.6, fuel: 1.18, score: 1.3, blurb: 'hard air, rich scoring' },
];

export const MISSIONS = [
  {
    id: 'rings', key: '1', name: 'Ring Runner', time: 'DAWN', kind: 'rings',
    brief: 'Thread 8 courier rings over the vale, then land on runway 36.',
    goal: '8 rings + landing', gates: 8, wind: 4, gust: 2, rain: 0,
    start: { x: 0, alt: 1450, z: -2600, heading: 0, speed: 112 },
    sky: ['#7ec8f2', '#cfeef7', '#ffe3b3'], sun: '#fff3c4', fog: 'rgba(207,238,247,',
    accent: '#ffb703', par: 150, medals: [2600, 4200, 5600],
  },
  {
    id: 'canyon', key: '2', name: 'Canyon Mail', time: 'DUSK', kind: 'canyon',
    brief: 'Drop mail through 6 low canyon gates. Stay under the rim, mind the walls.',
    goal: '6 low gates + landing', gates: 6, wind: 9, gust: 6, rain: 0,
    start: { x: -3400, alt: 980, z: -1800, heading: 38, speed: 108 },
    sky: ['#3b4a8f', '#e88ca0', '#ffc98a'], sun: '#ffd9a0', fog: 'rgba(232,160,150,',
    accent: '#ff7b54', par: 165, medals: [2200, 3600, 4800],
  },
  {
    id: 'storm', key: '3', name: 'Storm Landing', time: 'NIGHT', kind: 'storm',
    brief: 'Four lit rings in rain, gusts and lightning, then put her down on the lit runway.',
    goal: '4 storm rings + landing', gates: 4, wind: 17, gust: 14, rain: 1,
    start: { x: 900, alt: 1750, z: -4200, heading: 352, speed: 116 },
    sky: ['#060d1f', '#12233f', '#27405e'], sun: '#dfe9ff', fog: 'rgba(18,35,63,',
    accent: '#7ee0ff', par: 150, medals: [1800, 3000, 4200],
  },
  {
    id: 'lake', key: '4', name: 'Lake Skim', time: 'GOLDEN HOUR', kind: 'lake',
    brief: 'Skim 7 buoy gates over the lake and up the river. Low, fast, wet if you dip.',
    goal: '7 buoy gates + landing', gates: 7, wind: 6, gust: 4, rain: 0,
    start: { x: 2350, alt: 920, z: -4950, heading: 18, speed: 124 },
    sky: ['#5a7fd6', '#f2b880', '#ffd9a3'], sun: '#ffe9b8', fog: 'rgba(242,200,160,',
    accent: '#ffd166', par: 175, medals: [2400, 3900, 5200],
  },
  {
    id: 'alpine', key: '5', name: 'Alpine Post', time: 'MIDDAY', kind: 'alpine',
    brief: 'Climb 6 high rings over the rim on thermals, then glide home to runway 36.',
    goal: '6 alpine rings + landing', gates: 6, wind: 11, gust: 8, rain: 0,
    start: { x: -600, alt: 2650, z: -1500, heading: 8, speed: 114 },
    sky: ['#4aa3e8', '#bfe6fb', '#eaf7ff'], sun: '#ffffff', fog: 'rgba(191,230,251,',
    accent: '#4ade80', par: 230, medals: [2300, 3700, 5000],
  },
];

export const SCORE = {
  gate: 400, cleanGate: 150, comboStep: 0.25,
  landing: 900, smoothLanding: 600,
  fuelPerPercent: 6, hullPerPercent: 5, parBonus: 500,
  styleTick: 15, knifeEdge: 150, barrelRoll: 300, nearMiss: 200,
};

export const MEDAL_NAMES = ['BRONZE', 'SILVER', 'GOLD'];
export const MEDAL_COLORS = ['#d08a4e', '#cfd8de', '#ffd166'];
export function medalFor(mission, score) {
  let m = -1;
  mission.medals.forEach((t, i) => { if (score >= t) m = i; });
  return m;
}

export const HELP = [
  ['W / S', 'throttle up / down'], ['↑ ↓', 'pitch (or mouse drag)'],
  ['← → / A D', 'bank and turn'], ['Q / E', 'rudder (crab the wind)'],
  ['Shift', 'boost (burns fuel, heats engine)'], ['F', 'flaps'],
  ['G', 'landing gear'], ['B', 'wheel brake'],
  ['. / ,', 'elevator trim'], ['C', 'chase / cockpit camera'],
  ['V', 'difficulty (title)'], ['H', 'help overlay'],
  ['P', 'pause'], ['M', 'mute'], ['R', 'restart sortie'],
];

// First-flight tutorial hints, shown in order while they apply.
export const TUTORIAL = [
  'W/S throttle · arrows or mouse-drag to steer',
  'Bank with ←/→ — the turn follows the bank',
  'Thread the glowing ring: dead centre builds your combo',
  'Slow near the stall? Nose down, add power',
  'Landing: gear G, flaps F, gentle sink, brake B',
];
