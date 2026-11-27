// Coral Lagoon Air Taxi — world constants, mission definitions and palette.
// Pure data: no imports, no browser APIs, safe to load anywhere.
export const WORLD = {
  size: 2600, // lagoon water plane is size x size metres, centred on origin
  waterY: 0,
  homeDock: { x: 0, z: 60, name: 'Coral Cay' },
  wind: { x: 1.6, z: 0.7 }, // gentle trade wind, m/s
  gravity: 9.81,
};

export const PLANE = {
  maxSpeed: 64, // m/s
  cruiseSpeed: 38,
  stallSpeed: 17, // below this the wing stops flying and the plane sinks
  takeoffSpeed: 24, // above this, with nose up, the floats leave the water
  maxThrottle: 1,
  fuelCapacity: 100,
  fuelBurnCruise: 0.55, // fuel units per second at full throttle
  fuelBurnIdle: 0.12,
  refuelRate: 10, // per second while docked at the home dock
  turnRate: 0.55, // rad/s at full bank
};

// The four passenger islets of the Island Hopper mission. Each has a floating
// dock the plane must settle beside on the water (slow, on the floats).
export const ISLETS = [
  { name: 'Coral Cay', x: 0, z: 60, r: 90, huts: 5, palms: 9, home: true },
  { name: 'Palm Point', x: -420, z: -260, r: 62, huts: 2, palms: 7 },
  { name: 'Turtle Sands', x: 380, z: -420, r: 70, huts: 3, palms: 8 },
  { name: 'Heron Rock', x: 520, z: 380, r: 55, huts: 1, palms: 5 },
  { name: 'Sunset Spit', x: -560, z: 420, r: 48, huts: 1, palms: 6 },
];

// Big green volcanic island that anchors the horizon to the north-east.
export const VOLCANO = { x: 950, z: -950, r: 320, height: 260 };

// Reef patches for the Reef Survey mission: fly a photo ring over each one.
export const REEFS = [
  { name: 'Staghorn Gardens', x: -180, z: -40, r: 70 },
  { name: 'Brain Coral Flats', x: 220, z: 120, r: 80 },
  { name: 'Anemone Alley', x: -320, z: 240, r: 60 },
  { name: 'Fan Coral Wall', x: 120, z: -320, r: 75 },
  { name: 'Turtle Grass Bed', x: 460, z: -80, r: 65 },
  { name: 'Blue Hole Rim', x: -60, z: 520, r: 70 },
];

// Lagoon Sprint: timed ring run, rings in order, low over the water.
export const SPRINT_RINGS = [
  { x: 0, z: -40, y: 26 },
  { x: -160, z: -180, y: 24 },
  { x: -360, z: -120, y: 24 },
  { x: -300, z: 140, y: 26 },
  { x: -40, z: 260, y: 24 },
  { x: 220, z: 220, y: 26 },
  { x: 380, z: 40, y: 24 },
  { x: 180, z: -140, y: 26 },
];

export const MISSIONS = {
  hopper: {
    id: 'hopper',
    title: 'Island Hopper',
    blurb: 'Land on the water beside each floating dock to pick up and drop off passengers at 4 islets. Gentle touchdowns earn a smooth-flying bonus.',
    goal: 'Visit all 4 docks',
  },
  survey: {
    id: 'survey',
    title: 'Reef Survey',
    blurb: 'Fly a photo ring over each of the 6 reef patches. Stay low — the camera only sees the reef below 60 m.',
    goal: 'Photograph 6 reefs',
  },
  sprint: {
    id: 'sprint',
    title: 'Lagoon Sprint',
    blurb: 'Timed ring run, low over the lagoon. Thread all 8 rings in order. Your best time is saved on this machine.',
    goal: '8 rings, fastest time wins',
  },
};

export const PALETTE = {
  skyTop: 0x2f7fd0,
  skyHorizon: 0xbfe9f7,
  water: 0x19b8c9,
  waterDeep: 0x0a7fa8,
  sand: 0xf7e7b8,
  reefPink: 0xff7d9c,
  reefOrange: 0xff9e57,
  reefPurple: 0xb678e8,
  palmGreen: 0x2fae5f,
  palmDark: 0x1d7a3f,
  volcanoGreen: 0x3d9e57,
  volcanoRock: 0x6b5a4e,
  planeWhite: 0xffffff,
  planeCoral: 0xff5a3c,
  planeTeal: 0x0e9aa8,
  dockWood: 0x9a6b3f,
  ringGold: 0xffb020,
};

export const SCORE = {
  dockVisit: 250,
  reefPhoto: 150,
  sprintRing: 100,
  missionComplete: 500,
  smoothLanding: 120,
  roughLanding: 0,
};

// Where a floating dock sits for an islet: on the lagoon side, facing the
// open water (toward the origin), r + 26 m out from the islet's centre.
export function dockPosition(islet) {
  const a = Math.atan2(-islet.z, -islet.x);
  return { x: islet.x + Math.cos(a) * (islet.r + 26), z: islet.z + Math.sin(a) * (islet.r + 26) };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function degToRad(d) { return (d * Math.PI) / 180; }
export function radToDeg(r) { return (r * 180) / Math.PI; }
// Shortest signed angle from a to b, in radians.
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function dist2d(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }
