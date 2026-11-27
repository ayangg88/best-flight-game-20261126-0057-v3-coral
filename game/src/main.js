// Coral Lagoon Air Taxi — entry point. Boots Three.js, owns the game loop,
// input, cameras, mission switching and the title / pause / end overlays.
// The flight model itself lives in flight.js (pure, headless-testable) and
// the missions in missions.js.
import * as THREE from 'three';
import { WORLD, PLANE, MISSIONS, clamp, angleDelta } from './config.js';
import { createFlightState, stepFlight, headingDegrees } from './flight.js';
import { createMission, updateMission, currentTarget, targetInfo, atHomeDock, formatTime } from './missions.js';
import { buildWorld } from './world.js';
import { buildFloatplane } from './plane.js';
import { Particles } from './particles.js';
import { SoundBoard } from './audio.js';
import { Instruments } from './instruments.js';
import { Hud, showOverlay, hideOverlays } from './hud.js';
import { parseShot, applyShotPose, SHOT_POSES } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 5000);

const world = buildWorld(scene);
const { group: planeGroup, propeller } = buildFloatplane();
scene.add(planeGroup);
const particles = new Particles(scene);
const sound = new SoundBoard();
const instruments = new Instruments(document.getElementById('dials'));
const hud = new Hud(document.getElementById('hud'));

// --- Game state ---------------------------------------------------------------
let state = createFlightState();
let mission = createMission('hopper');
let score = 0;
let view = 'chase'; // 'chase' | 'cockpit'
let phase = 'title'; // 'title' | 'playing' | 'paused' | 'crashed' | 'done'
let elapsed = 0; // world time for animation
let bestSprint = Number(localStorage.getItem('coral-lagoon-best-sprint') || 0);
let lastRingIndex = -1;
let dockedAtHome = false;
let refuelNoteShown = false;

const input = {
  throttleUp: false, throttleDown: false,
  pitchUp: false, pitchDown: false,
  bankLeft: false, bankRight: false,
  rudderLeft: false, rudderRight: false,
  brake: false,
};

const { shot, seed } = parseShot(location.search);
const shotMode = shot > 0;

// --- Mission switching ---------------------------------------------------------
function setMission(id) {
  mission = createMission(id);
  world.setMission(id);
  world.setCurrentRing(0);
  lastRingIndex = -1;
  document.querySelectorAll('.mission-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mission === id);
  });
  document.getElementById('mission-title').textContent = MISSIONS[id].title;
  document.getElementById('mission-goal').textContent = MISSIONS[id].goal;
}

// --- Camera ----------------------------------------------------------------------
const camPos = new THREE.Vector3(0, 8, 30);
const camTarget = new THREE.Vector3();
function updateCamera(dt) {
  const heading = state.heading;
  if (view === 'cockpit') {
    // Pilot's seat: just behind the windshield, looking over the nose.
    const px = state.x + Math.sin(heading) * 1.2;
    const pz = state.z - Math.cos(heading) * 1.2;
    camera.position.set(px, state.y + 1.9, pz);
    const lookX = state.x + Math.sin(heading) * 60 + Math.sin(heading + state.bank * 0.4) * 4;
    const lookZ = state.z - Math.cos(heading) * 60;
    camera.lookAt(lookX, state.y + 1.2 + state.pitch * 30, lookZ);
    camera.rotation.z = -state.bank * 0.35;
  } else {
    // Chase: smooth follow behind and above, never snapping. Offset a little
    // to the side so the plane shows a three-quarter rear view, not a flat one.
    const dist = 15 + state.speed * 0.06;
    const height = 5 + state.speed * 0.03;
    const rx = Math.cos(heading), rz = Math.sin(heading); // right vector
    const tx = state.x - Math.sin(heading) * dist + rx * 3.5;
    const tz = state.z + Math.cos(heading) * dist + rz * 3.5;
    const ty = state.y + height;
    if (shotMode) {
      // Screenshot poses must frame exactly, whatever the frame rate is.
      camPos.set(tx, ty, tz);
    } else {
      const k = 1 - Math.pow(0.0015, dt);
      camPos.lerp(new THREE.Vector3(tx, ty, tz), k);
    }
    camera.position.copy(camPos);
    camTarget.set(
      state.x + Math.sin(heading) * 18,
      state.y + 1.5 + state.vy * 0.4,
      state.z - Math.cos(heading) * 18,
    );
    camera.lookAt(camTarget);
  }
  // Keep the plane mesh in sync with the flight state.
  planeGroup.position.set(state.x, state.y + (state.onWater ? 0.4 : 0), state.z);
  planeGroup.rotation.set(0, 0, 0);
  planeGroup.rotateY(heading);
  planeGroup.rotateX(-state.pitch);
  planeGroup.rotateZ(state.bank);
  planeGroup.visible = view !== 'cockpit';
  propeller.rotation.z += dt * (4 + state.throttle * 55);
}

