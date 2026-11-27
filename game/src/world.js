// The lagoon itself: turquoise water with coral reef showing through, white
// sand islets with palms and huts, a green volcanic island, drifting clouds
// and bright midday sun. Everything is placed from a fixed seed so the world
// is identical on every load.
import * as THREE from 'three';
import { WORLD, ISLETS, REEFS, VOLCANO, PALETTE, SPRINT_RINGS, dockPosition } from './config.js';
import { mulberry32 } from './rng.js';

const SAND = 0xf7e7b8;

// Paint the lagoon floor: sand base, reef blotches over each reef patch,
// sand circles under each islet, deep teal toward the edges.
function lagoonFloorTexture() {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  const toU = (x) => ((x / WORLD.size) + 0.5) * S;
  const toV = (z) => ((z / WORLD.size) + 0.5) * S;

  ctx.fillStyle = '#f4e9c0';
  ctx.fillRect(0, 0, S, S);
  // Deep water toward the rim — kept light so the lagoon stays turquoise.
  const rim = ctx.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S * 0.72);
  rim.addColorStop(0, 'rgba(20,140,160,0)');
  rim.addColorStop(1, 'rgba(10,110,150,0.32)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, S, S);

  const rnd = mulberry32(7);
  // Sand ripples.
  ctx.strokeStyle = 'rgba(255,250,220,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * S, y = rnd() * S, r = 6 + rnd() * 26;
    ctx.beginPath();
    ctx.arc(x, y, r, rnd() * 6, rnd() * 3 + 2);
    ctx.stroke();
  }
  // Reef patches: clusters of bright coral pink / orange / purple.
  const reefColors = ['#ff8fab', '#ffb066', '#c99aff', '#ff6b8a', '#f0a0ff', '#ff9e57'];
  for (const reef of REEFS) {
    const cx = toU(reef.x), cy = toV(reef.z);
    const rr = (reef.r * 0.55 / WORLD.size) * S;
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * rr;
      ctx.fillStyle = reefColors[Math.floor(rnd() * reefColors.length)];
      ctx.globalAlpha = 0.75 + rnd() * 0.25;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + rnd() * 4.5, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Sand aprons under the islets.
  for (const isl of ISLETS) {
    const g = ctx.createRadialGradient(toU(isl.x), toV(isl.z), 4, toU(isl.x), toV(isl.z), (isl.r * 1.5 / WORLD.size) * S);
    g.addColorStop(0, 'rgba(255,246,205,0.95)');
    g.addColorStop(1, 'rgba(255,246,205,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Small white speckles that scroll slowly — sunlight glitter on the water.
function sparkleTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const rnd = mulberry32(21);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rnd() * S, rnd() * S, 0.6 + rnd() * 1.8, 0, 7);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function skyTexture() {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1f6fc4');
  g.addColorStop(0.45, '#5fb2e8');
  g.addColorStop(0.75, '#a8dcf2');
  g.addColorStop(1, '#d8f2fa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function palmTree(trunkGeo, frondGeo, trunkMat, frondMat, coconutGeo, coconutMat, rnd) {
  const palm = new THREE.Group();
  const lean = (rnd() - 0.5) * 0.35;
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 3.2;
  trunk.rotation.z = lean;
  palm.add(trunk);
  const top = new THREE.Group();
  top.position.set(lean * 6.4, 6.4, 0);
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    const a = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 1.1, 0.2, Math.sin(a) * 1.1);
    frond.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
    frond.rotation.y = -a;
    top.add(frond);
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(coconutGeo, coconutMat);
    nut.position.set((rnd() - 0.5) * 0.5, -0.35, (rnd() - 0.5) * 0.5);
    top.add(nut);
  }
  palm.add(top);
  return palm;
}

export function buildWorld(scene) {
  const rnd = mulberry32(20261127);
  const animated = { clouds: [], rings: [], smoke: [], windsock: null, sparkle: null };

  // --- Sky dome, sun and lights ---------------------------------------------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(2400, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(60, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }),
  );
  sun.position.set(700, 900, -1500);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  const sunGlow = new THREE.Mesh(
    new THREE.CircleGeometry(110, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.25, fog: false }),
  );
  sunGlow.position.copy(sun.position).multiplyScalar(0.999);
  sunGlow.lookAt(0, 0, 0);
  scene.add(sunGlow);

  scene.fog = new THREE.Fog(0xcfeef8, 700, 2300);
  const hemi = new THREE.HemisphereLight(0xbfe6ff, 0x3fae8a, 0.9);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff2d0, 1.9);
  dir.position.set(400, 700, 200);
  scene.add(dir);

  // --- Lagoon floor (sand + reef) and the clear water above it ---------------
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.size, WORLD.size),
    new THREE.MeshStandardMaterial({ map: lagoonFloorTexture(), roughness: 1, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.2;
  scene.add(floor);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.size, WORLD.size),
    new THREE.MeshPhongMaterial({
      color: 0x2fd4e8, transparent: true, opacity: 0.42,
      shininess: 120, specular: 0xaee8f0,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WORLD.waterY;
  scene.add(water);
  const sparkle = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.size, WORLD.size),
    new THREE.MeshBasicMaterial({
      map: sparkleTexture(), transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  sparkle.rotation.x = -Math.PI / 2;
  sparkle.position.y = WORLD.waterY + 0.12;
  scene.add(sparkle);
  animated.sparkle = sparkle;

  // --- Islets: sand mounds, palms, huts, docks ------------------------------
  const sandMat = new THREE.MeshStandardMaterial({ color: SAND, roughness: 1 });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 6.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 });
  const frondGeo = new THREE.ConeGeometry(0.85, 3.6, 5);
  frondGeo.scale(1, 1, 0.28);
  const frondMat = new THREE.MeshStandardMaterial({ color: PALETTE.palmGreen, roughness: 0.9 });
  const frondMat2 = new THREE.MeshStandardMaterial({ color: PALETTE.palmDark, roughness: 0.9 });
  const coconutGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
  const hutWallMat = new THREE.MeshStandardMaterial({ color: 0xf3e2c0, roughness: 1 });
  const hutRoofMat = new THREE.MeshStandardMaterial({ color: 0xc98d4b, roughness: 1 });
  const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.dockWood, roughness: 0.9 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x6f4a2c, roughness: 0.9 });

  const docks = [];
  for (const isl of ISLETS) {
    // Sand mound rising just out of the water.
    const mound = new THREE.Mesh(new THREE.SphereGeometry(isl.r, 24, 12), sandMat);
    mound.scale.set(1, 0.12, 1);
    mound.position.set(isl.x, -1, isl.z);
    scene.add(mound);
    const beach = new THREE.Mesh(new THREE.CircleGeometry(isl.r * 0.92, 24), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(isl.x, 0.35, isl.z);
    scene.add(beach);

    // Palms scattered toward the rim of the mound so they read from the water.
    for (let i = 0; i < isl.palms; i++) {
      const a = rnd() * Math.PI * 2;
      const d = isl.r * (0.45 + rnd() * 0.4);
      const palm = palmTree(trunkGeo, frondGeo, trunkMat, i % 2 ? frondMat : frondMat2, coconutGeo, coconutMat, rnd);
      palm.position.set(isl.x + Math.cos(a) * d, 0.4, isl.z + Math.sin(a) * d);
      palm.rotation.y = rnd() * Math.PI * 2;
      const s = 1.1 + rnd() * 0.6;
      palm.scale.setScalar(s);
      scene.add(palm);
    }
    // Beach huts: walls + thatch cone roof, on short stilts.
    for (let i = 0; i < isl.huts; i++) {
      const a = (i / Math.max(1, isl.huts)) * Math.PI * 2 + rnd();
      const d = isl.r * 0.3;
      const hut = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4.5), hutWallMat);
      walls.position.y = 1.9;
      hut.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 4), hutRoofMat);
      roof.position.y = 4.6;
      roof.rotation.y = Math.PI / 4;
      hut.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.15), woodDarkMat);
      door.position.set(0, 1.4, 2.3);
      hut.add(door);
      hut.position.set(isl.x + Math.cos(a) * d, 0.4, isl.z + Math.sin(a) * d);
      hut.rotation.y = rnd() * Math.PI * 2;
      scene.add(hut);
    }

    // Floating dock on the lagoon side of the islet, facing the open water.
    const { x: dx, z: dz } = dockPosition(isl);
    const dockAngle = Math.atan2(-isl.z, -isl.x);
    const dock = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 6), woodMat);
    deck.position.y = 0.35;
    dock.add(deck);
    for (let i = -2; i <= 2; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 6), woodDarkMat);
      plank.position.set(i * 3.4, 0.62, 0);
      dock.add(plank);
    }
    for (const px of [-7, 7]) {
      for (const pz of [-2.5, 2.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.4, 8), woodDarkMat);
        post.position.set(px, 0.4, pz);
        dock.add(post);
      }
    }
    // Waiting bench + a bright umbrella so the dock reads at a glance.
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3, 0.4, 1), woodDarkMat);
    bench.position.set(-4, 1.0, -1.5);
    dock.add(bench);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.2, 8), new THREE.MeshStandardMaterial({ color: PALETTE.planeCoral, roughness: 0.8 }));
    umbrella.position.set(-4, 3.4, -1.5);
    dock.add(umbrella);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), woodDarkMat);
    pole.position.set(-4, 2.2, -1.5);
    dock.add(pole);
    dock.position.set(dx, 0, dz);
    dock.rotation.y = -dockAngle + Math.PI / 2;
    scene.add(dock);
    docks.push({ name: isl.name, x: dx, z: dz, group: dock });

    // Home dock gets the fuel pump and windsock.
    if (isl.home) {
      const pump = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.2), new THREE.MeshStandardMaterial({ color: 0xd23b2e, roughness: 0.5 }));
      body.position.y = 1.5;
      pump.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 1.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
      top.position.y = 2.7;
      pump.add(top);
      pump.position.set(6, 0.6, 2);
      dock.add(pump);
      const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 8), woodDarkMat);
      sockPole.position.set(7.5, 3.5, -2.5);
      dock.add(sockPole);
      const sock = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 2.6, 10),
        new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.7, side: THREE.DoubleSide }),
      );
      sock.rotation.z = Math.PI / 2;
      sock.position.set(8.8, 6.6, -2.5);
      dock.add(sock);
      animated.windsock = sock;
    }
  }

  // --- Volcanic island on the horizon -----------------------------------------
  const volcano = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(VOLCANO.r, VOLCANO.height, 28), new THREE.MeshStandardMaterial({ color: PALETTE.volcanoGreen, roughness: 1 }));
  cone.position.y = VOLCANO.height / 2 - 4;
  volcano.add(cone);
  const rockTop = new THREE.Mesh(new THREE.ConeGeometry(VOLCANO.r * 0.32, VOLCANO.height * 0.32, 20), new THREE.MeshStandardMaterial({ color: PALETTE.volcanoRock, roughness: 1 }));
  rockTop.position.y = VOLCANO.height * 0.86;
  volcano.add(rockTop);
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(VOLCANO.r * 0.16, VOLCANO.r * 0.2, 8, 16), new THREE.MeshStandardMaterial({ color: 0x3a2f28, roughness: 1 }));
  crater.position.y = VOLCANO.height * 0.97;
  volcano.add(crater);
  // A few green hillocks around its base.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(60 + rnd() * 40, 12, 8), new THREE.MeshStandardMaterial({ color: PALETTE.volcanoGreen, roughness: 1 }));
    hill.scale.y = 0.35;
    hill.position.set(Math.cos(a) * VOLCANO.r * 0.85, 2, Math.sin(a) * VOLCANO.r * 0.85);
    volcano.add(hill);
  }
  volcano.position.set(VOLCANO.x, 0, VOLCANO.z);
  scene.add(volcano);
  // Smoke puffs rising from the crater — flat white, drifting with the wind.
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(9 + i * 2.5, 10, 8), smokeMat);
    puff.position.set(VOLCANO.x, VOLCANO.height + i * 14, VOLCANO.z);
    puff.scale.y = 0.7;
    scene.add(puff);
    animated.smoke.push(puff);
  }

  // --- Coral atolls: low reef rings breaking the surface far out ---------------
  const atollMat = new THREE.MeshStandardMaterial({ color: 0xe8c98a, roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const d = 950 + rnd() * 250;
    const atoll = new THREE.Mesh(new THREE.TorusGeometry(34 + rnd() * 22, 7, 8, 24), atollMat);
    atoll.rotation.x = Math.PI / 2;
    atoll.scale.z = 0.35;
    atoll.position.set(Math.cos(a) * d, -0.5, Math.sin(a) * d);
    scene.add(atoll);
  }

  // --- Clouds: flat bright white, so they read as clouds, not smoke ---------
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rnd() * 3);
    for (let j = 0; j < puffs; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(14 + rnd() * 16, 10, 8), cloudMat);
      s.position.set((rnd() - 0.5) * 55, (rnd() - 0.5) * 7, (rnd() - 0.5) * 22);
      s.scale.y = 0.55;
      cloud.add(s);
    }
    const a = rnd() * Math.PI * 2;
    const d = 300 + rnd() * 900;
    cloud.position.set(Math.cos(a) * d, 150 + rnd() * 90, Math.sin(a) * d);
    scene.add(cloud);
    animated.clouds.push(cloud);
  }

  // --- Target rings (rebuilt per mission) ---------------------------------------
  const ringGroup = new THREE.Group();
  scene.add(ringGroup);

  function setMission(missionId) {
    while (ringGroup.children.length) ringGroup.remove(ringGroup.children[0]);
    animated.rings = [];
    let defs = [];
    if (missionId === 'survey') {
      defs = REEFS.map((r) => ({ x: r.x, y: 34, z: r.z, radius: 13 }));
    } else if (missionId === 'sprint') {
      defs = SPRINT_RINGS.map((r) => ({ x: r.x, y: r.y, z: r.z, radius: 12 }));
    } else {
      // Hopper: a ring floats above each dock as the visible target.
      defs = docks.filter((d) => d.name !== 'Coral Cay').map((d) => ({ x: d.x, y: 14, z: d.z, radius: 11 }));
    }
    const ringMat = new THREE.MeshStandardMaterial({
      color: PALETTE.ringGold, emissive: PALETTE.ringGold, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.2,
    });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const def of defs) {
      const ring = new THREE.Group();
      const torus = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 1.1, 12, 40), ringMat.clone());
      ring.add(torus);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.9, def.radius * 0.9, 60, 24, 1, true), beamMat);
      beam.position.y = -30;
      ring.add(beam);
      ring.position.set(def.x, def.y, def.z);
      ringGroup.add(ring);
      animated.rings.push({ group: ring, torus, baseEmissive: 0.9, done: false, index: animated.rings.length });
    }
  }

  function setRingDone(index) {
    const r = animated.rings[index];
    if (r) {
      r.done = true;
      r.torus.material.emissive.set(0x2fae5f);
      r.torus.material.color.set(0x2fae5f);
      r.torus.material.emissiveIntensity = 0.5;
    }
  }

  function setCurrentRing(index) {
    animated.rings.forEach((r, i) => {
      if (!r.done) r.torus.material.emissiveIntensity = i === index ? 1.6 : 0.55;
    });
  }

  function update(dt, t) {
    for (const cloud of animated.clouds) {
      cloud.position.x += dt * 2.2;
      if (cloud.position.x > 1300) cloud.position.x = -1300;
    }
    for (const r of animated.rings) {
      if (!r.done) {
        const pulse = 1 + Math.sin(t * 2.4 + r.index) * 0.06;
        r.group.scale.setScalar(pulse);
        r.group.rotation.y = t * 0.15;
      }
    }
    animated.smoke.forEach((puff, i) => {
      puff.position.y = VOLCANO.height + ((t * 6 + i * 14) % 90);
      puff.position.x = VOLCANO.x + Math.sin(t * 0.3 + i) * 6;
      const s = 1 + ((t * 6 + i * 14) % 90) / 60;
      puff.scale.set(s, s * 0.7, s);
    });
    if (animated.windsock) animated.windsock.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.25;
    if (animated.sparkle) {
      animated.sparkle.material.map.offset.x = (t * 0.004) % 1;
      animated.sparkle.material.map.offset.y = (t * 0.0025) % 1;
    }
  }

  return { update, setMission, setRingDone, setCurrentRing, docks, animated };
}
