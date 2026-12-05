// gfx/excavator.js — a tracked hydraulic excavator (about a 14-tonne machine: 2.6 m over the tracks, cab top 2.9 m,
// boom 3.6 m, stick 2.4 m). One shared model: the construction site on the main map and the Alaska track gangs use it.
//
//   buildExcavatorModel({ body, under }) -> THREE.Group, whose userData has the moving parts:
//     house   the upper works (cab, engine, counterweight); turn it with rotation.y
//     boom    pivots on the house at (0.6, 0.6, 1.4); rotation.x < 0 raises it (rest -0.55)
//     stick   pivots at the end of the boom (z 3.6); rotation.x (rest 1.15)
//     bucket  pivots at the end of the stick (z 2.4); rotation.x (rest 0.7)
//     load    a bucketful of earth inside the bucket (hidden until set visible)
//   The front is +z. The hydraulic rams follow the arm by themselves (each re-aims between its two pins whenever
//   the world matrices are brought up to date), so whoever moves the arm only turns the three joints.
//
// Shapes: the crawler belts are a stadium extruded across, with grouser bars, rollers, the drive sprocket and the
// idler; the boom is a curved ("banana") box section and the stick a tapered one, both extruded from their side
// outline; the bucket a curved scoop with five teeth; the counterweight is rounded at the back.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const BODY = 0xf2b21a, UNDER = 0x2a2b2e, STEEL = 0x5d6168, RUBBER = 0x1d1e21, GLASS = 0x22303a, CHROME = 0xd8dde3, BLACK = 0x18191b;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);

// a side outline in (z, y) extruded `w` across x, centred on x = 0
function sideShape(pts, w, curve = 8) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) s.quadraticCurveTo(p[2], p[3], p[0], p[1]);
    else s.lineTo(p[0], p[1]);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: curve });
  // the shape lies in x (= our z) and y; the extrusion runs along z (= our x)
  g.rotateY(-Math.PI / 2);
  g.translate(w / 2, 0, 0);
  return g;
}
// a stadium (two half-circles joined by straights) in (z, y), extruded w across x
function stadium(len, r, w) {
  const s = new THREE.Shape(), h = len / 2 - r;
  s.moveTo(-h, -r); s.lineTo(h, -r); s.absarc(h, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-h, r); s.absarc(-h, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0);
  return g;
}

const mesh = (parts, shadow = true) => { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = shadow; m.receiveShadow = true; return m; };

// A hydraulic ram between pin A (on object a, local point pa) and pin B (on b, pb): a barrel from A, a chrome rod
// from B, sliding into each other. It lives in `root` and sets its own place each time matrices are updated.
const _A = new THREE.Vector3(), _Bv = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _inv = new THREE.Matrix4();
function ram(root, a, pa, b, pb, rBarrel, rRod, color) {
  const barrelLen = 0.62, rodLen = 0.62;                     // (of the distance between the pins at rest, roughly)
  const g = new THREE.Group();
  const barrel = mesh([{ geo: CYL(rBarrel, rBarrel, 1, 14), color, y: 0.5 }, { geo: CYL(rBarrel * 1.25, rBarrel * 1.25, 0.08, 14), color: STEEL, y: 0.97 }]);
  const rod = mesh([{ geo: CYL(rRod, rRod, 1, 12), color: CHROME, y: 0.5 }]);
  const eyeA = mesh([{ geo: CYL(rBarrel * 0.9, rBarrel * 0.9, rBarrel * 2.2, 12), color: STEEL, rz: Math.PI / 2 }]);
  const eyeB = mesh([{ geo: CYL(rRod * 1.5, rRod * 1.5, rRod * 3, 12), color: STEEL, rz: Math.PI / 2 }]);
  g.add(barrel, rod, eyeA, eyeB);
  root.add(g);
  const pA = new THREE.Vector3(...pa), pB = new THREE.Vector3(...pb);
  g.updateMatrixWorld = function (force) {
    a.updateWorldMatrix(true, false); b.updateWorldMatrix(true, false);
    _A.copy(pA).applyMatrix4(a.matrixWorld); _Bv.copy(pB).applyMatrix4(b.matrixWorld);
    _inv.copy(root.matrixWorld).invert();
    _A.applyMatrix4(_inv); _Bv.applyMatrix4(_inv);
    _d.subVectors(_Bv, _A);
    const L = Math.max(0.05, _d.length()); _d.divideScalar(L);
    barrel.position.copy(_A); barrel.quaternion.setFromUnitVectors(_up, _d); barrel.scale.set(1, L * barrelLen, 1);
    rod.position.copy(_Bv); rod.quaternion.setFromUnitVectors(_up, _d.clone().negate()); rod.scale.set(1, L * rodLen, 1);
    eyeA.position.copy(_A); eyeB.position.copy(_Bv);
    eyeA.quaternion.copy(barrel.quaternion); eyeB.quaternion.copy(barrel.quaternion);
    THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
  };
  return g;
}

