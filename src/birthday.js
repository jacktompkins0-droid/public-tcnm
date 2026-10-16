// birthday.js — the Birthday Train: a driveable party consist you summon with a
// keypress. A festive loco, a giant-cake flatcar, an open balloon car, a
// passenger coach packed with party-hat kids, and a decorated caboose.
//
// Same car contract as the rest of the fleet: car forward = +Z, origin at
// railhead level, y up. Each builder returns { group, length, bogieSpacing,
// wheels, topY, ... }. Animated extras (floating balloons, candle flames,
// confetti emitters) are tagged onto group.userData and ticked by the
// buildBirthdayFx() controller from main.js's frame loop.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { roofGeo, taperBoxGeo } from './shapes.js';

// ----------------------------------------------------------------------------
// Customizable banner text. Change the default here, or at runtime from the
// dev console: TCNM.setBirthdayText('HAPPY BIRTHDAY JACK!'). It's read fresh
// every time the train is summoned, so a new name shows up on the next spawn.
const DEFAULT_TEXT = 'HAPPY BIRTHDAY!';
export function getBirthdayText() {
  try { return localStorage.getItem('tcnm_birthday_text') || DEFAULT_TEXT; }
  catch (e) { return DEFAULT_TEXT; }
}
export function setBirthdayText(t) {
  try { localStorage.setItem('tcnm_birthday_text', String(t || '').trim() || DEFAULT_TEXT); }
  catch (e) { /* private mode: ignore */ }
}

// ----------------------------------------------------------------------------
// palette
const PINK = 0xff5fb0, SKY = 0x46c2f0, SUN = 0xffd23e, MINT = 0x49d6a0;
const PURPLE = 0xa15ddb, RED = 0xe8483a, CREAM = 0xfff3da, BLACK = 0x232326;
const WHITE = 0xf6f6f8, GREY = 0x9aa0a8, FROST = 0xfff8ee, CHOC = 0x6b3a23;
const PARTY = [PINK, SKY, SUN, MINT, PURPLE, RED];

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 10) => new THREE.CylinderGeometry(0.001, r, h, seg);

// ----------------------------------------------------------------------------
// shared geometry & the standard freight/passenger bogie (mirrors stock.js)
const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2);
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d, flatShading: true });
const glassMat = new THREE.MeshLambertMaterial({ color: 0x223040, transparent: true, opacity: 0.55 });
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb43a });
const sphereGeo = new THREE.SphereGeometry(0.5, 9, 7);
const candleFlameGeo = CONE(0.12, 0.34, 8);

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}
function addBogie(group, wheels, z, wheelR = 0.4) {
  group.add(bodyMesh([{ geo: B(1.7, 0.35, 2.2), color: BLACK, y: wheelR + 0.25, z }]));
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

// a single low-poly balloon (egg-shaped head + string) merged to one mesh, hung
// from a pivot so the fx can bob & sway it. Pushes its pivot onto `bag`.
function addBalloon(group, bag, x, y, z, color, scale = 1) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.add(new THREE.Mesh(mergeParts([
    { geo: B(0.035, 1.1, 0.035), color: 0xb9b9c2, y: 0.55 },                       // string
    { geo: sphereGeo, color, y: 1.55, sx: 0.78 * scale, sy: 0.96 * scale, sz: 0.78 * scale }, // balloon
    { geo: CONE(0.12, 0.16, 6), color, y: 1.07, rx: Math.PI },                     // knot
  ]), PART_MAT));
  group.add(pivot);
  bag.push({ pivot, baseY: y, baseX: x, phase: bag.length * 1.3 + x });
}

// a seated party kid: body + head + striped party hat, one merged mesh
function makeKid(shirt) {
  const hat = PARTY[(shirt * 7) % PARTY.length] === shirt ? SUN : PARTY[(shirt * 5) % PARTY.length];
  return new THREE.Mesh(mergeParts([
    { geo: B(0.62, 0.78, 0.5), color: shirt, y: 0.39 },         // torso (seated)
    { geo: sphereGeo, color: 0xe8b58a, y: 1.02, sx: 0.5, sy: 0.52, sz: 0.5 }, // head
    { geo: CONE(0.26, 0.5, 8), color: hat, y: 1.5 },            // party hat
    { geo: sphereGeo, color: WHITE, y: 1.78, sx: 0.12, sy: 0.12, sz: 0.12 },  // pom-pom
  ]), PART_MAT);
}

// ----------------------------------------------------------------------------
// a wide festive banner texture (cached per text)
let _bannerCache = null;
function bannerTexture() {
  const text = getBirthdayText();
  if (_bannerCache && _bannerCache.text === text) return _bannerCache.tex;
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff3da';
  ctx.fillRect(0, 0, 1024, 192);
  // candy stripe top & bottom borders
  const stripes = ['#ff5fb0', '#46c2f0', '#ffd23e', '#49d6a0', '#a15ddb', '#e8483a'];
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = stripes[i % stripes.length];
    ctx.fillRect(i * 32, 0, 32, 22);
    ctx.fillRect(i * 32, 170, 32, 22);
  }
  ctx.font = 'bold 104px Arial Black, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // rainbow letters with a dark outline
  const letters = text.split('');
  ctx.font = 'bold 96px Arial Black, Arial, sans-serif';
  const widths = letters.map(ch => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let x = 512 - total / 2;
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#2a2330';
  for (let i = 0; i < letters.length; i++) {
    const cx = x + widths[i] / 2;
    ctx.fillStyle = stripes[i % stripes.length];
    ctx.strokeText(letters[i], cx, 100);
    ctx.fillText(letters[i], cx, 100);
    x += widths[i];
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _bannerCache = { text, tex };
  return tex;
}

// ============================ FESTIVE LOCO =================================
// a cheerful streamliner: pink body, sky-blue hood, sunshine stripe, polka dots
// painted on, a party-hat cone on the cab roof, and balloons tied to the rear.
export function buildBirthdayLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 12), color: PINK, y: 1.05 },                 // frame deck
    { geo: B(2.56, 0.2, 12.02), color: SUN, y: 0.82 },              // sunshine sill
    { geo: B(2.0, 1.9, 7.6), color: SKY, y: 2.2, z: -1.4 },         // long hood
    { geo: B(2.04, 0.36, 7.62), color: PINK, y: 2.05, z: -1.4 },    // hood band
    { geo: roofGeo(2.04, 0.25, 7.4), color: PURPLE, y: 3.15, z: -1.4 }, // hood roof
    { geo: B(2.5, 2.35, 1.7), color: PINK, y: 2.42, z: 3.2 },       // cab
    { geo: B(2.0, 0.55, 0.08), color: 0x1a242e, y: 2.98, z: 4.02 },
    { geo: B(1.2, 0.42, 0.06), color: 0x1a242e, y: 2.9, z: 2.38 },
    { geo: roofGeo(2.56, 0.25, 1.9), color: PURPLE, y: 3.6, z: 3.2 }, // cab roof
    { geo: taperBoxGeo(2.0, 1.5, 1.7, 1.2, 1.25), color: SUN, y: 1.88, z: 4.9 }, // nose
    { geo: B(0.8, 0.34, 0.2), color: 0xfff6cc, y: 1.7, z: 5.62 },   // headlight
    { geo: B(1.7, 0.85, 3.2), color: 0x6a4a8a, y: 0.55 },           // fuel tank
    { geo: C(0.07, 0.32, 6), color: WHITE, y: 3.92, z: 2.6, rx: 1.2 }, // horn
  ];
  // polka dots down both sides of the hood
  for (const s of [-1, 1]) {
    let k = 0;
    for (const z of [-4.4, -3.2, -2.0, -0.8, 0.4]) {
      parts.push({ geo: C(0.34, 0.04, 10), color: PARTY[k % PARTY.length], x: s * 1.02, y: 2.5, z, rz: Math.PI / 2 });
      k++;
    }
    // yellow grab rails
    parts.push({ geo: B(0.05, 0.05, 7.6), color: SUN, x: s * 1.18, y: 1.95, z: -1.4 });
    parts.push({ geo: B(0.06, 0.48, 0.95), color: 0x1a242e, x: s * 1.27, y: 2.98, z: 3.2 });
  }
  group.add(bodyMesh(parts));
  // a big striped party hat on the cab roof
  group.add(new THREE.Mesh(mergeParts([
    { geo: CONE(0.55, 1.5, 12), color: RED, y: 0.75 },
    { geo: C(0.18, 0.12, 10), color: SUN, y: 0.32 },
    { geo: C(0.18, 0.12, 10), color: SKY, y: 0.62 },
    { geo: sphereGeo, color: SUN, y: 1.55, sx: 0.28, sy: 0.28, sz: 0.28 },
  ]), PART_MAT).translateX(0).translateY(4.0).translateZ(3.2));
  addBogie(group, wheels, 4.0, 0.42);
  addBogie(group, wheels, -4.0, 0.42);

  const balloons = [];
  addBalloon(group, balloons, -0.9, 3.4, -5.3, SKY);
  addBalloon(group, balloons, 0.9, 3.4, -5.3, PINK);
  group.userData.balloons = balloons;
  group.userData.confettiSource = { y: 4.2, halfX: 1.0, halfZ: 3.0 };

  return {
    group, wheels, length: 12, bogieSpacing: 8, topY: 4.0, isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, 3.2),
    seat: { x: 1.15, y: 1.25, z: 3.0 },
  };
}

// ============================ GIANT CAKE FLATCAR ===========================
// a flatcar carrying a three-tier birthday cake with flickering candles.
export function buildCakeCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.5, 12), color: CHOC, y: 1.0 },                  // deck
    { geo: B(2.78, 0.18, 12.04), color: SUN, y: 0.78 },            // sill
  ];
  // stake pockets / low rails around the deck edge
  for (const s of [-1, 1]) for (const z of [-5, -3, -1, 1, 3, 5]) {
    parts.push({ geo: B(0.16, 0.5, 0.16), color: GREY, x: s * 1.3, y: 1.5, z });
  }
  const deckTop = 1.25;
  // three cake tiers (cream / pink / sky) with frosting rims
  const tiers = [
    { r: 1.55, h: 1.0, color: CREAM },
    { r: 1.15, h: 0.8, color: PINK },
    { r: 0.78, h: 0.7, color: SKY },
  ];
  let y = deckTop;
  const tops = [];
  for (const t of tiers) {
    parts.push({ geo: C(t.r, t.h, 18), color: t.color, y: y + t.h / 2 });
    parts.push({ geo: C(t.r + 0.04, 0.16, 18), color: FROST, y: y + t.h }); // frosting drip rim
    // little cherries around the rim
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      parts.push({ geo: sphereGeo, color: RED, x: Math.cos(a) * t.r, y: y + t.h, z: Math.sin(a) * t.r, sx: 0.18, sy: 0.18, sz: 0.18 });
    }
    y += t.h;
    tops.push(y);
  }
  group.add(bodyMesh(parts));

  // candles on the top tier — bodies merged, flames are separate animated meshes
  const flames = [];
  const candleParts = [];
  const topY = tops[tops.length - 1];
  const ring = 0.5, NC = 7;
  for (let i = 0; i < NC; i++) {
    const a = (i / NC) * Math.PI * 2;
    const cx = Math.cos(a) * ring, cz = Math.sin(a) * ring;
    candleParts.push({ geo: C(0.07, 0.6, 8), color: i % 2 ? SKY : PINK, x: cx, y: topY + 0.3, z: cz });
  }
  group.add(new THREE.Mesh(mergeParts(candleParts), PART_MAT));
  for (let i = 0; i < NC; i++) {
    const a = (i / NC) * Math.PI * 2;
    const flame = new THREE.Mesh(candleFlameGeo, flameMat);
    flame.position.set(Math.cos(a) * ring, topY + 0.78, Math.sin(a) * ring);
    group.add(flame);
    flames.push({ mesh: flame, phase: i * 1.7 });
  }
  group.userData.flames = flames;

  addBogie(group, wheels, 4.6, 0.42);
  addBogie(group, wheels, -4.6, 0.42);
  return { group, wheels, length: 12, bogieSpacing: 9.2, topY: topY + 1.0 };
}

// ============================ OPEN BALLOON CAR =============================
// an open gondola brimming with a big bunch of floating balloons.
export function buildBalloonCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.5, 12), color: MINT, y: 1.0 },                 // deck
    { geo: B(2.66, 0.18, 12.04), color: SUN, y: 0.78 },           // sill
  ];
  // low open sides + ends, candy colored
  for (const s of [-1, 1]) parts.push({ geo: B(0.16, 1.1, 12), color: s < 0 ? SKY : PINK, x: s * 1.3, y: 1.8 });
  for (const e of [-1, 1]) parts.push({ geo: B(2.6, 1.1, 0.16), color: PURPLE, y: 1.8, z: e * 5.9 });
  // bunting along the top rail
  for (let i = 0; i < 20; i++) {
    parts.push({ geo: CONE(0.16, 0.34, 4), color: PARTY[i % PARTY.length], x: 1.3, y: 2.3, z: -5.5 + i * 0.58, rx: Math.PI });
    parts.push({ geo: CONE(0.16, 0.34, 4), color: PARTY[(i + 3) % PARTY.length], x: -1.3, y: 2.3, z: -5.5 + i * 0.58, rx: Math.PI });
  }
  group.add(bodyMesh(parts));

  // a fat bunch of balloons rising out of the car
  const balloons = [];
  const spots = [
    [-0.7, -3.0], [0.7, -3.0], [0.0, -2.2], [-0.8, -1.0], [0.8, -1.0],
    [0.0, 0.0], [-0.7, 1.2], [0.7, 1.2], [0.0, 2.2], [-0.8, 3.2], [0.8, 3.2], [0.0, 4.2],
  ];
  spots.forEach((p, i) => {
    addBalloon(group, balloons, p[0], 2.1 + (i % 3) * 0.5, p[1], PARTY[i % PARTY.length], 1 + (i % 2) * 0.15);
  });
  group.userData.balloons = balloons;

  addBogie(group, wheels, 4.6, 0.42);
  addBogie(group, wheels, -4.6, 0.42);
  return { group, wheels, length: 12, bogieSpacing: 9.2, topY: 3.2 };
}

