// flight.js — the Kestrel's flight model: throttle, pitch, banked turns, stall,
// flaps, gear, wind and gusts, fuel burn, hull damage, landing and crash calls.
// Arcade-true rather than simulator-true: every control answers at every speed,
// but speed is life — slow and nose-high stalls, fast and low bends the airframe.

import { AIRCRAFT } from './config.js';
import { clamp, wrapDeg } from './rng.js';
import { terrainFt, onRunway, RUNWAY } from './world.js';

export function newFlight(mission) {
  const s = mission.start;
  return {
    x: s.x, z: s.z, alt: s.alt, heading: s.heading, speed: s.speed,
    pitch: 0, roll: 0, throttle: 0.62, vsi: 0, fuel: 100, hull: AIRCRAFT.hull,
    gear: false, flaps: false, brake: false, boost: false, stalled: false,
    onGround: false, landed: false, crashed: false, scrape: 0, time: 0,
  };
}

// input: { pitch, roll, throttleDelta, boost, brake } each -1..1 / boolean.
export function stepFlight(f, input, mission, dt, gustPhase) {
  if (f.crashed || f.landed) return [];
  const events = [];
  f.time += dt;
  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  f.boost = !!input.boost && f.fuel > 0;
  f.brake = !!input.brake;

  // Attitude: pitch and roll chase the stick, slower when slow (mushy controls).
  const authority = clamp(f.speed / 95, 0.35, 1.15);
  const targetPitch = input.pitch * 24;
  const targetRoll = input.roll * 62;
  f.pitch += clamp(targetPitch - f.pitch, -38 * authority * dt, 38 * authority * dt);
  f.roll += clamp(targetRoll - f.roll, -95 * authority * dt, 95 * authority * dt);
  if (Math.abs(input.roll) < 0.05) f.roll *= Math.pow(0.35, dt); // wings level themselves

  // Stall: below stall speed the nose drops and lift fades until speed returns.
  const stallSpeed = AIRCRAFT.stallKnots - (f.flaps ? 9 : 0);
  f.stalled = f.speed < stallSpeed && !f.onGround;
  if (f.stalled) f.pitch = Math.max(f.pitch - 26 * dt, -28);

  // Speed: thrust vs drag, gravity along the flight path, flap/gear/brake drag.
  const thrust = (f.fuel > 0 ? f.throttle * 46 + (f.boost ? 26 : 0) : 0);
  const drag = 0.0016 * f.speed * f.speed * (f.flaps ? 1.35 : 1) * (f.gear ? 1.18 : 1);
  const gravity = -Math.sin(f.pitch * Math.PI / 180) * 34;
  f.speed = clamp(f.speed + (thrust - drag + gravity) * dt, 0, AIRCRAFT.maxKnots + 30);
  if (f.onGround) {
    f.speed = Math.max(0, f.speed - (f.brake ? 26 : 5) * dt - (f.throttle < 0.1 ? 4 * dt : 0));
    if (f.throttle > 0.75 && f.speed > 62) { f.onGround = false; events.push('takeoff'); }
  }

  // Turn: bank turns the aircraft; rudder-free, coordinated, tighter when slow.
  if (!f.onGround) {
    const turnRate = Math.tan(f.roll * Math.PI / 180) * 1150 / Math.max(f.speed, 45);
    f.heading = wrapDeg(f.heading + clamp(turnRate, -26, 26) * dt);
  } else if (f.speed > 4) {
    f.heading = wrapDeg(f.heading + input.roll * 14 * dt * clamp(f.speed / 40, 0, 1));
  }

  // Climb and travel. Wind pushes the ground track; gusts shove the airframe.
  const climb = f.onGround ? 0 : Math.sin(f.pitch * Math.PI / 180) * f.speed * 1.75 *
    (f.stalled ? 0.25 : 1) - 7; // baseline sink: level flight needs a touch of nose-up
  f.vsi = climb * 60; // feet per minute for the gauge
  f.alt = clamp(f.alt + climb * dt, 0, AIRCRAFT.ceilingFt);
  const rad = f.heading * Math.PI / 180;
  const groundKt = f.speed + mission.wind * 0.35 * Math.cos(rad + 2.2);
  const ftPerSec = groundKt * 1.688;
  f.x += Math.sin(rad) * ftPerSec * dt + Math.sin(gustPhase) * mission.gust * dt * 2.2;
  f.z += Math.cos(rad) * ftPerSec * dt + Math.cos(gustPhase * 1.3) * mission.gust * dt * 1.6;
  const edge = Math.hypot(f.x, f.z);
  if (edge > 8600) { f.x *= 8600 / edge; f.z *= 8600 / edge; events.push('edge'); }

  // Fuel: cruise sips, boost gulps. An empty tank is a glider, not a game over.
  if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * (0.10 + f.throttle * 0.24 + (f.boost ? 0.55 : 0)));
  if (f.fuel <= 0 && !f._dry) { f._dry = true; events.push('dry'); }

  // Ground contact: landing, scrape or crash, judged on sink, speed and gear.
  const ground = terrainFt(f.x, f.z);
  const agl = f.alt - ground;
  f.agl = agl;
  if (agl <= 6 && !f.onGround) {
    const sink = -climb; // ft/s downward
    const gentle = sink < 14 && Math.abs(f.roll) < 16;
    if (onRunway(f.x, f.z) && f.gear && gentle && f.speed < 128) {
      f.alt = RUNWAY.elevFt + 6; f.onGround = true; f.pitch = Math.min(f.pitch, 2);
      f.touchdownSink = sink; f.touchdownSpeed = f.speed;
      events.push('touchdown');
    } else if (gentle && f.speed < 92 && agl > -30) {
      // A rough field landing: survivable, expensive in hull.
      f.alt = ground + 6; f.onGround = true; f.hull -= f.gear ? 16 : 30;
      f.touchdownSink = sink; events.push('rough');
      if (f.hull <= 0) { f.crashed = true; events.push('crash'); }
    } else {
      f.crashed = true; f.alt = Math.max(ground + 4, f.alt); events.push('crash');
    }
  }
  if (f.onGround) {
    f.alt = terrainFt(f.x, f.z) + 6;
    if (f.speed < 3 && f.throttle < 0.12) {
      f.landed = true;
      events.push(onRunway(f.x, f.z) ? 'landed-runway' : 'landed-field');
    }
  }
  // Tree-top scrape: very low over rising ground at speed costs hull and warns.
  if (!f.onGround && agl < 55 && f.speed > 120) {
    f.scrape += dt;
    if (f.scrape > 0.8) { f.scrape = 0; f.hull -= 4; events.push('scrape'); }
  } else f.scrape = Math.max(0, f.scrape - dt);
  if (f.hull <= 0 && !f.crashed) { f.crashed = true; events.push('crash'); }
  return events;
}

export function landingGrade(f) {
  const sink = f.touchdownSink ?? 99, spd = f.touchdownSpeed ?? 999;
  if (sink < 5 && spd < 86) return { label: 'GREASED IT', bonus: 1 };
  if (sink < 9 && spd < 104) return { label: 'SMOOTH', bonus: 0.65 };
  if (sink < 14) return { label: 'FIRM', bonus: 0.3 };
  return { label: 'HEAVY', bonus: 0 };
}
