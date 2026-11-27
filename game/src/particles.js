// Lightweight particle puffs: float spray on takeoff and landing, splash on
// a hard touchdown, and the little celebration burst on a completed mission.
// One THREE.Points cloud, recycled — no allocations while flying.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

// Soft round sprite so spray reads as water puffs, not squares.
function puffTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export class Particles {
  constructor(scene, max = 600) {
    this.max = max;
    this.positions = new Float32Array(max * 3);
    this.velocities = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, size: 1.4, transparent: true, opacity: 0.55,
      depthWrite: false, sizeAttenuation: true, map: puffTexture(),
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.rnd = mulberry32(99);
    // Park every particle far underground until it is used.
    for (let i = 0; i < max; i++) this.positions[i * 3 + 1] = -100;
  }

  spawn(x, y, z, vx, vy, vz, spread = 1) {
    const i = this.head;
    this.head = (this.head + 1) % this.max;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.velocities[i * 3] = vx + (this.rnd() - 0.5) * spread;
    this.velocities[i * 3 + 1] = vy + this.rnd() * spread;
    this.velocities[i * 3 + 2] = vz + (this.rnd() - 0.5) * spread;
    this.life[i] = 0.9 + this.rnd() * 0.6;
  }

  // Spray trailing from both floats while taxiing or taking off.
  spray(x, y, z, heading, speed, count) {
    const bx = Math.cos(heading), bz = Math.sin(heading);
    for (let n = 0; n < count; n++) {
      const side = n % 2 === 0 ? 1.35 : -1.35;
      this.spawn(
        x + bz * side, y + 0.3, z - bx * side,
        -Math.sin(heading) * speed * 0.25, 2 + this.rnd() * 3,
        Math.cos(heading) * speed * 0.25, 3,
      );
    }
  }

  // Big splash ring for a touchdown.
  splash(x, y, z, power) {
    for (let n = 0; n < Math.floor(power); n++) {
      const a = this.rnd() * Math.PI * 2;
      this.spawn(x, y + 0.4, z, Math.cos(a) * (3 + this.rnd() * 5), 3 + this.rnd() * 5, Math.sin(a) * (3 + this.rnd() * 5), 2);
    }
  }

  // Celebration burst above the plane.
  burst(x, y, z, color) {
    for (let n = 0; n < 40; n++) {
      const a = this.rnd() * Math.PI * 2;
      const b = this.rnd() * Math.PI - Math.PI / 2;
      this.spawn(x, y, z, Math.cos(a) * Math.cos(b) * 8, Math.sin(b) * 8 + 3, Math.sin(a) * Math.cos(b) * 8, 1);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i * 3 + 1] = -100;
        continue;
      }
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      this.velocities[i * 3 + 1] -= 6 * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
