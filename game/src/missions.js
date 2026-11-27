// Mission logic for Coral Lagoon Air Taxi — one job per mission, all pure
// functions over the flight state. The game loop calls updateMission each
// frame; it returns events the HUD and audio react to.
import { ISLETS, REEFS, SPRINT_RINGS, SCORE, dockPosition, dist2d, clamp } from './config.js';
export function createMission(missionId) {
  if (missionId === 'hopper') {
    // Visit every islet except home, in any order. Targets are the floating
    // docks themselves, so the HUD distance points at the landing spot.
    return {
      id: 'hopper',
      title: 'Island Hopper',
      targets: ISLETS.filter((i) => !i.home).map((i) => {
        const d = dockPosition(i);
        return { name: i.name, x: d.x, z: d.z, done: false };
      }),
      done: 0, complete: false, elapsed: 0,
    };
  }
  if (missionId === 'survey') {
    return {
      id: 'survey',
      title: 'Reef Survey',
      targets: REEFS.map((r) => ({ name: r.name, x: r.x, z: r.z, y: 34, done: false })),
      done: 0, complete: false, elapsed: 0,
    };
  }
  // sprint
  return {
    id: 'sprint',
    title: 'Lagoon Sprint',
    targets: SPRINT_RINGS.map((r, i) => ({
      name: `Ring ${i + 1}`, x: r.x, z: r.z, y: r.y, done: false,
    })),
    done: 0, complete: false, elapsed: 0, started: false,
  };
}

// The current target the pilot should fly toward (first unfinished one).
export function currentTarget(mission) {
  return mission.targets.find((t) => !t.done) || null;
}

// Distance and relative bearing to the current target, for the HUD arrow.
export function targetInfo(mission, state) {
  const t = currentTarget(mission);
  if (!t) return null;
  const dx = t.x - state.x;
  const dz = t.z - state.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, -dz);
  let rel = ((bearing - state.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  return { name: t.name, dist, rel, bearing };
}

// Update one mission against the flight state. Returns { events, scoreDelta }.
// events: { type: 'dock'|'photo'|'ring'|'complete'|'smooth', ... }
export function updateMission(mission, state, dt) {
  const out = { events: [], scoreDelta: 0 };
  if (mission.complete) return out;
  mission.elapsed += dt;

  if (mission.id === 'hopper') {
    const t = currentTarget(mission);
    if (!t) return out;
    // Docked: on the water, slow, beside the islet's floating dock.
    if (state.onWater && state.speed < 3.5 && dist2d(state.x, state.z, t.x, t.z) < 40) {
      t.done = true;
      mission.done += 1;
      const smooth = state.smoothScore > 8;
      out.events.push({ type: 'dock', name: t.name, smooth });
      out.scoreDelta += SCORE.dockVisit + (smooth ? SCORE.smoothLanding : 0);
      if (mission.done >= mission.targets.length) {
        mission.complete = true;
        out.events.push({ type: 'complete', title: 'All passengers delivered!' });
        out.scoreDelta += SCORE.missionComplete;
      }
    }
    return out;
  }

  if (mission.id === 'survey') {
    const t = currentTarget(mission);
    if (!t) return out;
    // Photo ring: pass within the ring while low enough to see the reef.
    const d = Math.hypot(state.x - t.x, state.y - t.y, state.z - t.z);
    if (d < 16 && state.y < 60 && state.y > 8) {
      t.done = true;
      mission.done += 1;
      out.events.push({ type: 'photo', name: t.name });
      out.scoreDelta += SCORE.reefPhoto;
      if (mission.done >= mission.targets.length) {
        mission.complete = true;
        out.events.push({ type: 'complete', title: 'Reef survey complete!' });
        out.scoreDelta += SCORE.missionComplete;
      }
    }
    return out;
  }

  // sprint — rings in order, clock starts on the first ring.
  const t = currentTarget(mission);
  if (!t) return out;
  const d = Math.hypot(state.x - t.x, state.y - t.y, state.z - t.z);
  if (d < 15) {
    if (!mission.started) { mission.started = true; mission.elapsed = 0; }
    t.done = true;
    mission.done += 1;
    out.events.push({ type: 'ring', name: t.name, index: mission.done });
    out.scoreDelta += SCORE.sprintRing;
    if (mission.done >= mission.targets.length) {
      mission.complete = true;
      out.events.push({ type: 'complete', title: `Sprint finished in ${mission.elapsed.toFixed(1)}s!`, time: mission.elapsed });
      out.scoreDelta += SCORE.missionComplete + Math.max(0, Math.round((240 - mission.elapsed) * 2));
    }
  }
  return out;
}

// Is the plane docked at the home dock (refuelling spot)? The dock floats
// north of Coral Cay; the islet centre itself is dry sand.
export function atHomeDock(state) {
  const d = dockPosition(ISLETS[0]);
  return state.onWater && state.speed < 3.5 && dist2d(state.x, state.z, d.x, d.z) < 40;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export { clamp };
