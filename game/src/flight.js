// Pure flight model for the Coral Lagoon floatplane — no Three.js, no DOM,
// so it can be unit-tested headlessly in Node. Units: metres, seconds, radians.
// Heading 0 = north (-Z), positive heading turns clockwise (toward +X).
import { PLANE, WORLD, clamp, angleDelta } from './config.js';

export function createFlightState() {
  return {
    // Position and attitude — afloat on the water north of Coral Cay, nose
    // toward the home dock (84 m ahead), open lagoon beyond it.
    x: WORLD.homeDock.x, y: WORLD.waterY, z: WORLD.homeDock.z - 200,
    heading: 0, // facing north, toward the home dock
    pitch: 0, bank: 0,
    speed: 0, // forward airspeed along the nose
    throttle: 0,
    // Vertical motion
    vy: 0,
    onWater: true,
    airborne: false,
    // Resources and health
    fuel: PLANE.fuelCapacity,
    crashed: false,
    crashReason: '',
    // Smooth-flying bookkeeping (passenger comfort)
    smoothScore: 0, // accumulates while flying gently
    roughEvents: 0,
    maxBankSeen: 0,
    // Events raised by this step; the game loop drains them.
    events: [],
  };
}

// input: { throttleUp, throttleDown, pitchUp, pitchDown, bankLeft, bankRight,
//          rudderLeft, rudderRight, brake } — all booleans.
// env: { windX, windZ, gust } — wind in m/s, gust a small extra pitch wobble.
// Returns the same state object, mutated, with state.events filled.
export function stepFlight(state, input, env, dt) {
  state.events.length = 0;
  if (state.crashed) return state;
  const P = PLANE;

  // --- Throttle -----------------------------------------------------------
  if (input.throttleUp) state.throttle = clamp(state.throttle + 0.55 * dt, 0, 1);
  if (input.throttleDown) state.throttle = clamp(state.throttle - 0.55 * dt, 0, 1);

  // --- Speed: propeller thrust falls off with airspeed, drag grows with it --
  // Thrust at rest is modest so a takeoff run takes a few seconds; in the air
  // full throttle settles near 41 m/s, cruise near 30–38 at part throttle.
  const thrust = state.throttle * 18 * Math.max(0, 1 - state.speed / 75);
  const drag = 0.0038 * state.speed * state.speed + (input.brake ? 14 : 0);
  let accel = thrust - drag;
  // Gravity trades altitude for speed when pitched down (and the reverse).
  accel += -Math.sin(state.pitch) * WORLD.gravity * 0.8;
  if (state.onWater) accel -= 2 + 0.08 * state.speed; // planing drag on the floats
  if (state.onWater && state.speed < 2) accel -= 3; // water drag at rest
  state.speed = clamp(state.speed + accel * dt, 0, P.maxSpeed + 12);

  // --- Pitch and bank ------------------------------------------------------
  const authority = clamp(state.speed / 18, 0.15, 1); // controls bite with speed
  const pitchRate = 0.6 * authority;
  const bankRate = 1.5 * authority;
  if (input.pitchUp) state.pitch = clamp(state.pitch + pitchRate * dt, -0.5, 0.45);
  if (input.pitchDown) state.pitch = clamp(state.pitch - pitchRate * dt, -0.5, 0.45);
  if (!input.pitchUp && !input.pitchDown) state.pitch *= Math.pow(0.6, dt); // ease back slowly, so a descent can be held
  if (input.bankLeft) state.bank = clamp(state.bank + bankRate * dt, -1.0, 1.0);
  if (input.bankRight) state.bank = clamp(state.bank - bankRate * dt, -1.0, 1.0);
  if (!input.bankLeft && !input.bankRight) state.bank *= Math.pow(0.12, dt);
  state.maxBankSeen = Math.max(state.maxBankSeen, Math.abs(state.bank));

  // --- Rudder: gentle yaw plus a touch of coordinated bank -----------------
  if (input.rudderLeft) {
    state.heading -= 0.35 * authority * dt;
    state.bank = clamp(state.bank + 0.25 * dt, -1.0, 1.0);
  }
  if (input.rudderRight) {
    state.heading += 0.35 * authority * dt;
    state.bank = clamp(state.bank - 0.25 * dt, -1.0, 1.0);
  }

  // --- Turning: banked lift turns the nose ---------------------------------
  if (state.speed > 4) {
    const turn = (WORLD.gravity * Math.tan(state.bank)) / Math.max(state.speed, 8);
    state.heading += clamp(turn, -0.8, 0.8) * dt;
  }

  // --- Lift, stall and vertical speed --------------------------------------
  const liftFactor = clamp(state.speed / P.stallSpeed, 0, 1.25);
  const stalled = state.speed < P.stallSpeed && !state.onWater;
  let targetVy;
  if (state.onWater) {
    targetVy = 0;
  } else if (stalled) {
    // Stalled wing: the nose drops and the plane sinks fast.
    targetVy = -9 - (P.stallSpeed - state.speed) * 0.35;
  } else {
    targetVy = state.speed * Math.sin(state.pitch) * liftFactor;
  }
  // Gusts nudge the nose a little; they never decide a landing.
  targetVy += (env.gust || 0) * 0.4;
  state.vy += (targetVy - state.vy) * Math.min(1, 3.2 * dt);

  // --- Takeoff --------------------------------------------------------------
  if (state.onWater && state.speed > P.takeoffSpeed && state.pitch > 0.06) {
    state.onWater = false;
    state.airborne = true;
    state.y = WORLD.waterY + 0.6;
    state.events.push({ type: 'takeoff' });
  }

  // --- Integrate position ----------------------------------------------------
  const fx = Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  state.x += (fx * state.speed + env.windX) * dt;
  state.z += (fz * state.speed + env.windZ) * dt;
  if (!state.onWater) state.y += state.vy * dt;

  // --- Water contact ----------------------------------------------------------
  if (!state.onWater && state.y <= WORLD.waterY) {
    const impactVy = state.vy;
    const gentle = impactVy > -4.5 && Math.abs(state.bank) < 0.4 && state.pitch > -0.12;
    if (gentle) {
      state.y = WORLD.waterY;
      state.onWater = true;
      state.airborne = false;
      state.vy = 0;
      state.pitch = 0;
      state.events.push({ type: 'landed', smooth: Math.abs(impactVy) < 2.5 });
    } else {
      state.crashed = true;
      state.crashReason = impactVy <= -4.5
        ? 'You hit the lagoon too hard — the floats dug in.'
        : 'You touched down banked over — a float caught the water.';
      state.events.push({ type: 'crashed', reason: state.crashReason });
    }
  }
  if (state.onWater) {
    state.y = WORLD.waterY;
    // Taxiing bleeds speed; braking on the water stops the plane fast.
    if (state.throttle < 0.08) state.speed = Math.max(0, state.speed - 6 * dt);
  }

  // --- Fuel -------------------------------------------------------------------
  const burn = P.fuelBurnIdle + state.throttle * P.fuelBurnCruise;
  state.fuel = Math.max(0, state.fuel - burn * dt);
  if (state.fuel <= 0 && state.throttle > 0) {
    state.throttle = 0;
    state.events.push({ type: 'fuelEmpty' });
  }

  // --- Passenger comfort: gentle flying banks smooth score ---------------------
  if (state.airborne && !stalled) {
    const gentleNow = Math.abs(state.bank) < 0.35 && Math.abs(state.pitch) < 0.22;
    if (gentleNow) state.smoothScore += dt;
    else if (Math.abs(state.bank) > 0.75) state.roughEvents += dt;
  }

  // --- Stay inside the lagoon --------------------------------------------------
  const R = WORLD.size / 2 - 60;
  const d = Math.hypot(state.x, state.z);
  if (d > R) {
    // Soft wall: nudge the nose back toward the lagoon instead of a hard stop.
    const want = Math.atan2(state.x, -state.z);
    state.heading += angleDelta(state.heading, want) * Math.min(1, 1.5 * dt);
    state.events.push({ type: 'edge' });
  }
  return state;
}

// Heading in degrees, 0-360, compass style (0 = north).
export function headingDegrees(state) {
  return ((state.heading * 180) / Math.PI % 360 + 360) % 360;
}
