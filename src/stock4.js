// stock4.js — four more fun consist sets: jet transport, Grand Prix Express,
// the Candy Express, and the Texas Crusher monster-truck train. Same
// conventions as stock2.js: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, domeGeo } from './shapes.js';

// --- shared palette ----------------------------------------------------------
const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const ROOF = 0x55555c;
const WHITE = 0xf4f4f6;
const HEADLIGHT = 0xfff6cc;
const DARKGLASS = 0x1d232b;
const GLASS = 0x9fd8f0;

// --- local helpers (same pattern as stock2.js) --------------------------------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2); // axle along X
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d, flatShading: true });

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

// standard two-axle freight bogie at local z position
function addBogie(group, wheels, z, wheelR = 0.4) {
  const frame = bodyMesh([
    { geo: B(1.7, 0.35, 2.2), color: BLACK, y: wheelR + 0.25, z },
  ]);
  group.add(frame);
  for (const dz of [-0.75, 0.75]) {
    const axle = new THREE.Mesh(wheelGeo(Math.max(0.08, wheelR * 0.22)), wheelMat);
    axle.position.set(0, wheelR, z + dz);
    axle.scale.x = 3.5;
    group.add(axle);
    wheels.push({ mesh: axle, r: wheelR });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo(wheelR), wheelMat);
      w.position.set(side * 0.45, wheelR, z + dz);
      group.add(w);
      wheels.push({ mesh: w, r: wheelR });
      const flange = new THREE.Mesh(wheelGeo(wheelR * 1.16), wheelMat);
      flange.position.set(side * 0.30, wheelR, z + dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: wheelR });
    }
  }
}

function mod(i, n) { return ((i % n) + n) % n; }

