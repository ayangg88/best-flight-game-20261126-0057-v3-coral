// The glass HUD: altitude, airspeed, heading compass strip, fuel, throttle,
// target counter, timer and score — always legible over bright water. The
// HUD is DOM; the lit dials live in instruments.js. Menus (title / pause /
// end) are DOM overlays the game loop shows and hides.
import { formatTime } from './missions.js';

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export class Hud {
  constructor(root) {
    this.root = root;
    this.el = {};
    for (const id of ['alt', 'spd', 'hdg', 'fuel', 'fuelBar', 'thr', 'thrBar', 'timer', 'score', 'target', 'targetBar', 'msg', 'warn', 'stall']) {
      this.el[id] = root.querySelector(`#hud-${id}`);
    }
    this.msgTimer = null;
  }

  update(state, mission, missionInfo, score, view) {
    const hdg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
    const knots = Math.round(state.speed * 1.94);
    this.el.alt.textContent = `${Math.max(0, Math.round(state.y))} m`;
    this.el.spd.textContent = `${knots} kt`;
    const point = COMPASS_POINTS[Math.round(hdg / 45) % 8];
    this.el.hdg.textContent = `${String(Math.round(hdg)).padStart(3, '0')}° ${point}`;
    this.el.fuel.textContent = `${Math.round(state.fuel)}%`;
    this.el.fuelBar.style.width = `${Math.max(0, state.fuel)}%`;
    this.el.fuelBar.classList.toggle('low', state.fuel < 20);
    this.el.thr.textContent = `${Math.round(state.throttle * 100)}%`;
    this.el.thrBar.style.width = `${state.throttle * 100}%`;
    this.el.timer.textContent = formatTime(mission.elapsed);
    this.el.score.textContent = String(score);
    const total = mission.targets.length;
    this.el.target.textContent = `${mission.done}/${total}`;
    this.el.targetBar.style.width = `${(mission.done / total) * 100}%`;
    if (missionInfo) {
      const arrow = missionInfo.rel > 0.6 ? '⟶' : missionInfo.rel < -0.6 ? '⟵' : '▲';
      this.el.target.parentElement.querySelector('.hud-label').textContent =
        `TARGET · ${missionInfo.name} · ${Math.round(missionInfo.dist)}m ${arrow}`;
    }
    // Stall warning: slow and airborne.
    const stalled = !state.onWater && state.speed < 17;
    this.el.stall.classList.toggle('show', stalled);
    // Fuel warning.
    this.el.warn.classList.toggle('show', state.fuel < 15 && state.fuel > 0);
    this.el.warn.textContent = state.fuel <= 0 ? '⛽ FUEL EMPTY — GLIDING' : '⛽ LOW FUEL — REFUEL AT CORAL CAY DOCK';
    this.root.classList.toggle('cockpit', view === 'cockpit');
    document.body.classList.toggle('cockpit', view === 'cockpit');
  }

  // Toast message in the middle of the screen; fades after a few seconds.
  message(text, ms = 3200) {
    this.el.msg.textContent = text;
    this.el.msg.classList.add('show');
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.el.msg.classList.remove('show'), ms);
  }
}

// --- Overlays ---------------------------------------------------------------
export function showOverlay(id) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.remove('show');
  const el = document.getElementById(id);
  if (el) el.classList.add('show');
}
export function hideOverlays() {
  for (const o of document.querySelectorAll('.overlay')) o.classList.remove('show');
}
