// The floatplane: a high-wing twin-float air taxi, built from primitives so
// it reads as a built aircraft from any angle. Coral-orange and white with
// teal accents. Returns { group, propeller } — spin propeller.rotation.z.
import * as THREE from 'three';
import { PALETTE } from './config.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...opts });
}

export function buildFloatplane() {
  const group = new THREE.Group();
  const white = mat(PALETTE.planeWhite);
  const coral = mat(PALETTE.planeCoral);
  const teal = mat(PALETTE.planeTeal);
  const dark = mat(0x1c2b36, { roughness: 0.25, metalness: 0.4 });
  const glass = mat(0x9fd8e8, { roughness: 0.1, metalness: 0.6 });

  // --- Fuselage: rounded body, coral nose, tapered tail --------------------
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 5.6, 20), white);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.55, 0);
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.5, 20), coral);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.55, -3.5);
  group.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 16), white);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.7, 3.9);
  group.add(tailCone);
  // Coral cheatline stripe along the fuselage.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 5.4), coral);
  stripe.position.set(1.02, 0.45, 0);
  group.add(stripe);
  const stripe2 = stripe.clone();
  stripe2.position.x = -1.02;
  group.add(stripe2);

  // --- Cabin windows: dark glass band + windshield --------------------------
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 2.4), glass);
  windows.position.set(0, 1.05, -0.9);
  group.add(windows);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 0.12), glass);
  windshield.position.set(0, 0.95, -2.15);
  windshield.rotation.x = -0.5;
  group.add(windshield);

  // --- High wing with coral tips and struts ---------------------------------
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.22, 2.3), white);
  wing.position.set(0, 2.05, -0.3);
  group.add(wing);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 2.32), coral);
    tip.position.set(s * 6.25, 2.05, -0.3);
    group.add(tip);
    // Wing strut from fuselage to wing.
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 8), white);
    strut.position.set(s * 1.35, 1.25, -0.3);
    strut.rotation.z = s * 0.5;
    group.add(strut);
    // Nav light on each wingtip.
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshStandardMaterial({ color: s < 0 ? 0xff2222 : 0x22ff66, emissive: s < 0 ? 0xff2222 : 0x22ff66, emissiveIntensity: 2 }),
    );
    light.position.set(s * 6.85, 2.05, -0.3);
    group.add(light);
  }

  // --- Tail: vertical fin (coral) + horizontal stabiliser -------------------
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.6), coral);
  fin.position.set(0, 1.6, 4.6);
  fin.rotation.x = 0.25;
  group.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 1.3), white);
  stab.position.set(0, 1.0, 4.7);
  group.add(stab);

  // --- Twin floats with step, struts and spray rails ------------------------
  for (const s of [-1, 1]) {
    const float = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 4.2, 6, 12), white);
    hull.rotation.x = Math.PI / 2;
    hull.position.set(0, 0, 0);
    float.add(hull);
    const floatStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.6), teal);
    floatStripe.position.set(s * 0.52, 0.1, 0);
    float.add(floatStripe);
    // Bow tip.
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 12), coral);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0, -2.9);
    float.add(bow);
    float.position.set(s * 1.35, -1.15, 0.3);
    group.add(float);
    // Struts from floats to fuselage.
    for (const dz of [-1.2, 1.2]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 8), white);
      strut.position.set(s * 1.35, -0.35, dz);
      strut.rotation.z = s * 0.25;
      group.add(strut);
    }
  }

  // --- Propeller: spinner + three blades --------------------------------------
  const propeller = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 12), teal);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.35;
  propeller.add(spinner);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.08), dark);
    const holder = new THREE.Group();
    holder.add(blade);
    holder.rotation.z = (i * Math.PI * 2) / 3;
    propeller.add(holder);
  }
  propeller.position.set(0, 0.55, -4.35);
  group.add(propeller);

  // A faint spinning disc so the prop reads at speed.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
  );
  disc.position.set(0, 0.55, -4.3);
  group.add(disc);

  group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group, propeller };
}