// --- Flight events -----------------------------------------------------------------
function handleFlightEvents() {
  for (const ev of state.events) {
    if (ev.type === 'takeoff') {
      hud.message('🛫 Off the water — gear up, enjoy the lagoon!');
      sound.chime();
      particles.splash(state.x, 0.5, state.z, 26);
    } else if (ev.type === 'landed') {
      hud.message(ev.smooth ? '💦 Smooth touchdown — passengers applaud! (+120)' : '💦 Down on the floats.');
      if (ev.smooth) score += 120;
      sound.splash();
      particles.splash(state.x, 0.5, state.z, 30);
    } else if (ev.type === 'crashed') {
      phase = 'crashed';
      sound.thud();
      particles.splash(state.x, 0.5, state.z, 60);
      document.getElementById('end-title').textContent = 'Splashdown!';
      document.getElementById('end-text').textContent = ev.reason;
      document.getElementById('end-score').textContent = `Score ${score} · ${mission.done}/${mission.targets.length} targets`;
      showOverlay('end-overlay');
    } else if (ev.type === 'fuelEmpty') {
      hud.message('⛽ Fuel empty — gliding. Find the Coral Cay dock!');
    } else if (ev.type === 'edge') {
      hud.message('🧭 Turning back — the lagoon ends here.');
    }
  }
}

function handleMissionEvents(result) {
  for (const ev of result.events) {
    if (ev.type === 'dock') {
      score += 0; // scoreDelta already applied by caller
      hud.message(`🧳 Passengers aboard at ${ev.name}!${ev.smooth ? ' Smooth flying bonus!' : ''}`);
      sound.dock();
      world.setRingDone(mission.done - 1);
      world.setCurrentRing(mission.done);
      particles.burst(state.x, state.y + 6, state.z);
    } else if (ev.type === 'photo') {
      hud.message(`📸 Reef photographed: ${ev.name}`);
      sound.chime();
      world.setRingDone(mission.done - 1);
      world.setCurrentRing(mission.done);
    } else if (ev.type === 'ring') {
      hud.message(`⭕ Ring ${ev.index} — keep it low and fast!`);
      sound.chime();
      world.setRingDone(mission.done - 1);
      world.setCurrentRing(mission.done);
    } else if (ev.type === 'complete') {
      phase = 'done';
      sound.jingle();
      particles.burst(state.x, state.y + 8, state.z);
      document.getElementById('end-title').textContent = 'Mission complete!';
      let text = ev.title;
      if (mission.id === 'sprint' && ev.time) {
        const isBest = !bestSprint || ev.time < bestSprint;
        if (isBest) {
          bestSprint = ev.time;
          localStorage.setItem('coral-lagoon-best-sprint', String(ev.time));
          text += ' 🏆 New best time!';
        } else {
          text += ` Best: ${formatTime(bestSprint)}`;
        }
      }
      document.getElementById('end-text').textContent = text;
      document.getElementById('end-score').textContent = `Score ${score} · ${mission.title}`;
      showOverlay('end-overlay');
    }
  }
}

// --- Input -------------------------------------------------------------------------
const KEYMAP = {
  KeyW: 'throttleUp', ArrowUp: 'pitchUp', ArrowDown: 'pitchDown',
  ArrowLeft: 'bankLeft', ArrowRight: 'bankRight',
  KeyA: 'rudderLeft', KeyD: 'rudderRight', Space: 'brake',
};
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyS') input.throttleDown = true;
  if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyV' && phase === 'playing') {
    view = view === 'chase' ? 'cockpit' : 'chase';
    hud.message(view === 'cockpit' ? '🪟 Cockpit view' : '✈️ Chase view');
  }
  if (e.code === 'KeyP') togglePause();
  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    hud.message(muted ? '🔇 Sound off' : '🔊 Sound on');
  }
  if (e.code === 'KeyR') restart();
  if (e.code === 'Enter' && phase === 'title') startGame();
  sound.ensure();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyS') input.throttleDown = false;
  if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
});
canvas.addEventListener('pointerdown', () => sound.ensure());

function togglePause() {
  if (phase === 'playing') {
    phase = 'paused';
    showOverlay('pause-overlay');
  } else if (phase === 'paused') {
    phase = 'playing';
    hideOverlays();
  }
}

function restart() {
  state = createFlightState();
  score = 0;
  const id = mission.id;
  setMission(id);
  if (phase !== 'title') {
    phase = 'playing';
    hideOverlays();
  }
  hud.message(`${MISSIONS[id].title} — ${MISSIONS[id].goal}`);
}

function startGame() {
  sound.ensure();
  phase = 'playing';
  hideOverlays();
  hud.message(`${mission.title} — ${mission.goal}`);
}

