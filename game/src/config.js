// config.js — missions, aircraft limits, palettes and scoring for Skyfall Courier.
// Three sorties with different goals, light and weather: a dawn ring course,
// a dusk canyon mail run flown low, and a night storm landing on instruments.

export const AIRCRAFT = {
  name: 'Kestrel K-9 Courier',
  stallKnots: 54,
  cruiseKnots: 118,
  maxKnots: 196,
  ceilingFt: 9800,
  fuelMinutes: 9,
  hull: 100,
};

export const MISSIONS = [
  {
    id: 'rings', key: '1', name: 'Ring Runner', time: 'DAWN', kind: 'rings',
    brief: 'Thread 8 courier rings over the vale, then land on runway 36.',
    goal: '8 rings + landing', gates: 8, wind: 4, gust: 2, rain: 0,
    start: { x: 0, alt: 1450, z: -2600, heading: 0, speed: 112 },
    sky: ['#7ec8f2', '#cfeef7', '#ffe3b3'], sun: '#fff3c4', fog: 'rgba(207,238,247,',
    accent: '#ffb703', par: 150,
  },
  {
    id: 'canyon', key: '2', name: 'Canyon Mail', time: 'DUSK', kind: 'canyon',
    brief: 'Drop mail through 6 low canyon gates. Stay under the rim, mind the walls.',
    goal: '6 low gates + landing', gates: 6, wind: 9, gust: 6, rain: 0,
    start: { x: -3400, alt: 980, z: -1800, heading: 38, speed: 108 },
    sky: ['#3b4a8f', '#e88ca0', '#ffc98a'], sun: '#ffd9a0', fog: 'rgba(232,160,150,',
    accent: '#ff7b54', par: 165,
  },
  {
    id: 'storm', key: '3', name: 'Storm Landing', time: 'NIGHT', kind: 'storm',
    brief: 'Four lit rings in rain and gusts, then put her down on the lit runway.',
    goal: '4 storm rings + landing', gates: 4, wind: 17, gust: 14, rain: 1,
    start: { x: 900, alt: 1750, z: -4200, heading: 352, speed: 116 },
    sky: ['#060d1f', '#12233f', '#27405e'], sun: '#dfe9ff', fog: 'rgba(18,35,63,',
    accent: '#7ee0ff', par: 150,
  },
];

export const SCORE = {
  gate: 400, cleanGate: 150, landing: 900, smoothLanding: 600,
  fuelPerPercent: 6, hullPerPercent: 5, parBonus: 500,
};

export const HELP = [
  ['W / S', 'throttle up / down'], ['↑ ↓', 'pitch (or mouse drag)'],
  ['← → / A D', 'bank and turn'], ['Shift', 'boost (burns fuel)'],
  ['F', 'flaps'], ['G', 'landing gear'], ['B', 'wheel brake'],
  ['C', 'chase / cockpit camera'], ['P', 'pause'], ['M', 'mute'], ['R', 'restart sortie'],
];