// ============================ BIRTHDAY COACH ==============================
// a bright passenger coach: a big HAPPY BIRTHDAY banner on the sides, roof
// bunting, and party-hat kids riding in the window seats. Rideable inside.
export function buildBirthdayCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 14), color: PINK, y: 1.05 },                // frame
    { geo: B(2.56, 2.5, 13.4), color: CREAM, y: 3.0 },             // body
    { geo: B(2.6, 0.5, 13.4), color: SKY, y: 4.55 },              // window band base
    { geo: roofGeo(2.62, 0.5, 13.4), color: PURPLE, y: 5.4 },     // arched roof
    { geo: B(2.62, 0.22, 13.42), color: SUN, y: 2.0 },           // skirt stripe
  ];
  // window openings (painted) along the band
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      parts.push({ geo: B(0.06, 0.9, 1.0), color: 0x2a3a4a, x: s * 1.29, y: 4.5, z: -5.6 + i * 1.6 });
    }
  }
  group.add(bodyMesh(parts));

  // see-through glass band so the kids inside read from outside
  const glass = new THREE.Mesh(mergeParts([
    { geo: B(0.05, 0.95, 13.0), color: 0xffffff, x: 1.29, y: 4.5 },
    { geo: B(0.05, 0.95, 13.0), color: 0xffffff, x: -1.29, y: 4.5 },
  ]), glassMat);
  group.add(glass);

  // the big HAPPY BIRTHDAY banner, proud on each side, reading along the car
  const bannerMat = new THREE.MeshLambertMaterial({ map: bannerTexture() });
  for (const s of [-1, 1]) {
    const banner = new THREE.Mesh(B(0.07, 1.3, 12.6), bannerMat);
    banner.position.set(s * 1.31, 2.55, 0);
    group.add(banner);
  }

  // roof bunting flags
  const flags = [];
  for (let i = 0; i < 22; i++) {
    flags.push({ geo: CONE(0.16, 0.34, 4), color: PARTY[i % PARTY.length], x: 1.32, y: 5.0, z: -6.0 + i * 0.57, rx: Math.PI });
    flags.push({ geo: CONE(0.16, 0.34, 4), color: PARTY[(i + 2) % PARTY.length], x: -1.32, y: 5.0, z: -6.0 + i * 0.57, rx: Math.PI });
  }
  group.add(new THREE.Mesh(mergeParts(flags), PART_MAT));

  // --- interior: 6 rows of seat pairs (aisle kept clear |x|<0.5) ---
  const iParts = [];
  const seats = [];
  for (let r = 0; r < 6; r++) {
    const z = -4.0 + r * 1.6;
    for (const s of [-1, 1]) {
      iParts.push({ geo: B(0.74, 0.18, 0.6), color: s < 0 ? SKY : PINK, x: s * 0.86, y: 3.42, z });
      iParts.push({ geo: B(0.74, 0.66, 0.16), color: s < 0 ? 0x2f9bc4 : 0xd64a90, x: s * 0.86, y: 3.8, z: z - 0.31 });
      seats.push({ x: s * 0.86, z });
    }
  }
  iParts.push({ geo: B(2.3, 0.1, 13.0), color: 0xead8c0, y: 3.05 }); // floor
  group.add(bodyMesh(iParts));

  // party-hat kids in the window seats, turned to face out the windows
  let ki = 0;
  for (let r = 0; r < 6; r++) {
    const z = -4.0 + r * 1.6;
    for (const s of [-1, 1]) {
      if ((r + (s < 0 ? 0 : 1)) % 2 === 0) continue;  // a lively but not packed car
      const kid = makeKid(PARTY[ki % PARTY.length]);
      kid.position.set(s * 0.86, 3.5, z);
      kid.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(kid);
      ki++;
    }
  }

  addBogie(group, wheels, 5.0, 0.42);
  addBogie(group, wheels, -5.0, 0.42);
  return {
    group, wheels, length: 14, bogieSpacing: 10, topY: 6.0,
    seat: { x: 1.2, y: 1.3, z: 6.0 },
    interior: { floorY: 3.05, halfW: 0.95, zMin: -5.4, zMax: 5.4, seats, gangway: true },
  };
}

// ============================ BIRTHDAY CABOOSE ============================
// a decorated little caboose with a cupola, balloons, a confetti popper, and
// a "party in the back" tail sign.
export function buildBirthdayCaboose() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.4, 9), color: RED, y: 1.05 },                  // frame
    { geo: B(2.46, 2.2, 8.4), color: PINK, y: 2.7 },               // body
    { geo: roofGeo(2.5, 0.45, 8.4), color: PURPLE, y: 4.0 },       // roof
    { geo: B(1.5, 1.0, 1.5), color: SKY, y: 4.5 },                 // cupola
    { geo: roofGeo(1.55, 0.35, 1.55), color: SUN, y: 5.15 },       // cupola roof
    { geo: B(2.48, 0.22, 8.42), color: SUN, y: 1.8 },             // belt stripe
  ];
  // windows
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.8, 1.0), color: 0x2a3a4a, x: s * 1.24, y: 2.9, z: 2.2 });
    parts.push({ geo: B(0.05, 0.8, 1.0), color: 0x2a3a4a, x: s * 1.24, y: 2.9, z: -2.2 });
    parts.push({ geo: B(0.05, 0.7, 0.7), color: 0x2a3a4a, x: s * 0.78, y: 4.5 }); // cupola glass
  }
  group.add(bodyMesh(parts));

  const balloons = [];
  addBalloon(group, balloons, -0.8, 3.9, -4.0, SUN);
  addBalloon(group, balloons, 0.0, 3.9, -4.2, MINT);
  addBalloon(group, balloons, 0.8, 3.9, -4.0, PINK);
  group.userData.balloons = balloons;
  group.userData.confettiSource = { y: 4.6, halfX: 0.9, halfZ: 2.0 };

  addBogie(group, wheels, 3.0, 0.42);
  addBogie(group, wheels, -3.0, 0.42);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 4.2 };
}