// --- Buttons -------------------------------------------------------------------------
document.querySelectorAll('.mission-btn').forEach((b) => {
  b.addEventListener('click', () => {
    sound.ensure();
    setMission(b.dataset.mission);
    if (phase === 'title') startGame();
  });
});
document.getElementById('play-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('again-btn').addEventListener('click', restart);
document.getElementById('menu-btn').addEventListener('click', () => {
  phase = 'title';
  state = createFlightState();
  score = 0;
  setMission(mission.id);
  showOverlay('title-overlay');
});
document.getElementById('pause-menu-btn').addEventListener('click', () => {
  phase = 'title';
  state = createFlightState();
  score = 0;
  setMission(mission.id);
  showOverlay('title-overlay');
});
document.getElementById('how-btn').addEventListener('click', () => {
  document.getElementById('how-panel').classList.toggle('show');
});

// --- Resize ------------------------------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const panel = document.getElementById('instrument-panel');
  instruments.resize(Math.min(w * 0.92, 760), 132);
  panel.style.left = `${(w - Math.min(w * 0.92, 760)) / 2}px`;
}
window.addEventListener('resize', resize);
resize();

// --- Main loop -----------------------------------------------------------------------------
const clock = new THREE.Clock();
let shotReadyFired = false;
let gustPhase = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  gustPhase += dt;
  const gust = Math.sin(gustPhase * 0.9) * 0.6 + Math.sin(gustPhase * 2.3) * 0.3;

  if (phase === 'playing' || shotMode) {
    const env = { windX: WORLD.wind.x, windZ: WORLD.wind.z, gust: shotMode ? 0 : gust };
    stepFlight(state, input, env, dt);
    handleFlightEvents();
    if (!state.crashed) {
      const result = updateMission(mission, state, dt);
      score += result.scoreDelta;
      handleMissionEvents(result);
    }
    // Refuel at the home dock.
    const home = atHomeDock(state);
    if (home && state.fuel < PLANE.fuelCapacity) {
      state.fuel = Math.min(PLANE.fuelCapacity, state.fuel + PLANE.refuelRate * dt);
      if (!refuelNoteShown) {
        hud.message('⛽ Refuelling at Coral Cay…');
        refuelNoteShown = true;
      }
      if (state.fuel >= PLANE.fuelCapacity && dockedAtHome) {
        hud.message('⛽ Tanks full — have a great flight!');
        dockedAtHome = false;
      }
      dockedAtHome = true;
    } else {
      dockedAtHome = false;
      if (!home) refuelNoteShown = false;
    }
    // Spray while planing on the water.
    if (state.onWater && state.speed > 8) {
      const count = shotMode ? Math.max(2, Math.round(80 * dt)) : (state.speed > 22 ? 3 : 1);
      particles.spray(state.x, 0.4, state.z, state.heading, state.speed, count);
    }
    sound.update(state.throttle, state.speed, state.onWater);
  }

  world.update(dt, elapsed);
  particles.update(dt);
  updateCamera(dt);

  // HUD + instruments.
  const info = currentTarget(mission) ? targetInfo(mission, state) : null;
  hud.update(state, mission, info, score, view);
  if (view === 'cockpit') instruments.draw(state, headingDegrees(state));

  renderer.render(scene, camera);

  if (shotMode && !shotReadyFired) {
    shotReadyFired = true;
    window.__shotReady = true;
  }
  window.__gameReady = true;
}

// --- Boot -----------------------------------------------------------------------------------
setMission(shotMode ? SHOT_POSES[shot].mission : 'hopper');
document.getElementById('best-sprint').textContent = bestSprint
  ? `Best sprint: ${formatTime(bestSprint)}`
  : 'Best sprint: —';

if (shotMode) {
  // Screenshot pose: place the plane, pick the camera, hide the menus, and
  // run the world as if mid-flight so spray and rings are visible.
  view = applyShotPose(SHOT_POSES[shot], state);
  phase = 'playing';
  hideOverlays();
  document.getElementById('hud').classList.add('shot');
  if (SHOT_POSES[shot].spray) {
    particles.splash(state.x, 0.5, state.z, 40);
    // Lay a wake trail behind the floats so the takeoff reads at any fps.
    const bx = Math.sin(state.heading), bz = -Math.cos(state.heading);
    for (let i = 0; i < 16; i++) {
      particles.spray(state.x - bx * i * 1.8, 0.4, state.z - bz * i * 1.8, state.heading, state.speed, 1);
    }
  }
  // Pre-roll a few frames so clouds, spray and the ring pulse settle.
  for (let i = 0; i < 3; i++) {
    const env = { windX: WORLD.wind.x, windZ: WORLD.wind.z, gust: 0 };
    stepFlight(state, { ...input }, env, 0.016);
  }
  world.update(0.016, 12);
  particles.update(0.1);
} else {
  showOverlay('title-overlay');
}

// Debug handle for headless verification (harmless in play).
window.__game = {
  get state() { return state; },
  get mission() { return mission; },
  get phase() { return phase; },
  get score() { return score; },
  get view() { return view; },
};

// Start the chase camera behind the plane so the first frame is framed.
camPos.set(state.x - Math.sin(state.heading) * 16, state.y + 5, state.z + Math.cos(state.heading) * 16);

animate();
