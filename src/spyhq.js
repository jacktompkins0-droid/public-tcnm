// spyhq.js — SHADOW KEY: a hidden island far out in the open Gulf with a
// secret spy agency HQ. Walk up to an agent to take covert missions that pay
// big coin rewards (visit a place / station while driving or walking).
//
// Terrain for the island is raised in world.js via SITES.spyisle; this module
// builds the base, HQ building, radar, agents, and mission offers.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { SITES } from './route.js';
import { heightAt, addWalkable, addBlocker, addInterior } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);

const CONCRETE = 0x5a6068, CONC_DK = 0x3a4048, GLASS = 0x1a3040, ACCENT = 0x3de0ff;
const BLACK = 0x1a1c20, GREEN = 0x2a3a28, SAND = 0xc9b87a, GOLD = 0xf2c12e;

const CX = SITES.spyisle ? SITES.spyisle.center[0] : 3650;
const CZ = SITES.spyisle ? SITES.spyisle.center[1] : 2080;
const Y = () => heightAt(CX, CZ);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signMaterial(lines, { bg = '#0a1020', fg = '#cfe3ff', accent = '#3de0ff', size = 36 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i++) {
    g.font = `bold ${i === 0 ? size : Math.round(size * 0.62)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = i === 0 ? accent : fg;
    g.fillText(lines[i], 256, 128 + (i - (lines.length - 1) / 2) * (size * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

function agentMesh(suit = 0x1a1c28) {
  const m = new THREE.Mesh(mergeParts([
    { geo: B(0.34, 0.85, 0.32), color: 0x222530, y: 0.75 },
    { geo: B(0.72, 1.05, 0.42), color: suit, y: 1.75 },
    { geo: B(0.78, 0.35, 0.46), color: 0x111318, y: 2.15 }, // jacket lapel
    { geo: B(0.24, 0.8, 0.24), color: suit, x: -0.48, y: 1.7 },
    { geo: B(0.24, 0.8, 0.24), color: suit, x: 0.48, y: 1.7 },
    { geo: B(0.55, 0.52, 0.5), color: 0xe0b898, y: 2.55 },
    { geo: B(0.58, 0.18, 0.58), color: 0x1a1c20, y: 2.88 }, // hair / hat
    { geo: B(0.5, 0.12, 0.08), color: 0x111318, y: 2.62, z: 0.22 }, // shades
  ]), PART_MAT);
  m.castShadow = true;
  return m;
}

// mission destinations mix stations + landmarks (filled by main.js via setTargets)
const DEFAULT_TARGETS = [
  { name: 'Bandera Junction', x: 1650, z: -150, kind: 'station' },
  { name: 'Eagle Pass Summit', x: -1880, z: 140, kind: 'station' },
  { name: 'Houston Union Station', x: 2300, z: 1300, kind: 'station' },
  { name: 'Galveston', x: 2760, z: 1948, kind: 'station' },
  { name: 'Aspen Village', x: -1010, z: 1425, kind: 'station' },
  { name: 'Cape Texas Spaceport', x: 650, z: 1820, kind: 'place' },
  { name: 'Six Flags', x: 650, z: 480, kind: 'place' },
  { name: 'Hadley Ella Victory Park', x: 500, z: 880, kind: 'place' },
  { name: 'TCNM Aircraft Carrier', x: 3380, z: 2120, kind: 'place' },
  { name: 'Event Fairgrounds', x: 1780, z: -220, kind: 'place' },
  { name: 'Lone Star Farm', x: 1190, z: -310, kind: 'place' },
  { name: 'Jack\'s Sky Mansion', x: -2800, z: 400, kind: 'place' },
];

const CODES = [
  'Operation Silent Rails', 'File Midnight Gulf', 'Project Shadow Key',
  'Case Broken Signal', 'Operation Quiet Harbor', 'File Red Briefcase',
  'Project Night Mirror', 'Case Golden Whistle',
];

// physical objects you recover on missions
const OBJECTS = [
  { id: 'briefcase', name: 'Black Briefcase', emoji: '💼', color: 0x1a1c20 },
  { id: 'drive', name: 'Secret USB Drive', emoji: '💾', color: 0x3de0ff },
  { id: 'film', name: 'Microfilm Canister', emoji: '🎞', color: 0xc9a23f },
  { id: 'radio', name: 'Spy Radio', emoji: '📻', color: 0x4a5560 },
  { id: 'key', name: 'Cipher Key', emoji: '🔑', color: 0xf2c12e },
  { id: 'camera', name: 'Tiny Spy Camera', emoji: '📷', color: 0x2a2e34 },
  { id: 'folder', name: 'Classified Folder', emoji: '📁', color: 0xb22234 },
  { id: 'chip', name: 'Computer Chip', emoji: '🔲', color: 0x54e08a },
];

function objectiveMesh(color) {
  // glowing case / crate the player must find
  const m = new THREE.Mesh(mergeParts([
    { geo: B(1.1, 0.7, 0.75), color, y: 0.45 },
    { geo: B(1.15, 0.12, 0.8), color: 0xf2c12e, y: 0.82 },
    { geo: B(0.2, 0.2, 0.2), color: 0x3de0ff, y: 0.95, z: 0.2 },
    { geo: B(0.35, 0.08, 0.9), color: 0x111318, y: 0.55, z: 0 },
  ]), PART_MAT);
  m.castShadow = true;
  // beacon ring (emissive look via second mesh)
  const beacon = new THREE.Mesh(
    CYL(1.4, 0.12, 16),
    new THREE.MeshLambertMaterial({
      color: 0x3de0ff, emissive: 0x1a88aa, emissiveIntensity: 0.9, flatShading: true,
    }),
  );
  beacon.position.y = 0.08;
  m.add(beacon);
  m.userData.beacon = beacon;
  return m;
}

export function buildSpyHq(scene) {
  const baseY = Y();
  const group = new THREE.Group();
  scene.add(group);
  const rng = mulberry32(4040);

  // sandy/rocky island ring (visual) above the raised pad
  const island = [];
  island.push({ geo: CYL(95, 1.6, 24), color: SAND, x: CX, y: baseY - 0.2, z: CZ });
  // (its top sits 15 cm above the sand's: at the same height the two flickered in stripes)
  island.push({ geo: CYL(78, 0.7, 22), color: 0x3a4a34, x: CX, y: baseY + 0.4, z: CZ });
  // wooden dock sticking south into the gulf so boats can pull up
  island.push({ geo: B(8, 0.4, 28), color: 0x6e4a30, x: CX, y: baseY + 0.5, z: CZ + 70 });
  island.push({ geo: B(9, 0.25, 1.2), color: 0x5a3a24, x: CX, y: baseY + 0.75, z: CZ + 84 });
  for (const dx of [-3.5, 3.5]) {
    for (const dz of [58, 70, 82]) {
      island.push({ geo: CYL(0.25, 3.2, 6), color: 0x4a3424, x: CX + dx, y: baseY - 0.8, z: CZ + dz });
    }
  }
  // cliffs on the seaward edge
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 88 + rng() * 12;
    island.push({
      geo: B(8 + rng() * 6, 3 + rng() * 4, 6 + rng() * 4),
      color: 0x5a564c,
      x: CX + Math.cos(a) * r,
      y: baseY + 1.5,
      z: CZ + Math.sin(a) * r,
      ry: a,
    });
  }
  // palm-ish trees
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2;
    const r = 35 + rng() * 50;
    const tx = CX + Math.cos(a) * r, tz = CZ + Math.sin(a) * r;
    if (tx > CX - 14 && tx < CX + 16 && tz > CZ - 52 && tz < CZ - 26) continue;   // the Gadget Lab stands here (agentjob.js)
    island.push({ geo: CYL(0.35, 5.5, 6), color: 0x6e5236, x: tx, y: baseY + 2.8, z: tz });
    island.push({ geo: CONE(2.4, 2.2, 7), color: 0x2e6b3a, x: tx, y: baseY + 6.2, z: tz });
  }
  group.add(staticMesh(island));
  addWalkable(CX, CZ, 0, 70, 60, baseY + 0.75);   // the grass disc's top (at +0.4 everyone's feet sank into it)
  addWalkable(CX, CZ + 70, 0, 5, 16, baseY + 0.7); // dock

  // --- HQ bunker ---
  const HQX = CX + 8, HQZ = CZ - 5;
  const hq = [];
  hq.push({ geo: B(42, 8, 28), color: CONCRETE, x: HQX, y: baseY + 4.2, z: HQZ });
  hq.push({ geo: B(43, 0.6, 29), color: CONC_DK, x: HQX, y: baseY + 8.4, z: HQZ });
  hq.push({ geo: B(20, 5.5, 14), color: CONCRETE, x: HQX - 4, y: baseY + 11.2, z: HQZ }); // upper
  hq.push({ geo: B(20.4, 0.4, 14.4), color: CONC_DK, x: HQX - 4, y: baseY + 14.0, z: HQZ });
  // glass strip
  hq.push({ geo: B(38, 1.8, 0.4), color: GLASS, x: HQX, y: baseY + 5.5, z: HQZ + 14.1 });
  hq.push({ geo: B(16, 1.4, 0.4), color: GLASS, x: HQX - 4, y: baseY + 11.5, z: HQZ + 7.1 });
  // blast doors
  hq.push({ geo: B(6, 4.5, 0.5), color: BLACK, x: HQX + 8, y: baseY + 2.4, z: HQZ + 14.2 });
  hq.push({ geo: B(0.3, 4.5, 0.15), color: ACCENT, x: HQX + 8, y: baseY + 2.4, z: HQZ + 14.5 });
  // helipad
  hq.push({ geo: CYL(9, 0.35, 20), color: CONC_DK, x: CX - 45, y: baseY + 0.35, z: CZ + 25 });
  hq.push({ geo: B(1.2, 0.12, 10), color: GOLD, x: CX - 45, y: baseY + 0.55, z: CZ + 25 });
  hq.push({ geo: B(10, 0.12, 1.2), color: GOLD, x: CX - 45, y: baseY + 0.55, z: CZ + 25 });
  // radar dish
  hq.push({ geo: CYL(0.5, 12, 8), color: CONC_DK, x: HQX + 14, y: baseY + 14.5, z: HQZ - 6 });
  hq.push({ geo: CYL(4.5, 0.5, 14), color: 0x8a9098, x: HQX + 14, y: baseY + 21, z: HQZ - 6, rx: 0.6 });
  // antenna array
  for (let i = 0; i < 4; i++) {
    hq.push({ geo: B(0.18, 7 + i, 0.18), color: 0x9aa0a8, x: HQX - 16 + i * 2.2, y: baseY + 11.5 + i * 0.4, z: HQZ - 10 });
  }
  // perimeter fence posts
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 52;
    hq.push({
      geo: B(0.25, 2.4, 0.25), color: CONC_DK,
      x: CX + Math.cos(a) * r, y: baseY + 1.3, z: CZ + Math.sin(a) * r,
    });
  }
  // security booth
  hq.push({ geo: B(4, 3.2, 3.5), color: CONCRETE, x: CX - 20, y: baseY + 1.8, z: CZ + 48 });
  hq.push({ geo: B(4.2, 0.3, 3.7), color: CONC_DK, x: CX - 20, y: baseY + 3.5, z: CZ + 48 });
  group.add(staticMesh(hq));
  addBlocker(HQX, HQZ, 0, 22, 15, baseY + 14);
  addInterior(HQX - 4, HQZ, 0, 9, 6, baseY + 0.5, baseY + 7);

  // glowing sign
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 3.2),
    signMaterial(['SHADOW KEY', 'AGENCY HQ · CLASSIFIED'], { size: 40 }),
  );
  sign.position.set(HQX + 8, baseY + 7.2, HQZ + 14.4);
  group.add(sign);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 2.4),
    signMaterial(['Talk to an agent', 'for SECRET missions'], { size: 32, accent: '#f2c12e' }),
  );
  plaque.position.set(HQX + 8, baseY + 3.8, HQZ + 14.45);
  group.add(plaque);

  // agents
  const agents = [];
  const agentSpots = [
    [HQX + 10, HQZ + 18],
    [HQX + 4, HQZ + 17],
    [CX - 18, CZ + 50],
    [HQX - 8, HQZ + 16],
  ];
  agentSpots.forEach(([ax, az], i) => {
    const mesh = agentMesh(i % 2 ? 0x1a2030 : 0x222830);
    const gy = heightAt(ax, az);
    mesh.position.set(ax, gy, az);
    mesh.rotation.y = Math.atan2(CX - ax, CZ - az);
    scene.add(mesh);
    agents.push({ x: ax, z: az, mesh, baseY: gy, phase: i * 1.4 });
  });

  // mission target list (main may replace with richer station list)
  let targets = DEFAULT_TARGETS.slice();

  // =========================================================================
  // MULTI-PART MISSIONS — a Shadow Key op is a CHAIN of five stages you must
  // clear IN ORDER, each somewhere else on the map:
  //   1 intel      recover the hidden package near a landmark
  //   2 infiltrate sneak into a guarded relay compound and hold the server
  //                while it uploads — the guards have vision cones
  //   3 decode     key the cipher into the code van (scrambled at high ranks)
  //   4 courier    race the package to a dead-drop pad before the clock dies
  //   5 extract    fly/ride home to Shadow Key and hand it to an agent
  // Getting seen, or fluffing the cipher, costs an ALARM. Burn them all and
  // the op is blown — the package is lost and you start over from an agent.
  // =========================================================================

  // difficulty rungs, indexed by the player's spy RANK (main passes the tier)
  const TIERS = [
    { guards: 2, view: 19, cone: 0.50, speed: 2.6, hack: 8,  alarms: 3, courier: 420, extract: 540, rules: ['plain'] },
    { guards: 3, view: 23, cone: 0.58, speed: 3.2, hack: 11, alarms: 3, courier: 360, extract: 480, rules: ['plain', 'reverse'] },
    { guards: 4, view: 26, cone: 0.64, speed: 3.8, hack: 14, alarms: 2, courier: 300, extract: 420, rules: ['reverse', 'plus1'] },
    { guards: 5, view: 29, cone: 0.70, speed: 4.4, hack: 18, alarms: 2, courier: 255, extract: 360, rules: ['reverse', 'plus1'] },
  ];
  const RULE_TEXT = {
    plain: 'Key the code exactly as recovered.',
    reverse: 'CIPHER RULE: key the code BACKWARDS.',
    plus1: 'CIPHER RULE: add 1 to every digit (9 becomes 0).',
  };

  // --- props that only exist while a stage is running ----------------------
  const GLOW = () => new THREE.MeshLambertMaterial({
    color: 0x3de0ff, emissive: 0x1a88aa, emissiveIntensity: 0.9, flatShading: true,
  });

  function guardMesh() {
    const m = new THREE.Mesh(mergeParts([
      { geo: B(0.34, 0.85, 0.32), color: 0x24303a, y: 0.75 },
      { geo: B(0.74, 1.05, 0.44), color: 0x2b3a2c, y: 1.75 },        // fatigues
      { geo: B(0.8, 0.42, 0.48), color: 0x1c2620, y: 1.98 },         // flak vest
      { geo: B(0.24, 0.8, 0.24), color: 0x2b3a2c, x: -0.49, y: 1.7 },
      { geo: B(0.24, 0.8, 0.24), color: 0x2b3a2c, x: 0.49, y: 1.7 },
      { geo: B(0.55, 0.52, 0.5), color: 0xd8ae8c, y: 2.55 },
      { geo: B(0.62, 0.2, 0.62), color: 0x1e2a20, y: 2.88 },         // helmet
      { geo: B(0.5, 0.1, 0.08), color: 0x111318, y: 2.6, z: 0.24 },  // goggles
      { geo: B(0.14, 0.14, 0.95), color: 0x2a2e34, y: 1.72, z: 0.55 }, // torch/rifle
    ]), PART_MAT);
    m.castShadow = true;
    return m;
  }

  // flat "pie slice" on the ground showing exactly what a guard can see
  function visionCone(range, half) {
    const seg = 14;
    const pos = [0, 0, 0];
    const idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = -half + (2 * half) * (i / seg);
      pos.push(Math.sin(a) * range, 0, Math.cos(a) * range);
    }
    for (let i = 1; i <= seg; i++) idx.push(0, i, i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x54e08a, transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const m = new THREE.Mesh(g, mat);
    m.userData.own = true;
    m.renderOrder = 2;
    return m;
  }

  // the relay compound you break into: fence, floodlights, server shack
  function compoundProps(cx, cz, gy) {
    const parts = [];
    parts.push({ geo: CYL(26, 0.5, 26), color: 0x6a6a62, x: cx, y: gy + 0.15, z: cz }); // apron
    for (let i = 0; i < 26; i++) {                                     // chain fence
      const a = (i / 26) * Math.PI * 2;
      parts.push({ geo: B(0.22, 3, 0.22), color: 0x4a5058, x: cx + Math.cos(a) * 25, y: gy + 1.5, z: cz + Math.sin(a) * 25 });
      const b = ((i + 0.5) / 26) * Math.PI * 2;
      parts.push({ geo: B(6.2, 0.12, 0.1), color: 0x39424a, x: cx + Math.cos(b) * 25, y: gy + 2.6, z: cz + Math.sin(b) * 25, ry: -b });
    }
    for (const [dx, dz] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) { // floodlight towers
      parts.push({ geo: B(0.35, 9, 0.35), color: 0x50565e, x: cx + dx, y: gy + 4.5, z: cz + dz });
      parts.push({ geo: B(1.6, 0.9, 1.2), color: 0x2a2e34, x: cx + dx, y: gy + 9.3, z: cz + dz });
      parts.push({ geo: B(1.3, 0.7, 0.12), color: 0xfff0b0, x: cx + dx, y: gy + 9.3, z: cz + dz + 0.62 });
    }
    // server shack in the middle — that's the box you have to stand by
    parts.push({ geo: B(7, 3.6, 5), color: 0x3f4750, x: cx, y: gy + 2, z: cz });
    parts.push({ geo: B(7.4, 0.4, 5.4), color: 0x2a3038, x: cx, y: gy + 4, z: cz });
    parts.push({ geo: B(0.3, 6, 0.3), color: 0x8a9098, x: cx + 3, y: gy + 7, z: cz - 2 });
    parts.push({ geo: B(2.2, 0.16, 2.2), color: 0x8a9098, x: cx + 3, y: gy + 10, z: cz - 2, rx: 0.5 });
    parts.push({ geo: B(3.6, 4, 0.3), color: 0x1a2028, x: cx, y: gy + 2.2, z: cz + 2.6 });  // rack face
    return staticMesh(parts);
  }

  function cipherVanMesh(gy) {
    const m = new THREE.Mesh(mergeParts([
      { geo: B(7, 3, 3.2), color: 0x2e3640, y: gy + 2.4 },
      { geo: B(2.6, 2.2, 3.1), color: 0x39424e, x: 4.2, y: gy + 2.0 },
      { geo: B(1.4, 1.0, 0.12), color: GLASS, x: 5.4, y: gy + 2.4, z: 0 },
      { geo: CYL(0.16, 4, 6), color: 0x9aa0a8, x: -3, y: gy + 5.6 },
      { geo: B(2.4, 0.14, 2.4), color: 0xa0a6ae, x: -3, y: gy + 7.5, rx: 0.5 },
      { geo: CYL(0.5, 0.7, 10), color: 0x1a1c20, x: 2.6, y: gy + 0.7, z: 1.7, rz: Math.PI / 2 },
      { geo: CYL(0.5, 0.7, 10), color: 0x1a1c20, x: 2.6, y: gy + 0.7, z: -1.7, rz: Math.PI / 2 },
      { geo: CYL(0.5, 0.7, 10), color: 0x1a1c20, x: -3.2, y: gy + 0.7, z: 1.7, rz: Math.PI / 2 },
      { geo: CYL(0.5, 0.7, 10), color: 0x1a1c20, x: -3.2, y: gy + 0.7, z: -1.7, rz: Math.PI / 2 },
    ]), PART_MAT);
    m.castShadow = true;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 0.2), GLOW());
    screen.position.set(0, gy + 2.6, 1.75);
    screen.userData.own = true;
    m.add(screen);
    m.userData.screen = screen;
    return m;
  }

  function dropPadMesh(gy) {
    const m = new THREE.Mesh(mergeParts([
      { geo: CYL(5.5, 0.3, 20), color: 0x2a3038, y: gy + 0.2 },
      { geo: B(9, 0.14, 1.1), color: 0xf2c12e, y: gy + 0.38, ry: 0.79 },
      { geo: B(9, 0.14, 1.1), color: 0xf2c12e, y: gy + 0.38, ry: -0.79 },
    ]), PART_MAT);
    const ring = new THREE.Mesh(CYL(4.2, 0.16, 22), GLOW());
    ring.position.y = gy + 0.5;
    ring.userData.own = true;
    m.add(ring);
    m.userData.ring = ring;
    return m;
  }

  function heliMesh(gy) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(mergeParts([
      { geo: B(4.4, 2.4, 8), color: 0x22262e, y: gy + 2.6 },
      { geo: B(3.2, 1.6, 2.4), color: GLASS, y: gy + 2.8, z: 4.1 },
      { geo: B(0.9, 1.0, 6), color: 0x22262e, y: gy + 3.1, z: -6.5 },
      { geo: B(0.3, 2.6, 1.2), color: 0x2a3038, y: gy + 4.2, z: -9 },
      { geo: CYL(0.3, 1.4, 8), color: 0x3a4048, y: gy + 4.4 },
      { geo: CYL(0.22, 2.2, 6), color: 0x3a4048, x: -1.8, y: gy + 0.9, rx: 0.2 },
      { geo: CYL(0.22, 2.2, 6), color: 0x3a4048, x: 1.8, y: gy + 0.9, rx: 0.2 },
      { geo: B(0.6, 0.3, 7), color: 0x3a4048, x: -1.8, y: gy + 0.1 },
      { geo: B(0.6, 0.3, 7), color: 0x3a4048, x: 1.8, y: gy + 0.1 },
    ]), PART_MAT);
    body.castShadow = true;
    g.add(body);
    const rotor = new THREE.Mesh(mergeParts([
      { geo: B(19, 0.16, 0.8), color: 0x1a1c20 },
      { geo: B(0.8, 0.16, 19), color: 0x1a1c20 },
    ]), PART_MAT);
    rotor.position.y = gy + 5.2;
    g.add(rotor);
    g.userData.rotor = rotor;
    return g;
  }

  // --- live stage state ----------------------------------------------------
  let stageGroup = null;      // everything the current stage spawned
  let objMesh = null;         // the glowing package (intel stage)
  let guards = [];            // { group, coneMat, cx, cz, rr, ang, dir, spd, view, half, phase }
  let terminal = null;        // { x, z, r } — the server you upload from
  let focus = null;           // { x, z, r } — what the tracker points at & E acts on
  let heliRotor = null;
  let objBob = 0, gT = 0, lockout = 0;

  function disposeGroup(g) {
    if (!g) return;
    g.traverse((o) => {
      if (o.isMesh) {
        if (o.geometry) o.geometry.dispose();
        if (o.userData.own && o.material && o.material.dispose) o.material.dispose();
      }
    });
    scene.remove(g);
  }

  /** Tear down whatever the current stage put in the world. */
  function clearStage() {
    disposeGroup(stageGroup);
    stageGroup = null;
    objMesh = null;
    guards = [];
    terminal = null;
    focus = null;
    heliRotor = null;
    lockout = 0;
  }
  // legacy names main.js used before missions went multi-part
  const clearObjective = clearStage;
  const collectObjective = clearStage;

  /**
   * Build the props for mission.stages[mission.stageIdx] and arm its clock.
   * Safe to call repeatedly — it always wipes the previous stage first.
   */
  function beginStage(mission) {
    clearStage();
    if (!mission) return null;
    const st = mission.stages[mission.stageIdx];
    if (!st) return null;
    stageGroup = new THREE.Group();
    scene.add(stageGroup);
    const gy = heightAt(st.x, st.z);
    mission.alert = 0;
    mission.hack = 0;

    if (st.type === 'intel') {
      objMesh = objectiveMesh(mission.obj.color);
      objMesh.position.set(st.x, gy, st.z);
      objMesh.userData.beacon.userData.own = true;
      stageGroup.add(objMesh);
      focus = { x: st.x, z: st.z, r: 6 };
    } else if (st.type === 'infiltrate') {
      stageGroup.add(compoundProps(st.x, st.z, gy));
      const server = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 0.3), GLOW());
      server.position.set(st.x, gy + 2.2, st.z + 2.8);
      server.userData.own = true;
      stageGroup.add(server);
      terminal = { x: st.x, z: st.z + 3.4, r: 6.5 };
      focus = { x: terminal.x, z: terminal.z, r: 6.5 };
      for (let i = 0; i < st.guards; i++) {
        const grp = new THREE.Group();
        grp.add(guardMesh());
        const cone = visionCone(st.view, st.cone);
        cone.position.y = 0.35;
        grp.add(cone);
        stageGroup.add(grp);
        guards.push({
          group: grp, coneMat: cone.material,
          cx: st.x, cz: st.z,
          rr: 10 + (i % 3) * 5.5,
          ang: (i / st.guards) * Math.PI * 2,
          dir: i % 2 ? -1 : 1,
          spd: st.gspeed * (0.85 + (i % 3) * 0.12),
          view: st.view, half: st.cone,
          phase: i * 1.9, seen: false,
        });
      }
    } else if (st.type === 'decode') {
      const van = cipherVanMesh(gy);
      van.position.set(st.x, 0, st.z);
      van.rotation.y = Math.random() * Math.PI * 2;
      stageGroup.add(van);
      focus = { x: st.x, z: st.z, r: 7 };
    } else if (st.type === 'courier') {
      const pad = dropPadMesh(gy);
      pad.position.set(st.x, 0, st.z);
      stageGroup.add(pad);
      focus = { x: st.x, z: st.z, r: 7.5 };
    } else if (st.type === 'extract') {
      const hy = heightAt(CX - 45, CZ + 25);
      const heli = heliMesh(hy);
      heli.position.set(CX - 45, 0, CZ + 25);
      heli.rotation.y = 0.4;
      stageGroup.add(heli);
      heliRotor = heli.userData.rotor;
      focus = { x: st.x, z: st.z, r: 8 };
    }
    if (st.time && st.timeLeft == null) st.timeLeft = st.time;
    return st;
  }

  function pickTargets(n) {
    const pool = targets.slice();
    const out = [];
    for (let guard = 0; guard < 400 && out.length < n && pool.length; guard++) {
      const i = Math.floor(Math.random() * pool.length);
      const t = pool[i];
      // keep the legs long enough that you actually have to travel
      if (out.length && out.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 420)) {
        pool.splice(i, 1);
        continue;
      }
      out.push(t);
      pool.splice(i, 1);
    }
    while (out.length < n) out.push(targets[Math.floor(Math.random() * targets.length)]);
    return out;
  }

  // scatter the stage point a short walk off the landmark itself
  function nearPoint(t, min = 20, span = 30) {
    const a = Math.random() * Math.PI * 2;
    const off = min + Math.random() * span;
    return { x: t.x + Math.cos(a) * off, z: t.z + Math.sin(a) * off };
  }

  // …and for the big flat props (compound apron, drop pad) try a handful of
  // spots and keep the LEVELLEST one, so the slab isn't half-buried in a hill
  function flatPoint(t, min, span, probe = 20) {
    let best = null, bestErr = Infinity;
    for (let i = 0; i < 8; i++) {
      const p = nearPoint(t, min, span);
      const h = heightAt(p.x, p.z);
      let err = 0;
      for (const [dx, dz] of [[probe, 0], [-probe, 0], [0, probe], [0, -probe]]) {
        err = Math.max(err, Math.abs(heightAt(p.x + dx, p.z + dz) - h));
      }
      if (err < bestErr) { bestErr = err; best = p; }
      if (err < 1.2) break;
    }
    return best;
  }

  /**
   * Build a fresh five-part operation. `tier` (0-3) comes from the player's
   * spy rank in main.js and drives guards, clocks and the cipher rule.
   */
  function offerMission(tier = 0) {
    clearStage();
    const D = TIERS[clamp(Math.floor(tier), 0, TIERS.length - 1)];
    const t = pickTargets(4);
    const code = CODES[Math.floor(Math.random() * CODES.length)];
    const obj = OBJECTS[Math.floor(Math.random() * OBJECTS.length)];
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    const rule = D.rules[Math.floor(Math.random() * D.rules.length)];
    const p0 = nearPoint(t[0]), p1 = flatPoint(t[1], 45, 35, 22);
    const p2 = nearPoint(t[2]), p3 = flatPoint(t[3], 20, 30, 8);

    // pay scales with how far the whole op drags you around the map
    let legs = Math.hypot(p0.x - CX, p0.z - CZ);
    const chain = [p0, p1, p2, p3];
    for (let i = 1; i < chain.length; i++) legs += Math.hypot(chain[i].x - chain[i - 1].x, chain[i].z - chain[i - 1].z);
    legs += Math.hypot(CX - p3.x, CZ - p3.z);
    const reward = Math.round(120 + legs / 75) + tier * 50;

    const stages = [
      {
        type: 'intel', part: 'PART 1 · INTEL',
        title: `Recover the ${obj.emoji} ${obj.name}`,
        hint: `Hidden near ${t[0].name}. Follow the tracker and press E to grab it.`,
        place: t[0].name, x: p0.x, z: p0.z,
      },
      {
        type: 'infiltrate', part: 'PART 2 · INFILTRATE',
        title: 'Breach the enemy relay station',
        hint: `Slip inside the compound near ${t[1].name} and stand by the server until the upload finishes — stay OUT of the guards' vision cones.`,
        place: t[1].name, x: p1.x, z: p1.z,
        guards: D.guards, view: D.view, cone: D.cone, gspeed: D.speed, hackTime: D.hack,
      },
      {
        type: 'decode', part: 'PART 3 · DECODE',
        title: 'Crack the cipher',
        hint: `Find the cipher van near ${t[2].name} and key in the 4-digit code.`,
        place: t[2].name, x: p2.x, z: p2.z,
        pin, rule, ruleText: RULE_TEXT[rule], tries: 3,
      },
      {
        type: 'courier', part: 'PART 4 · COURIER',
        title: 'Beat the clock to the dead drop',
        hint: `Get the package to the drop pad near ${t[3].name} before the clock runs out — a plane is faster than a train.`,
        place: t[3].name, x: p3.x, z: p3.z, time: D.courier,
      },
      {
        type: 'extract', part: 'PART 5 · EXTRACT',
        title: 'Extract to Shadow Key',
        hint: 'The chopper is turning on the pad. Get home and hand everything to an agent.',
        place: 'Shadow Key HQ', x: HQX + 8, z: HQZ + 18,
        time: D.extract, soft: true,
      },
    ];

    return {
      kind: 'spy',
      code, obj, tier,
      stages, stageIdx: 0,
      alarms: 0, maxAlarms: D.alarms,
      alert: 0, hack: 0,
      pin, rule,
      known: '',              // cipher digits recovered so far
      clean: true,            // no alarms yet → bonus
      reward,
      noAlarmBonus: 60 + tier * 25,
      speedBonus: 55 + tier * 30,
      hqX: HQX + 8, hqZ: HQZ + 18,
    };
  }

  /** What the cipher keypad must actually receive, after the rule is applied. */
  function expectedPin(mission) {
    const p = mission.pin;
    if (mission.rule === 'reverse') return p.split('').reverse().join('');
    if (mission.rule === 'plus1') return p.split('').map(d => ((+d + 1) % 10)).join('');
    return p;
  }

  let t = 0;
  const dish = new THREE.Mesh(
    mergeParts([{ geo: CYL(4.2, 0.35, 14), color: 0xa0a6ae }]),
    PART_MAT,
  );
  dish.position.set(HQX + 14, baseY + 21, HQZ - 6);
  dish.rotation.x = 0.55;
  scene.add(dish);

  return {
    places: [
      { name: 'Shadow Key', x: CX, z: CZ, kind: 'secret' },
      { name: 'Spy Agency HQ', x: HQX + 8, z: HQZ + 20, kind: 'secret' },
    ],
    agents,
    center: { x: CX, z: CZ },
    offerMission,
    beginStage,
    clearStage,
    expectedPin,
    collectObjective,
    clearObjective,
    setTargets(list) {
      if (list && list.length) targets = list;
    },
    nearestAgent(px, pz, maxD = 7) {
      let best = null, bestD = maxD;
      for (const a of agents) {
        const d = Math.hypot(a.x - px, a.z - pz);
        if (d < bestD) { bestD = d; best = a; }
      }
      return best;
    },
    /** Distance from (px,pz) to the thing the CURRENT stage cares about. */
    objectiveDist(px, pz) {
      if (!focus) return null;
      return Math.hypot(focus.x - px, focus.z - pz);
    },
    /** The current stage's interaction radius (how close E works). */
    focusRadius() { return focus ? focus.r : 0; },
    objectivePos() {
      if (!objMesh) return null;
      return { x: objMesh.position.x, y: objMesh.position.y, z: objMesh.position.z };
    },

    /**
     * Per-frame stage logic. Drives guard patrols + detection + the upload
     * meter, and reports what happened so main.js can react:
     *   { spotted, hackDone, timeUp }
     */
    update(dt, mission, px = 0, pz = 0) {
      const ev = { spotted: false, hackDone: false, timeUp: false };
      t += dt;
      dish.rotation.y += dt * 0.45;
      for (const a of agents) {
        a.mesh.position.y = a.baseY + Math.abs(Math.sin(t * 1.2 + a.phase)) * 0.04;
      }
      if (heliRotor) heliRotor.rotation.y += dt * 16;

      const st = mission ? mission.stages[mission.stageIdx] : null;
      if (!st) return ev;
      objBob += dt;

      // glowing package bobs & pulses so it reads from a distance
      if (objMesh) {
        const gy = heightAt(objMesh.position.x, objMesh.position.z);
        objMesh.position.y = gy + Math.abs(Math.sin(objBob * 2.4)) * 0.35;
        objMesh.rotation.y += dt * 0.8;
        const b = objMesh.userData.beacon;
        if (b && b.material) b.material.emissiveIntensity = 0.6 + 0.5 * Math.sin(objBob * 4);
      }
      if (stageGroup) {
        stageGroup.traverse((o) => {
          if (o.userData && o.userData.own && o.material && o.material.emissiveIntensity !== undefined) {
            o.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(objBob * 3.4);
          }
        });
      }

      // stage clock
      if (st.timeLeft != null) {
        st.timeLeft -= dt;
        if (st.timeLeft <= 0) {
          st.timeLeft = 0;
          if (!st.soft) ev.timeUp = true;
        }
      }

      if (st.type !== 'infiltrate') {
        mission.alert = 0;
        return ev;
      }

      // --- guards: patrol, sweep their heads, and look for you -------------
      if (lockout > 0) lockout -= dt;
      let seenBy = 0;
      for (const g of guards) {
        g.ang += (g.spd / g.rr) * dt * g.dir;
        const gx = g.cx + Math.cos(g.ang) * g.rr;
        const gz = g.cz + Math.sin(g.ang) * g.rr;
        // face the way you're walking, sweeping the torch side to side
        const fx = -Math.sin(g.ang) * g.dir, fz = Math.cos(g.ang) * g.dir;
        const yaw = Math.atan2(fx, fz) + Math.sin(t * 0.7 + g.phase) * 0.75;
        g.group.position.set(gx, heightAt(gx, gz), gz);
        g.group.rotation.y = yaw;

        const dx = px - gx, dz = pz - gz;
        const d = Math.hypot(dx, dz) || 0.001;
        let sees = false;
        if (d < 4.5) sees = true;                             // they hear you that close
        else if (d < g.view) {
          const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d;
          if (dot > Math.cos(g.half)) sees = true;
        }
        if (lockout > 0) sees = false;
        g.seen = sees;
        if (sees) seenBy++;
        // cone goes green → amber → red as they close in on you
        const heat = sees ? 1 : clamp(mission.alert, 0, 1) * 0.6;
        g.coneMat.color.setRGB(0.33 + 0.62 * heat, 0.88 - 0.55 * heat, 0.54 - 0.44 * heat);
        g.coneMat.opacity = 0.2 + 0.22 * heat;
      }

      mission.alert = clamp(
        mission.alert + (seenBy ? dt * (0.5 + 0.25 * seenBy) : -dt * 0.5),
        0, 1,
      );
      if (mission.alert >= 1 && lockout <= 0) {
        ev.spotted = true;
        mission.alert = 0;
        mission.hack *= 0.35;                                  // lose most of the upload
        lockout = 6;                                           // grace window to run for it
      }

      // --- the upload: stand by the server, unseen, and hold your nerve ----
      if (terminal) {
        const d = Math.hypot(px - terminal.x, pz - terminal.z);
        if (d < terminal.r && !seenBy && lockout <= 0) {
          mission.hack = Math.min(1, mission.hack + dt / st.hackTime);
          if (mission.hack >= 1) ev.hackDone = true;
        } else if (mission.hack > 0) {
          mission.hack = Math.max(0, mission.hack - dt * 0.12);
        }
      }
      return ev;
    },
  };
}