// =============================== JET FLAT ===================================
// heavy flatcar hauling a gray fighter jet, chained down for the ride
const JET_GRAYS = [0x9aa0a8, 0x848a93, 0xaab0b8]; // livery shade varies by i
export function buildJetFlat(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const JET = JET_GRAYS[mod(i, JET_GRAYS.length)];
  const NOSE = 0x4a4f57; // dark radome
  const parts = [
    { geo: B(2.7, 0.55, 11.6), color: 0x2c2c30, y: 1.05 },                 // heavy frame
    { geo: B(2.6, 0.16, 11.4), color: DARK, y: 1.4 },                      // deck plate
    // wooden shipping cradles under the fuselage
    { geo: B(1.5, 0.42, 0.8), color: 0x6e4a30, y: 1.66, z: 1.4 },
    { geo: B(1.5, 0.42, 0.8), color: 0x6e4a30, y: 1.66, z: -1.6 },
    // --- the jet (F-19 style), nose forward (+Z) ---
    { geo: C(0.42, 5.6, 12), color: JET, y: 2.1, z: -0.2, rx: Math.PI / 2 },          // fuselage
    { geo: new THREE.ConeGeometry(0.42, 1.6, 12), color: NOSE, y: 2.1, z: 3.4, rx: Math.PI / 2 }, // pointed nose cone
    { geo: domeGeo(0.3, 10), color: DARKGLASS, y: 2.42, z: 1.5, sx: 0.8, sz: 1.9 },   // bubble canopy
    // swept delta wings: wide root at the body, tip shifted rearward
    { geo: taperBoxGeo(0.14, 2.8, 0.08, 0.8, 2.3, -1.0), color: JET, x: 1.15, y: 2.0, z: -1.0, rz: -Math.PI / 2 },
    { geo: taperBoxGeo(0.14, 2.8, 0.08, 0.8, 2.3, -1.0), color: JET, x: -1.15, y: 2.0, z: -1.0, rz: Math.PI / 2 },
    // twin canted tail fins, swept back
    { geo: taperBoxGeo(0.08, 1.2, 0.06, 0.5, 1.0, -0.45), color: JET, x: 0.42, y: 2.95, z: -2.4, rz: -0.38 },
    { geo: taperBoxGeo(0.08, 1.2, 0.06, 0.5, 1.0, -0.45), color: JET, x: -0.42, y: 2.95, z: -2.4, rz: 0.38 },
    // engine intakes + twin nozzles
    { geo: B(0.34, 0.34, 0.8), color: 0x33373d, x: 0.52, y: 1.95, z: 0.6 },
    { geo: B(0.34, 0.34, 0.8), color: 0x33373d, x: -0.52, y: 1.95, z: 0.6 },
    { geo: C(0.2, 0.45, 10), color: 0x26262a, x: 0.24, y: 2.0, z: -3.1, rx: Math.PI / 2 },
    { geo: C(0.2, 0.45, 10), color: 0x26262a, x: -0.24, y: 2.0, z: -3.1, rx: Math.PI / 2 },
  ];
  // tie-down hints: anchor blocks on the deck edge + chains leaning to the jet
  for (const zc of [1.4, -1.6]) {
    for (const side of [-1, 1]) {
      parts.push({ geo: B(0.18, 0.16, 0.3), color: BLACK, x: side * 1.15, y: 1.56, z: zc });
      parts.push({ geo: B(0.05, 0.95, 0.05), color: 0x33373d, x: side * 0.92, y: 2.0, z: zc, rz: side * 0.55 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.42);
  addBogie(group, wheels, -4.2, 0.42);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 3.6 };
}

// =============================== GRAND PRIX =================================
// 'Grand Prix Express' racing-livery diesel: white with a big red sweep,
// checkered-flag band, low nose and a rear roof spoiler on struts
export function buildF1Loco() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xd61f2c;
  const parts = [
    { geo: B(2.7, 0.5, 12), color: DARK, y: 1.0 },                              // frame
    { geo: B(2.6, 2.6, 10.0), color: WHITE, y: 2.6, z: -0.5 },                  // carbody
    { geo: B(2.66, 0.75, 10.0), color: RED, y: 1.85, z: -0.5 },                 // red skirt sweep
    { geo: B(2.7, 0.42, 5.6), color: RED, y: 2.6, z: -2.6, rx: 0.14 },          // rising red sweep
    { geo: taperBoxGeo(2.6, 2.0, 2.2, 1.0, 1.3, 0.4), color: WHITE, y: 1.95, z: 5.0 }, // low racing nose
    { geo: B(2.3, 0.45, 0.9), color: RED, y: 1.7, z: 5.55 },                    // red nose tip band
    { geo: B(2.1, 0.7, 0.16), color: DARKGLASS, y: 3.5, z: 4.42, rx: -0.5 },    // raked windshield
    { geo: B(2.66, 0.5, 1.6), color: DARKGLASS, y: 3.4, z: 3.4 },               // cab side windows
    { geo: B(0.4, 0.3, 0.12), color: HEADLIGHT, x: 0.7, y: 2.15, z: 6.0 },      // headlights
    { geo: B(0.4, 0.3, 0.12), color: HEADLIGHT, x: -0.7, y: 2.15, z: 6.0 },
    { geo: roofGeo(2.6, 0.3, 9.8), color: 0xd8dade, y: 3.9, z: -0.5 },          // rounded roof
    { geo: C(0.18, 0.4, 8), color: BLACK, y: 4.05, z: -1.6 },                   // exhaust stack
    // rear SPOILER WING on struts, like a race car tail
    { geo: B(0.12, 0.6, 0.12), color: BLACK, x: 0.85, y: 4.2, z: -5.0 },
    { geo: B(0.12, 0.6, 0.12), color: BLACK, x: -0.85, y: 4.2, z: -5.0 },
    { geo: B(3.0, 0.12, 1.0), color: RED, y: 4.56, z: -5.0 },                   // wing plank
    { geo: B(0.12, 0.45, 1.2), color: WHITE, x: 1.46, y: 4.45, z: -5.0 },       // endplates
    { geo: B(0.12, 0.45, 1.2), color: WHITE, x: -1.46, y: 4.45, z: -5.0 },
    { geo: B(1.8, 0.9, 2.8), color: BLACK, y: 0.6 },                            // fuel tank
  ];
  // checkered-flag hint band: alternating tiny black/white boxes down each flank
  for (let k = 0; k < 12; k++) {
    parts.push({ geo: B(2.68, 0.28, 0.5), color: k % 2 === 0 ? BLACK : WHITE, y: 3.3, z: -5.0 + k * 0.85 });
  }
  // side-pod vents along the lower flanks
  for (const zd of [-3.8, -2.6, -1.4]) {
    parts.push({ geo: B(0.1, 0.6, 0.8), color: 0x33373d, x: 1.32, y: 2.4, z: zd });
    parts.push({ geo: B(0.1, 0.6, 0.8), color: 0x33373d, x: -1.32, y: 2.4, z: zd });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.45);
  addBogie(group, wheels, -4.2, 0.45);
  return {
    group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.7,
    stack: new THREE.Vector3(0, 4.3, -1.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.5, 3.4),
  };
}

// open flatcar carrying TWO little F1 race cars, chocked and railed in
const F1_COLORS = [0xd1322a, 0x2a5bd7, 0xc9cdd4, 0xf57f17, 0x1f8a3d]; // red/blue/silver/orange/green
export function buildF1Carrier(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const deckTop = 1.39;
  const parts = [
    { geo: B(2.5, 0.45, 10.6), color: BLACK, y: 1.0 },               // frame
    { geo: B(2.6, 0.16, 10.4), color: 0x4a4a50, y: 1.31 },           // steel deck
    // low side + end rails
    { geo: B(0.1, 0.35, 10.2), color: ROOF, x: 1.25, y: 1.56 },
    { geo: B(0.1, 0.35, 10.2), color: ROOF, x: -1.25, y: 1.56 },
    { geo: B(2.6, 0.35, 0.1), color: ROOF, y: 1.56, z: 5.15 },
    { geo: B(2.6, 0.35, 0.1), color: ROOF, y: 1.56, z: -5.15 },
  ];
  // two F1 cars on deck, body colors rotating with i
  let carIdx = 0;
  for (const z0 of [2.6, -2.6]) {
    const cc = F1_COLORS[mod(i + carIdx, F1_COLORS.length)];
    parts.push({ geo: B(0.56, 0.28, 2.0), color: cc, y: deckTop + 0.34, z: z0 - 0.1 });   // monocoque
    parts.push({ geo: B(0.9, 0.26, 1.0), color: cc, y: deckTop + 0.33, z: z0 - 0.3 });    // side pods
    parts.push({ geo: taperBoxGeo(0.5, 1.1, 0.16, 0.5, 0.4), color: cc, y: deckTop + 0.62, z: z0 - 0.7 }); // engine cover
    parts.push({ geo: taperBoxGeo(0.46, 0.3, 0.14, 0.18, 1.2), color: cc, y: deckTop + 0.42, z: z0 + 1.0, rx: Math.PI / 2 }); // long nose cone
    parts.push({ geo: B(1.1, 0.06, 0.36), color: 0x26262a, y: deckTop + 0.16, z: z0 + 1.65 }); // front wing
    parts.push({ geo: B(0.06, 0.3, 0.06), color: 0x26262a, y: deckTop + 0.66, z: z0 - 1.2 }); // wing strut
    parts.push({ geo: B(0.95, 0.07, 0.34), color: 0x26262a, y: deckTop + 0.85, z: z0 - 1.25 }); // rear wing
    parts.push({ geo: domeGeo(0.12, 8), color: WHITE, y: deckTop + 0.6, z: z0 + 0.15 });  // driver helmet dot
    // exposed fat black wheels + chocks fore and aft
    for (const side of [-1, 1]) {
      parts.push({ geo: C(0.24, 0.2, 10), color: 0x141416, x: side * 0.52, y: deckTop + 0.24, z: z0 + 0.75, rz: Math.PI / 2 });
      parts.push({ geo: C(0.26, 0.24, 10), color: 0x141416, x: side * 0.52, y: deckTop + 0.26, z: z0 - 0.85, rz: Math.PI / 2 });
      parts.push({ geo: B(0.18, 0.12, 0.14), color: DARK, x: side * 0.52, y: deckTop + 0.06, z: z0 + 1.05 });
      parts.push({ geo: B(0.18, 0.12, 0.14), color: DARK, x: side * 0.52, y: deckTop + 0.06, z: z0 - 1.15 });
    }
    carIdx++;
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.7, 0.36);
  addBogie(group, wheels, -3.7, 0.36);
  return { group, wheels, length: 11, bogieSpacing: 7.4, topY: 2.4 };
}

// =============================== CANDY EXPRESS ==============================
// 'Candy Express' glossy red & yellow switcher with a giant round candy on
// the nose and a candy-stripe skirt band
const CANDY_COLORS = [0xd1322a, 0xf6c211, 0x2a5bd7, 0x1f8a3d, 0xf57f17, 0x6b4226]; // red/yellow/blue/green/orange/brown
export function buildCandyLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xd1322a;
  const YELLOW = 0xf6c211;
  const CHOC = 0x7a4a21;
  const parts = [
    { geo: B(2.4, 0.45, 10.4), color: DARK, y: 1.0 },                          // frame
    { geo: B(2.4, 0.5, 0.35), color: YELLOW, y: 1.0, z: 5.05 },                // yellow buffer beams
    { geo: B(2.4, 0.5, 0.35), color: YELLOW, y: 1.0, z: -5.05 },
    { geo: B(2.2, 1.5, 5.8), color: RED, y: 2.25, z: 1.2 },                    // long hood
    { geo: roofGeo(2.2, 0.25, 5.8, 8), color: YELLOW, y: 3.0, z: 1.2 },        // rounded yellow hood top
    { geo: B(2.5, 2.0, 2.6), color: YELLOW, y: 2.55, z: -3.0 },                // cab
    { geo: B(2.56, 0.55, 1.6), color: GLASS, y: 3.1, z: -3.0 },                // cab side windows
    { geo: B(1.8, 0.55, 2.66), color: GLASS, y: 3.1, z: -3.0 },                // front/rear windows
    { geo: roofGeo(2.7, 0.3, 2.8, 8), color: RED, y: 3.55, z: -3.0 },          // red cab roof
    // GIANT round candy mounted on the nose, face forward
    { geo: C(0.95, 0.5, 14), color: CHOC, y: 2.3, z: 4.35, rx: Math.PI / 2 },  // candy drum
    // white lowercase m hint: three legs + two humps on the candy face
    { geo: B(0.1, 0.34, 0.05), color: WHITE, x: -0.28, y: 2.2, z: 4.62 },
    { geo: B(0.1, 0.34, 0.05), color: WHITE, y: 2.2, z: 4.62 },
    { geo: B(0.1, 0.34, 0.05), color: WHITE, x: 0.28, y: 2.2, z: 4.62 },
    { geo: B(0.2, 0.1, 0.05), color: WHITE, x: -0.14, y: 2.4, z: 4.62 },
    { geo: B(0.2, 0.1, 0.05), color: WHITE, x: 0.14, y: 2.4, z: 4.62 },
    { geo: B(0.3, 0.22, 0.12), color: HEADLIGHT, x: 0.72, y: 2.9, z: 4.12 },   // headlights beside the candy
    { geo: B(0.3, 0.22, 0.12), color: HEADLIGHT, x: -0.72, y: 2.9, z: 4.12 },
    { geo: C(0.14, 0.5, 8), color: BLACK, y: 3.3, z: 0.4 },                    // exhaust stack
    { geo: C(0.2, 0.08, 8), color: BLACK, y: 3.58, z: 0.4 },                   // stack cap
  ];
  // candy-stripe band running the length of the frame skirt
  for (let k = 0; k < 12; k++) {
    parts.push({ geo: B(2.46, 0.3, 0.42), color: k % 2 === 0 ? RED : WHITE, y: 1.5, z: -4.0 + k * 0.75 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.3, 0.38);
  addBogie(group, wheels, -3.3, 0.38);
  return {
    group, wheels, length: 11, bogieSpacing: 6.6, topY: 3.85,
    stack: new THREE.Vector3(0, 3.65, 0.4), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.1, -3.0),
  };
}

// candy car: a fat lens-shaped candy shell on its side riding a low flat
// frame; every 3rd car is instead an open vat heaped with little candies
const candySphereGeo = new THREE.SphereGeometry(0.2, 8, 6);
// deterministic candy-heap scatter (x, z) inside the vat
const VAT_SCATTER = [
  [0.6, -1.8], [-0.5, -1.2], [0.2, -0.4], [-0.7, 0.3], [0.5, 0.9],
  [-0.2, 1.6], [0.8, 1.9], [-0.8, -2.0], [0.0, -2.3], [0.3, 2.3],
  [-0.4, -0.1], [0.7, -0.9], [-0.75, 1.1], [0.05, 1.15],
];
export function buildCandyCar(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const isVat = mod(i, 3) === 2;
  const parts = [
    { geo: B(2.4, 0.3, 8.6), color: BLACK, y: 1.0 },                 // frame
    { geo: B(2.5, 0.25, 8.2), color: 0x4a4a50, y: 1.28 },            // low flat deck
  ];
  let topY;
  if (!isVat) {
    // fat lens-shaped candy shell on its side, faces looking out left/right
    const sc = CANDY_COLORS[mod(i, CANDY_COLORS.length)];
    parts.push({ geo: C(1.25, 1.4, 14), color: sc, y: 2.65, rz: Math.PI / 2 });        // shell drum
    parts.push({ geo: C(0.9, 0.2, 14), color: sc, x: 0.75, y: 2.65, rz: Math.PI / 2 }); // lens bulge faces
    parts.push({ geo: C(0.9, 0.2, 14), color: sc, x: -0.75, y: 2.65, rz: Math.PI / 2 });
    // cradle blocks holding the shell
    parts.push({ geo: B(1.7, 0.5, 0.4), color: DARK, y: 1.62, z: 0.9 });
    parts.push({ geo: B(1.7, 0.5, 0.4), color: DARK, y: 1.62, z: -0.9 });
    // small white lowercase m on each face: three legs + two humps
    for (const side of [-1, 1]) {
      const fx = side * 0.88;
      for (const zl of [-0.26, 0, 0.26]) {
        parts.push({ geo: B(0.06, 0.34, 0.1), color: WHITE, x: fx, y: 2.5, z: zl });
      }
      parts.push({ geo: B(0.06, 0.1, 0.18), color: WHITE, x: fx, y: 2.72, z: 0.13 });
      parts.push({ geo: B(0.06, 0.1, 0.18), color: WHITE, x: fx, y: 2.72, z: -0.13 });
    }
    topY = 4.0;
  } else {
    // open vat heaped with little candies
    parts.push({ geo: taperBoxGeo(2.0, 5.4, 2.5, 6.4, 1.5), color: 0x5a5f68, y: 2.05 }); // flared vat tub
    parts.push({ geo: B(2.62, 0.14, 6.55), color: 0xd6679a, y: 2.85 });                  // candy-pink rim
    parts.push({ geo: taperBoxGeo(1.9, 5.0, 0.9, 2.6, 0.6), color: 0xf2e8da, y: 3.0 });  // sugar heap base
    for (let k = 0; k < VAT_SCATTER.length; k++) {
      parts.push({
        geo: candySphereGeo, color: CANDY_COLORS[mod(i + k, CANDY_COLORS.length)],
        x: VAT_SCATTER[k][0], y: 3.2 + (k % 3) * 0.06, z: VAT_SCATTER[k][1],
      });
    }
    topY = 3.5;
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.9, 0.34);
  addBogie(group, wheels, -2.9, 0.34);
  return { group, wheels, length: 9, bogieSpacing: 5.8, topY };
}

// =============================== TEXAS CRUSHER =============================
// Monster-truck show train: a bold flame-liveried loco hauling open flatcars,
// each carrying one big brightly-painted monster truck with its name on the
// flanks — headed to the arena over in monsterarena.js.

// Bright nameplate decal with flame licks, shown on BOTH flanks (faces ±X).
// Returns a small group of two planes so the name reads upright on each side.
function nameDecal(text, opt = {}) {
  const flames = opt.flames !== false;
  const W = 512, H = flames ? 192 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#15120f';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = opt.accent || '#ffb422';
  ctx.lineWidth = 9; ctx.strokeRect(6, 6, W - 12, H - 12);
  if (flames) {
    const n = 7, fw = W / n;
    for (let k = 0; k <= n; k++) {
      const fx = k * fw;
      ctx.fillStyle = '#f2641e';                 // outer orange lick
      ctx.beginPath();
      ctx.moveTo(fx - fw * 0.55, H);
      ctx.quadraticCurveTo(fx - fw * 0.15, H * 0.5, fx, H * 0.34);
      ctx.quadraticCurveTo(fx + fw * 0.15, H * 0.5, fx + fw * 0.55, H);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23a';                 // inner yellow lick
      ctx.beginPath();
      ctx.moveTo(fx - fw * 0.3, H);
      ctx.quadraticCurveTo(fx - fw * 0.08, H * 0.66, fx, H * 0.56);
      ctx.quadraticCurveTo(fx + fw * 0.08, H * 0.66, fx + fw * 0.3, H);
      ctx.closePath(); ctx.fill();
    }
  }
  // bold name, shrunk to fit the panel width
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = 104;
  ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  while (ctx.measureText(text).width > W - 44 && size > 18) {
    size -= 4; ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  }
  const ty = flames ? H * 0.33 : H * 0.5;
  ctx.lineWidth = Math.max(5, size * 0.09);
  ctx.strokeStyle = '#15120f'; ctx.strokeText(text, W / 2, ty);
  ctx.fillStyle = opt.fg || '#ffffff'; ctx.fillText(text, W / 2, ty);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  const w = opt.w || 3.0, h = opt.h || w * H / W;
  const geo = new THREE.PlaneGeometry(w, h);
  const g = new THREE.Group();
  const x = opt.x || 1.0;
  const r = new THREE.Mesh(geo, mat); r.rotation.y = Math.PI / 2;  r.position.x = x;
  const l = new THREE.Mesh(geo, mat); l.rotation.y = -Math.PI / 2; l.position.x = -x;
  g.add(r, l);
  g.position.set(0, opt.y || 0, opt.z || 0);
  return g;
}

// truck liveries — body / accent paint + the name painted on each door
const MONSTER_TRUCKS = [
  { name: 'TEXAS CRUSHER', body: 0xe8431f, accent: 0xffb422 },  // red & orange flames
  { name: 'EL TORO',       body: 0x1f6fe8, accent: 0xffd23a },  // bull blue
];

// one big monster truck built into `parts`, centered, nose toward +Z, resting
// on a deck whose top surface is at y=deckTop. Returns its topY.
function addMonsterTruck(parts, t, deckTop) {
  const TIRE = 0x18181b, GLASS_D = DARKGLASS;
  const tireR = 0.74, axY = deckTop + tireR;       // fat tires rest on the deck
  const bodyY = deckTop + 1.72;                     // raised body center
  // chassis rails
  for (const sx of [-1, 1]) {
    parts.push({ geo: B(0.34, 0.34, 4.4), color: DARK, x: sx * 0.5, y: deckTop + 0.62 });
  }
  // axles, diffs, coil-overs, and the four giant knobby tires
  for (const az of [1.55, -1.55]) {
    parts.push({ geo: C(0.14, 2.34, 8), color: 0x202024, y: axY, z: az, rz: Math.PI / 2 }); // live axle
    parts.push({ geo: B(0.5, 0.5, 0.5), color: t.accent, y: axY, z: az });                  // pumpkin diff
    for (const sx of [-1, 1]) {
      parts.push({ geo: C(0.08, 1.25, 6), color: t.accent, x: sx * 0.86, y: axY + 0.55, z: az, rx: sx * 0.16 }); // shock
      // tire: tread drum + slightly proud sidewall + bright accent rim
      parts.push({ geo: C(tireR, 0.62, 16), color: TIRE, x: sx * 1.0, y: axY, z: az, rz: Math.PI / 2 });
      parts.push({ geo: C(tireR + 0.05, 0.5, 16), color: TIRE, x: sx * 1.0, y: axY, z: az, rz: Math.PI / 2 });
      parts.push({ geo: C(0.27, 0.66, 10), color: t.accent, x: sx * 1.0, y: axY, z: az, rz: Math.PI / 2 });
      parts.push({ geo: C(0.1, 0.7, 8), color: 0x101012, x: sx * 1.0, y: axY, z: az, rz: Math.PI / 2 }); // hub cap
      // a few tread lugs for a knobby read
      for (const a of [0.4, 1.7, 3.0, 4.3]) {
        parts.push({ geo: B(0.66, 0.16, 0.16), color: TIRE, x: sx * 1.0, y: axY + Math.sin(a) * (tireR + 0.02), z: az + Math.cos(a) * (tireR + 0.02), rx: -a });
      }
    }
  }
  // body shell, rocker stripe, sloped hood, blower scoop
  parts.push({ geo: B(2.0, 1.0, 4.2), color: t.body, y: bodyY });                  // main tub
  parts.push({ geo: B(2.04, 0.18, 4.22), color: t.accent, y: bodyY - 0.42 });      // rocker stripe
  parts.push({ geo: taperBoxGeo(2.0, 1.7, 1.7, 1.5, 0.5), color: t.body, y: bodyY + 0.75, z: 1.25 }); // hood rise
  parts.push({ geo: B(0.66, 0.42, 0.9), color: BLACK, y: bodyY + 1.05, z: 1.4 });  // blower box
  for (const sx of [-1, 1]) parts.push({ geo: C(0.12, 0.4, 8), color: t.accent, x: sx * 0.17, y: bodyY + 1.35, z: 1.4 }); // intake trumpets
  // cab: body-color shell, tinted wrap glass, curved accent roof
  parts.push({ geo: B(1.7, 0.74, 1.7), color: t.body, y: bodyY + 0.87, z: -0.55 });
  parts.push({ geo: B(1.56, 0.5, 0.1), color: GLASS_D, y: bodyY + 0.9, z: 0.32, rx: -0.34 }); // windshield
  for (const sx of [-1, 1]) parts.push({ geo: B(0.06, 0.46, 1.2), color: GLASS_D, x: sx * 0.86, y: bodyY + 0.9, z: -0.55 }); // side glass
  parts.push({ geo: roofGeo(1.7, 0.2, 1.74), color: t.accent, y: bodyY + 1.24, z: -0.55 }); // roof cap
  // roof light bar with four amber lamps
  parts.push({ geo: B(1.3, 0.16, 0.22), color: 0x202024, y: bodyY + 1.5, z: -0.5 });
  for (const lx of [-0.45, -0.15, 0.15, 0.45]) parts.push({ geo: B(0.18, 0.13, 0.12), color: HEADLIGHT, x: lx, y: bodyY + 1.5, z: -0.38 });
  // front nudge bar + rear bar
  parts.push({ geo: B(2.1, 0.3, 0.3), color: t.accent, y: bodyY - 0.2, z: 2.25 });
  for (const sx of [-1, 1]) parts.push({ geo: B(0.2, 0.95, 0.2), color: t.accent, x: sx * 0.9, y: bodyY - 0.05, z: 2.2 });
  parts.push({ geo: B(2.0, 0.28, 0.28), color: DARK, y: bodyY - 0.2, z: -2.25 });
  return bodyY + 1.5;
}

// open flatcar hauling ONE big monster truck, chocked down for the ride
export function buildMonsterFlat(i = 0) {
  const t = MONSTER_TRUCKS[mod(i, MONSTER_TRUCKS.length)];
  const group = new THREE.Group();
  const wheels = [];
  const deckTop = 1.39;
  const parts = [
    { geo: B(2.5, 0.45, 10.6), color: BLACK, y: 1.0 },               // frame
    { geo: B(2.6, 0.16, 10.4), color: 0x4a4a50, y: 1.31 },           // steel deck
    { geo: B(0.1, 0.35, 10.2), color: ROOF, x: 1.25, y: 1.56 },      // side rails
    { geo: B(0.1, 0.35, 10.2), color: ROOF, x: -1.25, y: 1.56 },
    { geo: B(2.6, 0.35, 0.1), color: ROOF, y: 1.56, z: 5.15 },       // end rails
    { geo: B(2.6, 0.35, 0.1), color: ROOF, y: 1.56, z: -5.15 },
  ];
  // wheel chocks fore & aft of each tire
  for (const sx of [-1, 1]) for (const cz of [2.4, -2.4]) {
    parts.push({ geo: B(0.5, 0.2, 0.34), color: DARK, x: sx * 1.0, y: deckTop + 0.1, z: cz });
  }
  const topY = addMonsterTruck(parts, t, deckTop);
  group.add(bodyMesh(parts));
  // the painted name reads on both flanks of the truck body
  group.add(nameDecal(t.name, { w: 2.5, x: 1.02, y: deckTop + 1.5, z: -0.3, accent: t.accent }));
  addBogie(group, wheels, 3.7, 0.36);
  addBogie(group, wheels, -3.7, 0.36);
  return { group, wheels, length: 11, bogieSpacing: 7.4, topY };
}

// 'Texas Crusher' road switcher: bold red with orange flames, twin stacks, a
// monster-truck nudge bar up front, and its name blazed down each hood side
export function buildCrusherLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xe8431f, ACCENT = 0xffb422;
  const parts = [
    { geo: B(2.5, 0.4, 12), color: DARK, y: 1.05 },                  // frame deck
    { geo: B(2.56, 0.18, 12.02), color: ACCENT, y: 0.82 },           // accent sill stripe
    { geo: B(2.0, 1.9, 7.6), color: RED, y: 2.2, z: -1.4 },          // long hood
    { geo: roofGeo(2.04, 0.25, 7.4), color: BLACK, y: 3.15, z: -1.4 },// rounded hood top
    { geo: B(2.5, 2.35, 1.7), color: RED, y: 2.42, z: 3.2 },         // cab
    { geo: B(2.54, 0.7, 1.2), color: GLASS, y: 2.9, z: 3.2 },        // cab windows
    { geo: roofGeo(2.56, 0.25, 1.9), color: BLACK, y: 3.6, z: 3.2 }, // curved cab roof
    { geo: taperBoxGeo(2.0, 1.5, 1.7, 1.2, 1.25), color: ACCENT, y: 1.88, z: 4.9 }, // tapered nose
    { geo: B(0.7, 0.3, 0.2), color: HEADLIGHT, y: 1.7, z: 5.6 },     // headlight
    { geo: B(1.7, 0.85, 3.2), color: BLACK, y: 0.55 },              // fuel tank
    // twin exhaust stacks (aggressive)
    { geo: C(0.13, 0.6, 8), color: BLACK, y: 3.5, z: 0.6 },
    { geo: C(0.13, 0.6, 8), color: BLACK, y: 3.5, z: 1.1 },
    // BIG monster-truck nudge bar across the nose
    { geo: B(2.7, 0.45, 0.3), color: ACCENT, y: 1.5, z: 5.85 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.2, 1.1, 0.22), color: ACCENT, x: s * 1.0, y: 1.5, z: 5.7 }); // nudge-bar uprights
    // accent handrails with stanchions + corner step boxes
    parts.push({ geo: B(0.05, 0.05, 7.6), color: ACCENT, x: s * 1.18, y: 1.95, z: -1.4 });
    for (const z of [-4.6, -2.8, -1.0, 0.8]) parts.push({ geo: B(0.05, 0.7, 0.05), color: ACCENT, x: s * 1.18, y: 1.6, z });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: 4.25 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: -5.65 });
  }
  group.add(bodyMesh(parts));
  // name blazed down both hood sides, flames and all
  group.add(nameDecal('TEXAS CRUSHER', { w: 6.4, h: 1.35, x: 1.02, y: 2.2, z: -1.4, accent: ACCENT }));
  addBogie(group, wheels, 4.0, 0.42);
  addBogie(group, wheels, -4.0, 0.42);
  return {
    group, wheels, length: 12, bogieSpacing: 8, topY: 3.7,
    stack: new THREE.Vector3(0, 3.7, 0.85), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, 3.2),
  };
}