// ----------------------------------------------------------------------------
// the full consist, front (loco) to back (caboose)
export function buildBirthdayConsist() {
  return [
    buildBirthdayLoco(),
    buildCakeCar(),
    buildBalloonCar(),
    buildBirthdayCoach(),
    buildBirthdayCaboose(),
  ];
}

// ============================================================================
// FX controller: bobs balloons, flickers candle flames, and rains confetti from
// the loco & caboose of any Birthday Train in the world. Tick update(dt, trains)
// every frame; it self-cleans (a removed train simply stops being animated).
const _wp = new THREE.Vector3();

export function buildBirthdayFx(scene) {
  const N = 240;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const phase = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -1000;  // park all off-screen
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  const mat = new THREE.PointsMaterial({
    size: 0.5, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const PAL = PARTY.map(c => new THREE.Color(c));
  let next = 0, emitAcc = 0, time = 0, active = 0;

  function spawn(x, y, z, up) {
    const i = next; next = (next + 1) % N;
    const j = i * 3;
    if (life[i] <= 0) active++;
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
    vel[j] = (Math.random() * 2 - 1) * 2.2;
    vel[j + 1] = up + Math.random() * 2.5;
    vel[j + 2] = (Math.random() * 2 - 1) * 2.2;
    const c = PAL[(Math.random() * PAL.length) | 0];
    col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b;
    life[i] = 1.5 + Math.random() * 1.4;
    phase[i] = Math.random() * 10;
  }

  // a celebratory pop of confetti at a world point (summon, horn)
  function burst(x, y, z, count = 60) {
    for (let k = 0; k < count; k++) spawn(x, y, z, 4.5);
    colAttr.needsUpdate = true;
  }

  function update(dt, trains) {
    if (dt > 0.1) dt = 0.1;
    time += dt;

    // 1) animate balloons & candle flames; collect confetti sources
    const sources = [];
    let anyMoving = false;
    if (trains) for (const e of trains) {
      if (!e.def || !e.def.isBirthday) continue;
      const moving = Math.abs(e.train.v) > 0.4;
      if (moving) anyMoving = true;
      for (const car of e.train.cars) {
        const ud = car.group.userData;
        if (ud.balloons) for (const b of ud.balloons) {
          b.pivot.position.y = b.baseY + Math.sin(time * 1.7 + b.phase) * 0.16;
          b.pivot.position.x = b.baseX + Math.sin(time * 0.9 + b.phase) * 0.13;
          b.pivot.rotation.z = Math.sin(time * 1.3 + b.phase) * 0.14;
        }
        if (ud.flames) for (const f of ud.flames) {
          const s = 0.78 + Math.sin(time * 13 + f.phase) * 0.22 + Math.sin(time * 31 + f.phase) * 0.08;
          f.mesh.scale.set(s, 0.85 + s * 0.5, s);
        }
        if (ud.confettiSource) sources.push({ car, src: ud.confettiSource, moving });
      }
    }

    // 2) sprinkle confetti from the loco & caboose (more when rolling)
    if (sources.length) {
      emitAcc += (anyMoving ? 34 : 7) * dt;
      while (emitAcc >= 1) {
        emitAcc -= 1;
        const s = sources[(Math.random() * sources.length) | 0];
        const g = s.car.group, sd = s.src;
        _wp.set((Math.random() * 2 - 1) * sd.halfX, sd.y, (Math.random() * 2 - 1) * sd.halfZ);
        _wp.applyQuaternion(g.quaternion).add(g.position);
        spawn(_wp.x, _wp.y, _wp.z, s.moving ? 2.0 : 3.0);
      }
      colAttr.needsUpdate = true;
    }

    // 3) integrate the falling confetti
    if (active > 0) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        const j = i * 3;
        if (life[i] <= 0) { pos[j + 1] = -1000; active--; continue; }
        vel[j + 1] -= 7.0 * dt;                                   // gravity
        pos[j] += (vel[j] + Math.sin(time * 9 + phase[i]) * 1.3) * dt; // flutter
        pos[j + 1] += vel[j + 1] * dt;
        pos[j + 2] += (vel[j + 2] + Math.cos(time * 8 + phase[i]) * 1.3) * dt;
      }
      posAttr.needsUpdate = true;
    }
  }

  return { update, burst, points };
}