export function buildExcavatorModel(o = {}) {
  const body = o.body ?? BODY, under = o.under ?? UNDER;
  const root = new THREE.Group();
  root.name = 'excavator';

  // ---------------------------------------------------------------- the undercarriage
  const U = [];
  const TL = 4.2, TR = 0.38, TW = 0.6, TX = 1.0, TY = 0.4;      // belt length, end radius, width, centre x, centre height
  for (const sx of [-1, 1]) {
    const x = sx * TX;
    U.push({ geo: stadium(TL, TR, TW), color: RUBBER, x, y: TY });
    // grouser bars across the shoes, top and bottom runs
    for (let z = -TL / 2 + TR; z <= TL / 2 - TR + 0.01; z += 0.21) {
      U.push({ geo: B(TW + 0.02, 0.05, 0.06), color: BLACK, x, y: TY + TR + 0.02, z });
      U.push({ geo: B(TW + 0.02, 0.05, 0.06), color: BLACK, x, y: TY - TR - 0.02, z });
    }
    // the track frame inside the belt, the idler (front), the drive sprocket (back), the rollers
    U.push({ geo: B(TW * 0.55, 0.42, TL - 2 * TR - 0.1), color: under, x: x - sx * 0.02, y: TY + 0.02 });
    U.push({ geo: CYL(TR - 0.06, TR - 0.06, TW + 0.04, 18), color: STEEL, x, y: TY, z: TL / 2 - TR, rz: Math.PI / 2 });
    U.push({ geo: CYL(TR - 0.03, TR - 0.03, TW * 0.5, 12), color: STEEL, x: x + sx * (TW / 2 - 0.05), y: TY, z: -(TL / 2 - TR), rz: Math.PI / 2 });
    for (let i = 0; i < 9; i++) U.push({ geo: B(0.06, 0.06, 0.14), color: STEEL, x: x + sx * (TW / 2 + 0.02), y: TY + (TR - 0.1) * Math.cos(i * Math.PI / 4.5), z: -(TL / 2 - TR) + (TR - 0.1) * Math.sin(i * Math.PI / 4.5) });
    for (let i = 0; i < 5; i++) U.push({ geo: CYL(0.11, 0.11, TW * 0.7, 12), color: STEEL, x, y: TY - TR + 0.13, z: -1.2 + i * 0.6, rz: Math.PI / 2 });
    for (let i = 0; i < 2; i++) U.push({ geo: CYL(0.08, 0.08, TW * 0.5, 10), color: STEEL, x, y: TY + TR - 0.1, z: -0.5 + i * 1.0, rz: Math.PI / 2 });
  }
  // the car body between the frames and the slewing ring on it
  U.push({ geo: B(2 * TX - TW + 0.1, 0.42, 2.0), color: under, y: 0.82 });
  U.push({ geo: CYL(0.95, 1.0, 0.24, 28), color: BLACK, y: 1.16 });
  // a blade? no: this is a plain digger; a step each side at the cab
  root.add(mesh(U));

  // ---------------------------------------------------------------- the upper works
  const house = new THREE.Group();
  house.position.set(0, 1.3, 0);
  const H = [];
  // the deck: one plate under everything, the back rounded with the counterweight
  H.push({ geo: B(2.45, 0.14, 3.0), color: under, y: 0.07, z: -0.25 });
  // the counterweight: rounded at the back (seen from above), black-and-yellow at the corners
  {
    H.push({ geo: B(2.45, 0.82, 0.5), color: body, y: 0.55, z: -1.72 });
    const cw = new THREE.CylinderGeometry(1.225, 1.225, 0.82, 24, 1, false, Math.PI / 2, Math.PI);
    cw.scale(1, 1, 0.32);
    H.push({ geo: cw, color: body, y: 0.55, z: -1.97 });
    H.push({ geo: B(2.47, 0.06, 0.9), color: BLACK, y: 0.97, z: -1.95 });
  }
  // the engine hood behind the cab: sloping down to the back, louvres in its side
  H.push({ geo: sideShape([[-1.75, 0.14], [-0.35, 0.14], [-0.35, 1.32], [-0.9, 1.36], [-1.75, 1.18]], 2.4), color: body });
  for (let i = 0; i < 5; i++) for (const sx of [-1.205, 1.205]) H.push({ geo: B(0.02, 0.07, 0.9), color: BLACK, x: sx, y: 0.6 + i * 0.12, z: -1.1 });
  H.push({ geo: B(2.42, 0.05, 1.3), color: STEEL, y: 1.29, z: -1.0, rx: -0.12 });                      // the grille on top
  // the exhaust stack and the air intake
  H.push({ geo: CYL(0.06, 0.06, 0.55, 12), color: BLACK, x: 0.8, y: 1.6, z: -0.7 });
  H.push({ geo: CYL(0.09, 0.09, 0.3, 12), color: STEEL, x: 0.45, y: 1.45, z: -0.75 });
  // the right-hand front: the hydraulic tank and the tool box, lower than the cab, with a handrail
  H.push({ geo: sideShape([[-0.35, 0.14], [1.28, 0.14], [1.28, 0.62], [0.9, 0.95], [-0.35, 0.95]], 0.95), color: body, x: 0.72 });
  for (const z of [-0.25, 0.85]) H.push({ geo: CYL(0.025, 0.025, 0.45, 8), color: BLACK, x: 1.17, y: 1.17, z });
  H.push({ geo: CYL(0.025, 0.025, 1.12, 8), color: BLACK, x: 1.17, y: 1.4, z: 0.3, rx: Math.PI / 2 });
  // the bracket at the front of the deck the boom rams push from
  H.push({ geo: B(0.62, 0.42, 0.5), color: under, x: 0.6, y: 0.25, z: 1.45 });
  // the boom foot: two cheeks either side of the pivot
  for (const sx of [0.36, 0.84]) H.push({ geo: B(0.1, 0.75, 0.75), color: body, x: sx, y: 0.5, z: 1.32 });
  // the cab: a frame of black pillars, tinted glass all round, a roof that overhangs, the door on the left
  const CX = -0.66, CZ = 0.82, CW = 1.0, CD = 1.45, CH = 1.62, CY = 0.14;
  H.push({ geo: B(CW, 0.5, CD), color: body, x: CX, y: CY + 0.25, z: CZ });                      // the lower panels
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) H.push({ geo: B(0.07, CH - 0.5, 0.07), color: BLACK, x: CX + px * (CW / 2 - 0.035), y: CY + 0.5 + (CH - 0.5) / 2, z: CZ + pz * (CD / 2 - 0.035) });
  H.push({ geo: B(0.07, CH - 0.5, 0.07), color: BLACK, x: CX - CW / 2 + 0.035, y: CY + 0.5 + (CH - 0.5) / 2, z: CZ - 0.05 });  // the door's back edge
  H.push({ geo: B(CW - 0.1, CH - 0.56, 0.03), color: GLASS, x: CX, y: CY + 0.5 + (CH - 0.5) / 2, z: CZ + CD / 2 - 0.02 });   // windscreen
  H.push({ geo: B(CW - 0.1, CH - 0.56, 0.03), color: GLASS, x: CX, y: CY + 0.5 + (CH - 0.5) / 2, z: CZ - CD / 2 + 0.02 });
  for (const sx of [-1, 1]) H.push({ geo: B(0.03, CH - 0.56, CD - 0.1), color: GLASS, x: CX + sx * (CW / 2 - 0.02), y: CY + 0.5 + (CH - 0.5) / 2, z: CZ });
  H.push({ geo: B(CW + 0.12, 0.08, CD + 0.14), color: body, x: CX, y: CY + CH + 0.04, z: CZ + 0.03 });                       // the roof
  H.push({ geo: B(0.04, 0.04, 0.22), color: STEEL, x: CX - CW / 2 - 0.03, y: CY + 0.95, z: CZ + 0.35 });                    // the door handle
  H.push({ geo: CYL(0.06, 0.07, 0.11, 12), color: 0xe8742c, x: CX + 0.3, y: CY + CH + 0.14, z: CZ - 0.5 });                // the beacon
  H.push({ geo: B(0.03, 0.18, 0.14), color: BLACK, x: CX - CW / 2 - 0.22, y: CY + 1.2, z: CZ + 0.62 });                    // a mirror on its arm
  H.push({ geo: B(0.2, 0.02, 0.02), color: BLACK, x: CX - CW / 2 - 0.11, y: CY + 1.2, z: CZ + 0.62 });
  // inside: a seat and the two joysticks
  H.push({ geo: B(0.45, 0.12, 0.45), color: 0x2a2b2e, x: CX, y: CY + 0.56, z: CZ - 0.1 }, { geo: B(0.45, 0.6, 0.1), color: 0x2a2b2e, x: CX, y: CY + 0.9, z: CZ - 0.33 });
  for (const sx of [-0.3, 0.3]) H.push({ geo: CYL(0.02, 0.02, 0.22, 6), color: BLACK, x: CX + sx, y: CY + 0.72, z: CZ + 0.1 });
  // the step up to the cab (on the track frame's side the house turns over, so it is a plate under the door)
  H.push({ geo: B(0.32, 0.04, 0.45), color: STEEL, x: CX - CW / 2 - 0.12, y: 0.02, z: CZ });
  house.add(mesh(H));

  // ---------------------------------------------------------------- the arm
  const boom = new THREE.Group();
  boom.position.set(0.6, 0.6, 1.4);
  boom.rotation.x = -0.55;
  // the boom: a curved box section, deepest at the knuckle, with the pins at its two ends
  boom.add(mesh([
    { geo: sideShape([[-0.22, -0.22], [1.55, 0.18, 0.8, 0.12], [3.62, -0.16, 2.7, 0.2], [3.72, 0.16], [1.75, 0.82, 2.9, 0.62], [-0.28, 0.26, 0.6, 0.62]], 0.42, 12), color: body },
    { geo: CYL(0.13, 0.13, 0.5, 14), color: STEEL, rz: Math.PI / 2 },
    { geo: CYL(0.11, 0.11, 0.48, 14), color: STEEL, z: 3.6, rz: Math.PI / 2 },
    { geo: CYL(0.09, 0.09, 0.5, 12), color: STEEL, y: -0.16, z: 1.5, rz: Math.PI / 2 },             // (the boom ram's pin)
    { geo: CYL(0.08, 0.08, 0.5, 12), color: STEEL, y: 0.72, z: 1.6, rz: Math.PI / 2 },              // (the stick ram's pin)
    { geo: B(0.44, 0.1, 0.4), color: body, y: 0.68, z: 1.6 },
    // hoses along its top
    ...[0.12, -0.12].flatMap((x) => [
      { geo: CYL(0.025, 0.025, 1.55, 6), color: BLACK, x, y: 0.5, z: 0.55, rx: Math.PI / 2 - 0.27 },
      { geo: CYL(0.025, 0.025, 2.0, 6), color: BLACK, x, y: 0.52, z: 2.7, rx: Math.PI / 2 + 0.33 },
    ]),
  ]));
  const stick = new THREE.Group();
  stick.position.set(0, 0, 3.6);
  stick.rotation.x = 1.15;
  // the stick: tapered, with a short tail behind the pivot for the stick ram
  stick.add(mesh([
    { geo: sideShape([[-0.55, 0.1], [-0.4, -0.2], [2.45, -0.12], [2.45, 0.1], [0.3, 0.32], [-0.5, 0.36]], 0.32), color: body },
    { geo: CYL(0.08, 0.08, 0.4, 12), color: STEEL, y: 0.26, z: -0.45, rz: Math.PI / 2 },
    { geo: CYL(0.07, 0.07, 0.42, 12), color: STEEL, y: 0.22, z: 0.35, rz: Math.PI / 2 },
    { geo: B(0.12, 0.1, 0.5), color: STEEL, y: 0.06, z: 2.05 },                                    // the bucket link
  ]));
  const bucket = new THREE.Group();
  bucket.position.set(0, 0, 2.4);
  bucket.rotation.x = 0.7;
  // the bucket: a curved back, two side plates, the cutting edge and five teeth (open toward +z, below the pin)
  const back = sideShape([[-0.12, 0.12], [0.18, 0.15], [0.62, -0.18, 0.55, 0.05], [0.72, -0.78, 0.78, -0.48], [0.62, -0.8], [0.5, -0.5, 0.62, -0.62], [0.1, 0.02, 0.38, -0.12]], 0.95, 10);
  const parts = [{ geo: back, color: body }];
  for (const sx of [-1, 1]) parts.push({ geo: sideShape([[-0.12, 0.12], [0.18, 0.15], [0.62, -0.18, 0.55, 0.05], [0.72, -0.78, 0.78, -0.48], [0.25, -0.55], [-0.05, -0.1]], 0.05, 8), color: body, x: sx * 0.47 });
  parts.push({ geo: B(0.95, 0.06, 0.16), color: STEEL, y: -0.79, z: 0.66, rx: 0.4 });
  for (let i = 0; i < 5; i++) parts.push({ geo: CYL(0.035, 0.06, 0.22, 6), color: STEEL, x: -0.38 + i * 0.19, y: -0.82, z: 0.52, rx: -1.95 });
  parts.push({ geo: CYL(0.08, 0.08, 0.5, 12), color: STEEL, rz: Math.PI / 2 });
  parts.push({ geo: CYL(0.06, 0.06, 0.5, 12), color: STEEL, y: 0.14, z: -0.18, rz: Math.PI / 2 });     // (the bucket ram's link pin)
  bucket.add(mesh(parts));
  // a bucketful of earth (shown after a scoop): a mound inside the scoop
  const lg = new THREE.SphereGeometry(0.42, 12, 8); lg.scale(1.05, 0.62, 0.8);
  const load = mesh([{ geo: lg, color: 0x6b5638, y: -0.38, z: 0.34 }], false);
  load.visible = false;
  bucket.add(load);

  stick.add(bucket); boom.add(stick); house.add(boom); root.add(house);
  // the rams, last (so the joints are up to date when they aim themselves): two lifting the boom, one each for
  // the stick and the bucket
  for (const sx of [-0.14, 0.14]) ram(root, house, [0.6 + sx, 0.3, 1.62], boom, [sx, -0.16, 1.5], 0.085, 0.05, body);
  ram(root, boom, [0, 0.74, 1.6], stick, [0, 0.26, -0.45], 0.08, 0.045, body);
  ram(root, stick, [0, 0.24, 0.35], bucket, [0, 0.14, -0.18], 0.07, 0.04, body);

  root.userData = {
    kind: 'excavator', name: 'the excavator', operated: false,
    house, boom, stick, bucket, load, cab: house, cabSeat: [CX, 0.6, CZ - 0.1],
    rest: { boom: -0.55, stick: 1.15, bucket: 0.7 },
  };
  return root;
}
