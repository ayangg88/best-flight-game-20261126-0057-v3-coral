// Deterministic screenshot poses (?shot=1..4). Each pose places the plane,
// picks a mission and a camera, and freezes the weather so the frame is the
// same on every run. The game loop calls applyShotPose once, then renders;
// the screenshot script waits for window.__shotReady.
export const SHOT_POSES = {
  // 1 — Water takeoff with spray: plane planing off the Palm Point dock,
  //    reef below, gold ring ahead. Heading -0.85 points at the dock ring.
  1: {
    mission: 'hopper', view: 'chase',
    state: { x: -260, y: 0, z: -140, heading: -0.85, pitch: 0, bank: 0, speed: 22, throttle: 0.9, onWater: true, fuel: 82 },
    spray: true,
  },
  // 2 — Low over the reef toward a palm islet, survey ring ahead.
  //    Heading 2.36 points at the Staghorn Gardens photo ring.
  2: {
    mission: 'survey', view: 'chase',
    state: { x: -260, y: 26, z: -120, heading: 2.36, pitch: 0.02, bank: -0.12, speed: 42, throttle: 0.7, onWater: false, fuel: 74 },
  },
  // 3 — Dock approach: floats low over the water, palms and huts, dock ring.
  //    Heading -0.56 points at the Palm Point dock from 70 m out.
  3: {
    mission: 'hopper', view: 'chase',
    state: { x: -300, y: 12, z: -160, heading: -0.56, pitch: -0.02, bank: 0.05, speed: 30, throttle: 0.45, onWater: false, fuel: 66 },
  },
  // 4 — Cockpit view: glowing dials, turquoise water and a ring ahead.
  //    Heading 1.14 points at sprint ring 1 from ~120 m out.
  4: {
    mission: 'sprint', view: 'cockpit',
    state: { x: -110, y: 30, z: 10, heading: 1.14, pitch: 0.0, bank: -0.05, speed: 44, throttle: 0.75, onWater: false, fuel: 58 },
  },
};

export function parseShot(search) {
  const params = new URLSearchParams(search);
  const n = Number(params.get('shot'));
  const seed = Number(params.get('seed') || 1);
  return { shot: SHOT_POSES[n] ? n : 0, seed };
}

// Apply a pose to the live flight state and return its camera mode.
export function applyShotPose(pose, state) {
  Object.assign(state, pose.state, { airborne: !pose.state.onWater, crashed: false, events: [] });
  state.vy = 0;
  return pose.view;
}
