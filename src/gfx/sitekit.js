// gfx/sitekit.js — building-site machines and loads for the Tool and Lumber house builds (src/homedepot.js):
//   buildTelehandler()  a telescopic handler (about a JCB 535-95: 4.9 m long without forks, 2.35 m wide, 2.6 m high,
//                       1.2 m wheels): cab on the left, engine on the right, the boom pivoting at the back over both;
//                       -> { group, boom, carriage, mount, wheels, setLift(t 0..1, reach 0..1) }   front is +z
//   buildMixerTruck()   a concrete mixer: the road-car builder's long chassis and cab with a turning drum
//                       -> { group, drum, wheels }
//   palletLoad(kind)    a pallet with its load: 'lumber' | 'shingles' | 'bricks' | 'drywall' | 'windows' | 'concrete'
//                       -> Mesh, its base on y = 0, about 1.2 x 1.0 m (lumber 4.9 m long)
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';
import { buildRoadCar } from './roadcar.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9fc2d6, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const mesh = (parts) => { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; return m; };

const YEL = 0xf2b21a, DK = 0x2a2c30, STEEL = 0x6b7079, TYRE = 0x1d1e21;

export function buildTelehandler({ color = YEL } = {}) {
  const group = new THREE.Group(), body = [], glass = [];
  // the chassis between the axles, the counterweight at the back, mudguards
  body.push({ geo: B(1.1, 0.7, 4.2), color: DK, y: 0.85, z: 0 });
  body.push({ geo: B(2.2, 0.55, 0.7), color, y: 1.0, z: -2.15 });
  body.push({ geo: B(2.25, 0.12, 0.15), color: DK, y: 0.75, z: -2.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.push({ geo: B(0.55, 0.06, 1.35), color, x: sx * 0.95, y: 1.36, z: sz * 1.4 });
  // the cab on the left (+x): a tall glass box with a dark frame, a step
  body.push({ geo: B(0.95, 0.16, 1.7), color: DK, x: 0.62, y: 1.26, z: 0.15 });
  for (const [x, z] of [[0.17, -0.68], [1.07, -0.68], [0.17, 0.98], [1.07, 0.98]]) body.push({ geo: B(0.07, 1.28, 0.07), color: DK, x, y: 1.98, z });
  body.push({ geo: B(1.0, 0.1, 1.76), color, x: 0.62, y: 2.65, z: 0.15 });
  glass.push({ geo: B(0.88, 1.2, 0.02), color: 0xffffff, x: 0.62, y: 1.98, z: 0.98 }, { geo: B(0.02, 1.2, 1.6), color: 0xffffff, x: 1.08, y: 1.98, z: 0.15 }, { geo: B(0.88, 1.2, 0.02), color: 0xffffff, x: 0.62, y: 1.98, z: -0.68 });
  body.push({ geo: B(0.45, 0.5, 0.5), color: 0x3a3d42, x: 0.62, y: 1.6, z: 0.0 });            // the seat
  body.push({ geo: B(0.3, 0.05, 0.35), color: DK, x: 1.2, y: 0.55, z: 0.2 });                 // step
  // the engine cover on the right (-x), its grille and exhaust
  body.push({ geo: B(0.85, 0.75, 2.4), color, x: -0.65, y: 1.55, z: -0.5 });
  for (let i = 0; i < 6; i++) body.push({ geo: B(0.02, 0.04, 1.6), color: DK, x: -1.08, y: 1.35 + i * 0.08, z: -0.6 });
  body.push({ geo: CY(0.05, 0.05, 0.6, 12), color: DK, x: -0.9, y: 2.15, z: -1.4 });
  // lamps front and back
  for (const sx of [-0.9, 0.9]) { body.push({ geo: B(0.18, 0.12, 0.05), color: 0xfff2cc, x: sx, y: 1.45, z: 2.12 }); body.push({ geo: B(0.14, 0.1, 0.05), color: 0xd0202e, x: sx, y: 1.2, z: -2.52 }); }
  body.push({ geo: CY(0.08, 0.08, 0.12, 12), color: 0xff9a1a, x: 0.62, y: 2.76, z: 0.15 });  // the beacon
  group.add(mesh(body));
  { const g = new THREE.Mesh(mergeParts(glass), GLASS); g.renderOrder = 2; group.add(g); }
  // wheels: 1.2 m, chunky tread
  const wheels = [];
  const wg = CY(0.6, 0.6, 0.45, 28); wg.rotateZ(Math.PI / 2);
  const hub = CY(0.28, 0.28, 0.47, 18); hub.rotateZ(Math.PI / 2);
  const wheelGeo = mergeParts([{ geo: wg, color: TYRE }, { geo: hub, color: color }, ...Array.from({ length: 14 }, (_, i) => { const a = i * Math.PI / 7, g = B(0.47, 0.06, 0.1); return { geo: g, color: 0x141416, y: Math.cos(a) * 0.6, z: Math.sin(a) * 0.6, rx: a }; })]);
  for (const sx of [-1, 1]) for (const sz of [-1.4, 1.4]) { const w = new THREE.Mesh(wheelGeo, PART_MAT); w.position.set(sx * 0.95, 0.6, sz); w.castShadow = true; group.add(w); wheels.push(w); }
  // the boom: pivot at the back over the middle, two telescopic sections, the carriage and forks at the tip
  const boom = new THREE.Group(); boom.position.set(-0.05, 2.05, -1.75); group.add(boom);
  const outer = mesh([{ geo: B(0.42, 0.5, 4.0), color, z: 2.0 }, { geo: CY(0.16, 0.16, 0.5, 16), color: STEEL, rz: Math.PI / 2 }, { geo: B(0.44, 0.04, 3.6), color: DK, y: 0.26, z: 2.0 }]);
  boom.add(outer);
  const inner = new THREE.Group(); inner.position.z = 3.9; boom.add(inner);
  inner.add(mesh([{ geo: B(0.32, 0.4, 1.4), color, z: 0.2 }, { geo: B(0.2, 0.2, 0.1), color: DK, y: 0.2, z: 0.9 }]));
  // the lift ram under the boom
  const ram = mesh([{ geo: CY(0.08, 0.08, 1.6, 12), color: STEEL, rx: Math.PI / 2 - 0.5, y: -0.55, z: 1.0 }]); boom.add(ram);
  const carriage = new THREE.Group(); carriage.position.z = 1.0; inner.add(carriage);
  carriage.add(mesh([
    { geo: B(1.3, 0.9, 0.08), color: DK, y: -0.1, z: 0.1 }, { geo: B(1.3, 0.08, 0.12), color: DK, y: 0.35, z: 0.1 },
    ...[-0.4, 0.4].flatMap((x) => [{ geo: B(0.12, 0.9, 0.05), color: STEEL, x, y: -0.15, z: 0.16 }, { geo: B(0.12, 0.05, 1.2), color: STEEL, x, y: -0.58, z: 0.75 }]),
  ]));
  const mount = new THREE.Group(); mount.position.set(0, -0.55, 0.78); carriage.add(mount);
  let lift = 0, reach = 0;
  function setLift(t = lift, r = reach) {
    lift = t; reach = r;
    boom.rotation.x = -(-0.12 + 0.55 * t);              // tip down a little at rest, up to ~25 degrees
    inner.position.z = 3.9 + 2.0 * r;
    carriage.rotation.x = -boom.rotation.x;            // the forks stay level
  }
  setLift(0, 0);
  return { group, boom, carriage, mount, wheels, setLift, length: 5.4 };
}
// where the forks' tips are in the machine's frame at a lift and reach (for placing it at a pallet)
export function telehandlerForkY(t) { return 2.05 + Math.sin(-0.12 + 0.55 * t) * 4.9 - 0.6; }

export function buildMixerTruck() {
  const truck = buildRoadCar({ type: 'flatbed', color: 0xf4f4f0, accent: 0xf96302 });
  const group = new THREE.Group(); group.add(truck);
  // the drum: a tilted barrel, fat in the middle, on a frame over the back axles; the chute at the back
  const prof = [[0.2, -2.1], [0.9, -1.6], [1.15, -0.6], [1.15, 0.4], [0.75, 1.5], [0.35, 1.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const dg = new THREE.LatheGeometry(prof, 28);
  const fins = [];
  for (let i = 0; i < 2; i++) for (let k = 0; k < 10; k++) { const a = i * Math.PI + k * 0.45, y = -1.6 + k * 0.33, r = 1.1 - Math.abs(y + 0.1) * 0.15; fins.push({ geo: B(0.08, 0.14, 0.4), color: 0xf96302, x: Math.cos(a) * r, y, z: Math.sin(a) * r, ry: -a }); }
  const drumGeo = mergeParts([{ geo: dg, color: 0xf4f4f0 }, ...fins]);
  const drum = new THREE.Mesh(drumGeo, PART_MAT); drum.castShadow = true;
  const tilt = new THREE.Group(); tilt.position.set(0, 2.3, -0.9); tilt.rotation.x = -Math.PI / 2 + 0.25; group.add(tilt); tilt.add(drum);
  group.add(mesh([
    { geo: B(1.8, 0.9, 0.3), color: 0x5b6068, y: 1.6, z: 1.3 }, { geo: B(1.6, 1.4, 0.25), color: 0x5b6068, y: 1.6, z: -3.0 },
    { geo: B(0.5, 0.12, 1.4), color: 0x9aa0a6, y: 1.5, z: -4.3, rx: -0.35 }, { geo: B(0.08, 0.3, 1.4), color: 0x9aa0a6, x: 0.25, y: 1.6, z: -4.3, rx: -0.35 }, { geo: B(0.08, 0.3, 1.4), color: 0x9aa0a6, x: -0.25, y: 1.6, z: -4.3, rx: -0.35 },
    { geo: CY(0.25, 0.25, 0.6, 16), color: 0x3a3d42, x: 0.9, y: 1.4, z: 1.7 },             // the water tank
  ]));
  return { group, drum, wheels: truck.userData.wheels };
}

const LOADS = new Map();
export function palletLoad(kind) {
  if (LOADS.has(kind)) return new THREE.Mesh(LOADS.get(kind), PART_MAT);
  const P = [], W = kind === 'lumber' ? 1.15 : 1.2, D = kind === 'lumber' ? 4.9 : 1.0;
  // the pallet: three runners and the deck boards
  const pal = (w, d, y = 0) => { for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) P.push({ geo: B(0.09, 0.09, d), color: 0xb08a58, x, y: y + 0.045, z: 0 }); for (let z = -d / 2 + 0.05; z <= d / 2; z += Math.max(0.16, d / 7)) P.push({ geo: B(w, 0.022, 0.1), color: 0xc9a26a, y: y + 0.1, z }); };
  if (kind === 'lumber') {
    // dunnage blocks, then a bundle of 2x6s, strapped
    for (const z of [-1.8, 0, 1.8]) P.push({ geo: B(1.15, 0.09, 0.09), color: 0x8a6a42, y: 0.045, z });
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) P.push({ geo: B(0.135, 0.038, 4.88), color: (r + c) % 3 ? 0xd9b77e : 0xcfa96c, x: -0.53 + c * 0.152, y: 0.11 + r * 0.04, z: 0 });
    for (const z of [-1.2, 1.2]) P.push({ geo: B(1.2, 0.27, 0.03), color: 0x1f3a8a, y: 0.22, z });
  } else if (kind === 'shingles') {
    pal(1.2, 1.0);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) P.push({ geo: B(0.56, 0.08, 0.98), color: r % 2 ? 0x3a3d42 : 0x44474c, x: -0.29 + c * 0.58, y: 0.15 + r * 0.085, z: 0 });
    P.push({ geo: B(1.18, 0.12, 0.02), color: 0xc8102e, y: 0.5, z: 0.5 });                  // (the wrapper's red band)
  } else if (kind === 'bricks') {
    pal(1.2, 1.0);
    P.push({ geo: B(1.16, 0.85, 0.96), color: 0xa5543a, y: 0.55 });
    for (let y = 0.2; y < 0.95; y += 0.075) P.push({ geo: B(1.17, 0.01, 0.97), color: 0xd9d2c4, y });
  } else if (kind === 'drywall') {
    for (const z of [-0.9, 0.9]) P.push({ geo: B(1.2, 0.09, 0.09), color: 0x8a6a42, y: 0.045, z });
    for (let r = 0; r < 12; r++) P.push({ geo: B(1.2, 0.014, 2.42), color: r % 2 ? 0xf2f2ee : 0xe8e8e2, y: 0.1 + r * 0.016, z: 0 });
  } else if (kind === 'windows') {
    pal(1.2, 1.0);
    for (let i = 0; i < 5; i++) { P.push({ geo: B(1.1, 1.3, 0.06), color: 0xf2efe6, y: 0.8, z: -0.35 + i * 0.17 }); P.push({ geo: B(0.9, 1.1, 0.02), color: 0x9fc2d6, y: 0.8, z: -0.35 + i * 0.17 }); }
    P.push({ geo: B(0.08, 1.4, 1.0), color: 0xc9a26a, x: -0.6, y: 0.8 }, { geo: B(0.08, 1.4, 1.0), color: 0xc9a26a, x: 0.6, y: 0.8 });
  } else {
    pal(1.2, 1.0);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) P.push({ geo: B(0.58, 0.15, 0.44), color: r % 2 ? 0xd9b13b : 0xe2be4a, x: -0.3 + c * 0.6, y: 0.2 + r * 0.155, z: (c + r) % 2 ? 0.23 : -0.23 });
  }
  const g = mergeParts(P); LOADS.set(kind, g);
  const m = new THREE.Mesh(g, PART_MAT); m.castShadow = true; return m;
}
