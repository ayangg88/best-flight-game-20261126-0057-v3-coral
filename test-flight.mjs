// Headless test of the pure flight model (flight.js) and missions.js.
// Run: node --experimental-vm-modules test-flight.mjs  (Node 22: plain node works)
import { createFlightState, stepFlight, headingDegrees } from './game/src/flight.js';
import { createMission, updateMission, currentTarget } from './game/src/missions.js';

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log(`ok   ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
}
const env = { windX: 0, windZ: 0, gust: 0 };
const noInput = {};
const fullThrottle = { throttleUp: true };

// 1. At rest on the water, no input: stays put, stays on water.
{
  const s = createFlightState();
  for (let i = 0; i < 60; i++) stepFlight(s, noInput, env, 1 / 60);
  check('rest: on water, speed ~0', s.onWater && s.speed < 0.5 && s.y === 0);
}

// 2. Full throttle + pitch up: takes off, gains altitude, no crash.
{
  const s = createFlightState();
  let tookOff = false;
  for (let i = 0; i < 60 * 20; i++) {
    stepFlight(s, { ...fullThrottle, pitchUp: true }, env, 1 / 60);
    if (s.events.some((e) => e.type === 'takeoff')) tookOff = true;
  }
  check('takeoff: airborne after full throttle + pitch', tookOff && !s.onWater && s.y > 10);
  check('takeoff: speed above stall', s.speed > 17);
}

// 3. Stall: throttle idle in the air -> sinks and eventually crashes or lands.
{
  const s = createFlightState();
  s.onWater = false; s.airborne = true; s.y = 80; s.speed = 40; s.pitch = 0;
  let crashed = false, landed = false;
  for (let i = 0; i < 60 * 40 && !crashed && !landed; i++) {
    stepFlight(s, noInput, env, 1 / 60);
    if (s.events.some((e) => e.type === 'crashed')) crashed = true;
    if (s.events.some((e) => e.type === 'landed')) landed = true;
  }
  check('stall: idle in air ends in crash or water landing', crashed || landed);
  check('stall: speed decayed below stall', s.speed < 17 || crashed || landed);
}

// 4. Gentle water landing: descending slowly, wings level -> lands, not crash.
{
  const s = createFlightState();
  s.onWater = false; s.airborne = true; s.y = 6; s.speed = 26; s.vy = -2; s.pitch = -0.1;
  let landed = false;
  for (let i = 0; i < 60 * 10 && !landed; i++) {
    stepFlight(s, noInput, env, 1 / 60);
    if (s.events.some((e) => e.type === 'landed')) landed = true;
  }
  check('landing: gentle touchdown on floats', landed && !s.crashed && s.onWater);
}

// 5. Hard landing: steep sink -> crash.
{
  const s = createFlightState();
  s.onWater = false; s.airborne = true; s.y = 4; s.speed = 30; s.vy = -12; s.pitch = -0.3;
  let crashed = false;
  for (let i = 0; i < 60 * 5 && !crashed; i++) {
    stepFlight(s, noInput, env, 1 / 60);
    if (s.events.some((e) => e.type === 'crashed')) crashed = true;
  }
  check('landing: hard touchdown crashes', crashed);
}

// 6. Banking turns the nose.
{
  const s = createFlightState();
  s.onWater = false; s.airborne = true; s.y = 60; s.speed = 40;
  const h0 = s.heading;
  for (let i = 0; i < 60 * 5; i++) stepFlight(s, { bankLeft: true, throttleUp: true }, env, 1 / 60);
  check('turn: bank changes heading', Math.abs(headingDegrees(s) - headingDegrees({ heading: h0 })) > 5 || Math.abs(s.heading - h0) > 0.1);
}

// 7. Fuel burns and empties; refuel is a mission-level concern, fuel > 0 at start.
{
  const s = createFlightState();
  const f0 = s.fuel;
  for (let i = 0; i < 60 * 10; i++) stepFlight(s, fullThrottle, env, 1 / 60);
  check('fuel: burns with throttle', s.fuel < f0 && s.fuel > 0);
}

// 8. Hopper mission: docking at a target islet completes one target.
{
  const m = createMission('hopper');
  const s = createFlightState();
  const t = currentTarget(m);
  s.x = t.x; s.z = t.z; s.onWater = true; s.speed = 1; s.smoothScore = 10;
  const r = updateMission(m, s, 0.016);
  check('hopper: dock visit scores and advances', r.events.some((e) => e.type === 'dock') && m.done === 1 && r.scoreDelta >= 250);
}

// 9. Survey: passing through a ring low photographs the reef.
{
  const m = createMission('survey');
  const s = createFlightState();
  const t = currentTarget(m);
  s.x = t.x; s.y = t.y; s.z = t.z; s.onWater = false; s.airborne = true;
  const r = updateMission(m, s, 0.016);
  check('survey: ring photo scores', r.events.some((e) => e.type === 'photo') && m.done === 1);
}

// 10. Sprint: rings in order, timer runs, completes with a time.
{
  const m = createMission('sprint');
  const s = createFlightState();
  s.onWater = false; s.airborne = true;
  let last = null;
  for (const t of m.targets) {
    s.x = t.x; s.y = t.y; s.z = t.z;
    const r = updateMission(m, s, 1.5);
    last = r;
  }
  check('sprint: all 8 rings complete the mission', m.complete && last.events.some((e) => e.type === 'complete'));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
