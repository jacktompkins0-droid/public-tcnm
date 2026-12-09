// gfx/iconship.js — Royal Caribbean's Icon of the Seas at true size: 364.75 m long, 48.5 m beam at the waterline
// (65 m across the bridge wings), 20 decks, the waterline 9.25 m above the keel.
//
// The ship's own frame: +z is the bow, x across (+x starboard when you face the bow… the port side is -x), y up
// from the waterline. Deck n's floor is at DY(n) (deck 4 = 7.5 m, deck 8 Central Park = 19.5 m, deck 15 pools =
// 40.5 m). Everything the player can walk on is also written into a vessel plan (gfx/vesselplan.js), which
// world.js asks while you walk about.
//
// What is where (the real ship's neighbourhoods, moved a little to fit one plan):
//   bow → AquaDome (deck 15–17, glass dome with the AquaTheater pool, diving towers and the waterfall)
//         Royal Theater (decks 4–5 forward), the Bridge (deck 14, with its wings)
//   mid → Royal Promenade (deck 5, two decks high, shops and cafés, The Pearl at its forward end)
//         Central Park (deck 8, open to the sky between the two cabin towers, real trees, three restaurants)
//         Chill Island (deck 15: Royal Bay Pool, Cove Pool with its infinity edge, Swim & Tonic, hot tubs)
//   aft → Thrill Island (deck 16: Category 6 waterpark with six slides, Crown's Edge, FlowRider, climbing wall,
//         mini golf), the funnel; Absolute Zero ice arena and the main dining room (deck 4 aft);
//         Surfside (deck 7, open stern: Water's Edge pool, Splashaway Bay, carousel, Surfside Eatery)
// Cabins: every one shows from outside (balconies are instanced); the walk-in ones are your own cabin and three
// corridors in the cabin towers (decks 9, 10, 12).
//
// buildIconShip() returns
//   { group, far, mid, near, plan, spots, elevators, rides, anim, setDetail(level), update(dt, t), ... }
// LOD: `far` (a few thousand triangles: hull, blocks, dome, funnel) beyond ~1.4 km; `mid` (balconies, slides,
// railings, lifeboats, pools) within it; `near` (interiors, people, park trees, shows) only built when someone is
// within ~400 m (buildNear()), and dropped again by dropNear().
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from '../util.js';
import { createVesselPlan } from './vesselplan.js';
import { npcBodyGeo, CHAR_MAT } from './human.js';
import { personParts } from '../terminal.js';
import { animalGeometry, ANIMAL_MAT } from './wildlifekit.js';

export const SHIP = { L: 364.75, HW: 24.25, BOW: 182.4, STERN: -182.4, DRAFT: 9.25, TOPW: 26 };
export const DY = (n) => 1.5 + 3.0 * (n - 2);           // deck n floor height above the waterline
export const HT = 2.7;                                   // ceiling height of an ordinary deck (floor to ceiling)

// the layout, in the ship's frame (also used by iconcruise.js for prompts and the elevator menu)
export const LAYOUT = {
  promenade: { x0: -10, x1: 10, z0: -70, z1: 82, y: DY(5), ceil: DY(7) - 0.3 },
  park: { x0: -9, x1: 9, z0: -80, z1: 40, y: DY(8) },
  theater: { x0: -20, x1: 20, z0: 96, z1: 138, y: DY(4), ceil: DY(7) - 0.3 },
  ice: { x0: -18, x1: 18, z0: -128, z1: -76, y: DY(4), ceil: DY(7) - 0.3 },
  dining: { x0: -22, x1: 22, z0: -172, z1: -134, y: DY(4), ceil: DY(5) - 0.3 },
  lobby: { x0: -23.6, x1: 23.6, z0: -2, z1: 22, y: DY(4) },
  surfside: { x0: -23, x1: 23, z0: -181, z1: -146, y: DY(7) },   // (the rounded stern trims it: surfHW)
  archZ: -177.5,
  pool: { x0: -24, x1: 24, z0: 40, z1: 100, y: DY(15) },
  dome: { z0: 99, z1: 149, zc: 126, y: DY(15), top: DY(15) + 26, hw: 23.2 },   // an egg in plan, its front over the bridge
  thrill: { x0: -24, x1: 24, z0: -146, z1: -86, y: DY(16) },
  bridge: { x0: -32.5, x1: 32.5, z0: 131, z1: 139.5, y: DY(14) },
  nose: 150,                                  // the superstructure's rounded front (decks 8–15) ends here
  funnel: { z0: -114, z1: -90, hw: 9.5, top: 68 },
  gangDoorZ: 10, gangDeck: 5,                 // you board on deck 5, straight onto the Royal Promenade (as on the real ship)
};
const PARK_TOWER = { z0: -86, z1: 40 };
// the mini golf course on Thrill Island (port side, deck 16): four holes, tee and cup in the ship's frame
export const GOLF = [
  { tee: [-15.5, -127], cup: [-20, -124.5], par: 2 },
  { tee: [-21, -121], cup: [-16, -117.5], par: 2 },
  { tee: [-15, -114], cup: [-21, -109.5], par: 3 },
  { tee: [-21.5, -104], cup: [-16.5, -105], par: 2 },
];
export const CAROUSEL = { x: 0, z: -154, r: 4.6, n: 12, spin: 0.45 };   // Surfside's carousel (deck 7): radius of the horses' ring, rad/s

// ---------------------------------------------------------------------------------------------- the hull shape
// The real ship (photos from her sea trials and Miami): a tall, nearly upright stem whose sides flare out above the
// waterline into a wide foredeck at deck 7; a white hull with the name in navy script; a ROUNDED stern (not a flat
// transom) carrying a navy swoosh at the waterline, with the two cabin towers wrapping round above it.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// where the stem is at height y (it rakes forward a little as it rises)
export const bowAt = (y) => SHIP.BOW + 0.1 * Math.max(0, y + 2);
// half-width of the hull at (z, y): a fine entry at the bow, flaring out above the waterline, a rounded stern
export function hullHW(z, y) {
  const hw = SHIP.HW;
  let w = hw;
  const nose = bowAt(y);
  if (z >= nose) return 0;
  if (z > 100) {
    const t = Math.min(1, (z - 100) / (nose - 100));
    const lo = 1 - Math.pow(t, 1.55), hi = 1 - Math.pow(t, 3.2);
    const k = clamp01((y + 6) / 24);
    w = hw * Math.max(0, lo + (hi - lo) * k);
  } else if (z < -150) {
    const t = clamp01((-150 - z) / (-150 - SHIP.STERN));
    w = hw * (1 - 0.36 * t * t) - (y < -2 ? (-2 - y) * 0.9 * t : 0);
  }
  if (y < -6.2) { const b = (-6.2 - y) / 3.05; w -= 3.1 * (1 - Math.sqrt(Math.max(0, 1 - b * b))); }   // the bilge turn
  return Math.max(0, w);
}
// height of the top of the hull (the white sheer line) at z: deck 6 amidships, sweeping up to deck 8 at the stem
export const sheerY = (z) => { const s = clamp01((z - 60) / (SHIP.BOW - 60)); return DY(6) + 6 * s * s * (3 - 2 * s); };
// the foredeck (mooring deck and helipad) in front of the superstructure
export const FOREDECK_Y = DY(7);
// half-width of the superstructure at z: the hull's flare, capped at `wide`, with a rounded front whose nose is at
// `nose` (a half-ellipse of length R). The real ship's front is a big white curve under the AquaDome.
export function supHW(z, nose = Infinity, R = 22, wide = SHIP.TOPW) {
  let w = Math.min(wide, hullHW(z, 13) + 1.6);
  const zc = nose - R;
  if (z > zc) { const u = (z - zc) / R; w = Math.min(w, wide * Math.sqrt(Math.max(0, 1 - u * u))); }
  return Math.max(0, w);
}

// ---------------------------------------------------------------------------------------------- textures
const texCache = new Map();
function canvasTex(key, w, h, draw, o = {}) {
  if (texCache.has(key)) return texCache.get(key);
  let c;
  if (typeof document !== 'undefined') { c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); }
  const t = c ? new THREE.CanvasTexture(c) : new THREE.Texture();
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  texCache.set(key, t);
  return t;
}
// the hull sides: waterline paint, the crew portholes, the name in navy script, the navy swoosh at the stern. Two
// rows: the top row has the bow on the right (the starboard side as you look at it), the bottom row the bow on the left.
const HULL_V0 = -SHIP.DRAFT, HULL_V1 = 20.5;
function hullTexture() {
  return canvasTex('icon-hull3', 4096, 1024, (g, W, H) => {
    const half = H / 2;
    for (const row of [0, 1]) {
      g.save();
      g.translate(0, row * half);
      if (row === 1) { g.translate(W, 0); g.scale(-1, 1); }
      const Y = (y) => half - (y - HULL_V0) / (HULL_V1 - HULL_V0) * half;    // ship y → pixel row
      const X = (z) => (z - SHIP.STERN) / SHIP.L * W;
      const M = (m) => m / SHIP.L * W;                                         // metres along → pixels
      g.fillStyle = '#f6f7f4'; g.fillRect(0, 0, W, half);
      g.fillStyle = '#6e2420'; g.fillRect(0, Y(0.2), W, half - Y(0.2));            // antifouling
      g.fillStyle = '#14223d'; g.fillRect(0, Y(1.2), W, Y(0.2) - Y(1.2));           // boot top
      // portholes and windows: decks 2 and 3 (crew), deck 4 (the long dining and lobby windows)
      g.fillStyle = '#1f2b3a';
      for (const [y, h, step, w] of [[3.2, 0.55, 2.2, 0.55], [6.1, 0.6, 2.4, 0.6]]) for (let z = -176; z < 160; z += step) g.fillRect(X(z), Y(y + h), M(w), (h / (HULL_V1 - HULL_V0)) * half);
      g.fillStyle = '#26384c';
      for (let z = -170; z < 140; z += 6.5) if (Math.abs(z - 10) > 5) g.fillRect(X(z), Y(DY(4) + 2.2), M(5.2), 1.6 / (HULL_V1 - HULL_V0) * half);
      // the hull's white-on-white panel line under deck 6 and the anchor pocket at the bow
      g.fillStyle = '#dfe3e4'; g.fillRect(0, Y(DY(6) - 0.4), W, 2);
      g.fillStyle = '#3a4048'; g.beginPath(); g.ellipse(X(171), Y(11.5), M(1.8), 18, 0, 0, Math.PI * 2); g.fill();
      // the navy swoosh along the waterline at the stern, with its thin aqua line
      g.fillStyle = '#0d2a5c';
      g.beginPath(); g.moveTo(X(-190), Y(1.2)); g.lineTo(X(-190), Y(4.6));
      g.bezierCurveTo(X(-170), Y(4.2), X(-140), Y(2.2), X(-104), Y(1.2)); g.closePath(); g.fill();
      g.strokeStyle = '#2fb3e0'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(X(-190), Y(5.5)); g.bezierCurveTo(X(-168), Y(5.1), X(-136), Y(2.9), X(-98), Y(1.7)); g.stroke();
      // the name, in navy script forward of amidships: big ICON, small "of the", big SEAS. (The picture is seen
      // mirrored on the starboard side, so that row's name is drawn mirrored; the port row is already flipped.)
      g.save(); g.translate(X(84), Y(2.6)); if (row === 0) g.scale(-1, 1);
      g.fillStyle = '#0d2a5c'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      const big = Math.round(half * 0.26), small = Math.round(half * 0.12);
      const fB = `italic bold ${big}px Georgia, "Times New Roman", serif`, fS = `italic ${small}px Georgia, "Times New Roman", serif`;
      g.font = fB; const wI = g.measureText('ICON').width, wS = g.measureText('SEAS').width;
      g.font = fS; const wO = g.measureText('of the').width;
      let x = -(wI + wO * 0.35 + wS + 40) / 2;
      g.font = fB; g.fillText('ICON', x, 0); x += wI + 12;
      g.font = fS; g.fillText('of the', x, -big * 0.45); x += wO * 0.35 + 28;
      g.font = fB; g.fillText('SEAS', x, 0);
      g.restore();
      g.restore();
    }
  });
}
// the rounded stern's face: the name and the home port
function transomTexture() {
  return canvasTex('icon-transom2', 1024, 512, (g, W, H) => {
    g.fillStyle = '#f6f7f4'; g.fillRect(0, 0, W, H);
    const Y = (y) => H - (y - HULL_V0) / (HULL_V1 - HULL_V0) * H;
    g.fillStyle = '#6e2420'; g.fillRect(0, Y(0.2), W, H - Y(0.2));
    g.fillStyle = '#0d2a5c'; g.fillRect(0, Y(4.6), W, Y(0.2) - Y(4.6));
    g.fillStyle = '#2fb3e0'; g.fillRect(0, Y(5.6), W, 6);
    g.fillStyle = '#0d2a5c'; g.textAlign = 'center';
    g.font = `italic bold ${Math.round(H * 0.11)}px Georgia, "Times New Roman", serif`;
    g.fillText('ICON of the SEAS', W / 2, Y(9.4));
    g.font = `bold ${Math.round(H * 0.05)}px Georgia, "Times New Roman", serif`;
    g.fillText('NASSAU', W / 2, Y(7.0));
  });
}
// a bay of the public rooms and suites on the ship's rounded front: white, one square window per 4 m, per deck
function windowTexture() {
  return canvasTex('icon-windows', 256, 192, (g, W, H) => {
    g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2a3c50'; g.fillRect(W * 0.3, H * 0.22, W * 0.4, H * 0.5);
    g.fillStyle = '#5d7b96'; g.fillRect(W * 0.3, H * 0.22, W * 0.4, H * 0.08);
    g.fillStyle = '#e4e6e3'; g.fillRect(0, H * 0.9, W, H * 0.1);
  }, { repeat: true });
}
// one balcony bay of a cabin, 4 m wide and one deck (3 m) high, tiled along every cabin face
function balconyTexture() {
  return canvasTex('icon-balcony', 256, 192, (g, W, H) => {
    g.fillStyle = '#f2f3ef'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2d3f52'; g.fillRect(W * 0.06, H * 0.12, W * 0.88, H * 0.66);          // sliding door glass
    g.fillStyle = '#5d7b96'; g.fillRect(W * 0.06, H * 0.12, W * 0.88, H * 0.1);
    g.fillStyle = '#e8e9e4'; g.fillRect(W * 0.49, H * 0.12, W * 0.02, H * 0.66);          // the door frame
    g.fillStyle = 'rgba(150,200,215,0.55)'; g.fillRect(0, H * 0.5, W, H * 0.36);         // the glass rail in front
    g.fillStyle = '#d0d4d6'; g.fillRect(0, H * 0.49, W, H * 0.025);                        // its top rail
    g.fillStyle = '#c9cdcf'; g.fillRect(0, H * 0.86, W, H * 0.14);                         // the deck edge below
  }, { repeat: true });
}
// windows of the public rooms and the dome's frame are done in vertex colours; the ship's crown-and-anchor
function funnelTexture() {
  return canvasTex('icon-funnel', 512, 512, (g, W, H) => {
    g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#0b2f6b'; g.fillRect(0, 0, W, H * 0.16);
    g.save(); g.translate(W / 2, H * 0.56);
    g.fillStyle = '#0b2f6b'; g.beginPath(); g.arc(0, 0, W * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8b832';
    // a crown over an anchor, drawn simply
    g.beginPath(); g.moveTo(-70, -40); g.lineTo(-50, -95); g.lineTo(-22, -55); g.lineTo(0, -110); g.lineTo(22, -55); g.lineTo(50, -95); g.lineTo(70, -40); g.closePath(); g.fill();
    g.fillRect(-8, -40, 16, 120);
    g.fillRect(-45, -18, 90, 14);
    g.beginPath(); g.arc(0, 60, 62, 0.15 * Math.PI, 0.85 * Math.PI); g.lineWidth = 16; g.strokeStyle = '#e8b832'; g.stroke();
    g.restore();
  });
}
function signTexture(text, bg = '#0b2f6b', fg = '#ffffff', w = 512, h = 128) {
  return canvasTex('icon-sign:' + text + bg + fg + w, w, h, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = H * 0.56; g.font = `bold ${fs}px Helvetica, Arial, sans-serif`;
    while (g.measureText(text).width > W * 0.92 && fs > 10) { fs -= 2; g.font = `bold ${fs}px Helvetica, Arial, sans-serif`; }
    g.fillText(text, W / 2, H / 2 + 2);
  });
}

// ---------------------------------------------------------------------------------------------- shared materials
const MAT = {};
function mats() {
  if (MAT.hull) return MAT;
  MAT.hull = new THREE.MeshStandardMaterial({ map: hullTexture(), roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide });   // (two-sided: from inside, the decks are walled)
  MAT.transom = new THREE.MeshStandardMaterial({ map: transomTexture(), roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide });
  MAT.win = new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.5, side: THREE.DoubleSide });
  MAT.domeGlass = new THREE.MeshPhysicalMaterial({ color: 0x7cc4cc, transparent: true, opacity: 0.42, roughness: 0.04, metalness: 0.35, side: THREE.DoubleSide, depthWrite: false });
  MAT.balc = new THREE.MeshStandardMaterial({ map: balconyTexture(), roughness: 0.55, side: THREE.DoubleSide });
  MAT.ceil = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xd2d2d2 });
  MAT.inside = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3c3c3c });   // interiors: ceilings lit, not left to the sky's ground colour
  MAT.funnel = new THREE.MeshStandardMaterial({ map: funnelTexture(), roughness: 0.5 });
  MAT.smooth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  MAT.glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  MAT.pool = new THREE.MeshStandardMaterial({ color: 0x2fc3df, roughness: 0.08, metalness: 0, emissive: 0x0a4d5c, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 });
  MAT.ice = new THREE.MeshStandardMaterial({ color: 0xeaf6fb, roughness: 0.12, metalness: 0.05 });
  MAT.slide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return MAT;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (parts, x0, x1, y0, y1, z0, z1, color, o = {}) => parts.push({ geo: B(x1 - x0, y1 - y0, z1 - z0), color, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, ...o });
// a wall drawn as boxes with doorways: along x (z fixed, z0..z1 thick) or along z (x fixed); gaps [a0, a1, h] are
// open from the floor to h (a lintel above, up to the wall's top); each doorway gets a white frame
function gapWall(parts, along, t0, t1, a0, a1, y0, y1, gaps, color, frame = 0xf4f5f2) {
  const put = (b0, b1, c0, c1, col) => { if (b1 - b0 < 0.01 || c1 - c0 < 0.01) return; if (along === 'x') box(parts, b0, b1, c0, c1, t0, t1, col); else box(parts, t0, t1, c0, c1, b0, b1, col); };
  let a = a0;
  for (const [g0, g1, h] of [...gaps].sort((p, q) => p[0] - q[0])) {
    put(a, g0, y0, y1, color);
    put(g0, g1, y0 + h, y1, color);
    put(g0 - 0.12, g0, y0, y0 + h, frame); put(g1, g1 + 0.12, y0, y0 + h, frame); put(g0 - 0.12, g1 + 0.12, y0 + h, y0 + h + 0.12, frame);
    a = g1;
  }
  put(a, a1, y0, y1, color);
}
const meshOf = (parts, mat = PART_MAT, shadow = true) => { const m = new THREE.Mesh(mergeParts(parts), mat); m.castShadow = shadow; m.receiveShadow = true; return m; };

// ---------------------------------------------------------------------------------------------- the hull
function buildHull() {
  const Ys = [-9.25, -9.0, -8.4, -7.4, -6.2, -4, -1.5, 0.2, 1.4, 3, 5, 7.5, 10, 12, 14.5, 17, 1];   // last: sheer (per station)
  const zs = [];
  for (let z = SHIP.STERN; z < -150; z += 2.5) zs.push(z);
  for (let z = -150; z < 100; z += 6) zs.push(z);
  for (let z = 100; z < SHIP.BOW - 0.01; z += 2.5) zs.push(z);
  zs.push(SHIP.BOW);                                       // the stem (raked: see bowAt)
  const pos = [], uv = [], idx = [];
  const nY = Ys.length;
  // one side at a time: vertices [station][level]
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    zs.forEach((z0, si) => {
      const top = sheerY(z0);
      for (let k = 0; k < nY; k++) {
        const y = k === nY - 1 ? top : Math.min(Ys[k], top - 0.01);
        const z = si === zs.length - 1 ? bowAt(y) : z0;
        let w = hullHW(z - (si === zs.length - 1 ? 1e-3 : 0), y);
        if (k === 0 || si === zs.length - 1) w = 0;       // keel centre line, the stem
        pos.push(side * w, y, z);
        const u = (z - SHIP.STERN) / SHIP.L, v = (y - HULL_V0) / (HULL_V1 - HULL_V0);
        uv.push(side > 0 ? u : 1 - u, side > 0 ? 0.5 + v * 0.5 : v * 0.5);
      }
    });
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < nY - 1; k++) {
      const a = base + i * nY + k, b = a + 1, c = a + nY, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mats().hull);
  m.castShadow = true; m.receiveShadow = true;
  m.name = 'icon-hull';
  // the stern's face (narrow now the stern is rounded), with the name and home port
  const tp = [], tu = [], ti = [], z = SHIP.STERN;
  const tw = hullHW(z, 5) || 1;
  for (let k = 2; k < nY; k++) {
    const y = k === nY - 1 ? sheerY(z) : Math.min(Ys[k], sheerY(z) - 0.01);
    const w = hullHW(z, y), v = (y - HULL_V0) / (HULL_V1 - HULL_V0);
    tp.push(-w, y, z, w, y, z);
    tu.push(0.5 + w / tw / 2, v, 0.5 - w / tw / 2, v);
  }
  for (let k = 0; k < nY - 3; k++) { const a = k * 2; ti.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2));
  tg.setIndex(ti); tg.computeVertexNormals();
  const tm = new THREE.Mesh(tg, mats().transom); tm.name = 'icon-transom'; tm.castShadow = true;
  m.add(tm);
  return m;
}
// the foredeck: a plate at FOREDECK_Y from under the superstructure's front to the stem, inside the hull's flare
function foredeckGeo(z0) {
  const y = FOREDECK_Y, pts = [];
  for (let z = z0; z < bowAt(y) - 0.5; z += 2) pts.push([hullHW(z, y) - 0.15, z]);
  pts.push([0, bowAt(y) - 0.4]);
  for (let i = pts.length - 2; i >= 0; i--) pts.push([-pts[i][0], pts[i][1]]);
  return roof(pts, y, 0x9aa1a8);
}

// a vertical prism from an outline (x, z points, counter-clockwise from above) between y0 and y1; the sides carry
// balcony UVs (u = metres along / 4, v = metres up / 3) so the balcony picture tiles at true size
function prism(outline, y0, y1, o = {}) {
  const pos = [], uv = [], idx = [];
  let run = 0;
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % n];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-3) continue;
    if (o.keep && !o.keep((ax + bx) / 2, (az + bz) / 2)) { run += len; continue; }
    const b0 = pos.length / 3;
    pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
    const u0 = (o.u0 || 0) + run / 4, u1 = (o.u0 || 0) + (run + len) / 4, v0 = (y0 - (o.vBase ?? y0)) / 3, v1 = (y1 - (o.vBase ?? y0)) / 3;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2);
    run += len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// a flat roof over an outline (for the deck tops)
function roof(outline, y, color) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape, 4);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return { geo: g, color };
}
// the outline of the superstructure at deck height between z0 and z1, following the hull's flare; with `nose` the
// front is the rounded one (supHW), sampled finely so the curve reads
function blockOutline(z0, z1, inset = 0, wide = SHIP.TOPW, nose = null) {
  const pts = [];
  const hw = (z) => Math.max(0, supHW(z, nose ?? Infinity, 22, wide) - inset);
  const zsArr = [];
  for (let z = z0; z < z1 - 0.01; z += (nose != null && z > nose - 26) ? 1.5 : 4) zsArr.push(z);
  zsArr.push(z1);
  for (const z of zsArr) pts.push([Math.max(nose != null && z >= z1 - 0.01 ? 0 : 1.5, hw(z)), z]);
  for (let i = zsArr.length - 1; i >= 0; i--) pts.push([-pts[i][0], zsArr[i]]);
  return pts;
}

// ---------------------------------------------------------------------------------------------- the whole ship
export function buildIconShip(o = {}) {
  const M = mats();
  const group = new THREE.Group();
  group.name = 'icon-of-the-seas';
  const far = new THREE.Group(), mid = new THREE.Group(), near = new THREE.Group();
  far.name = 'icon-far'; mid.name = 'icon-mid'; near.name = 'icon-near';
  group.add(far, mid, near);
  const plan = createVesselPlan({ x0: -40, x1: 40, z0: -190, z1: 190, cell: 8 });
  const spots = {};                    // named places in the ship frame: { x, y, z, yaw }
  const anim = [];                     // things that move: fn(dt, t)

  // ---- the hull and the white superstructure (always drawn: these are the "far" model too)
  far.add(buildHull());
  const WHITE = 0xf3f4f1, WHITE_D = 0xdfe2e3, DECKC = 0xc7b59a, TEAK = 0xa8835a, NAVY = 0x0b2f6b, WIN = 0x2b3c50, STEEL = 0x9aa3ab;
  const structure = [];              // merged white structure (vertex colours)
  const faces = [];                  // balcony-textured sides
  const winFaces = [];               // window-textured sides (the rounded front)
  // the main hull deck (deck 6) top is under everything; the blocks:
  //   decks 6–7 from Surfside to the rounded front, deck 6 alone under Surfside (open to the sky on deck 7)
  //   fwd block z 40..150 (decks 8–14, cabins; the front is a big white curve of windows, the bridge on 14 at its front)
  //   park towers |x| 9..26, z -86..40 above deck 8 (decks 8–14)
  //   aft block z -146..-86 (decks 8–15), then two stern towers that wrap round Surfside in stepped, rounded tiers
  const y6 = DY(6), y7 = DY(7), y8 = DY(8), y15 = DY(15), y16 = DY(16);
  const NOSE = LAYOUT.nose, FRONT = NOSE - 22;
  const addBlock = (outline, y0, y1, cap = DECKC, front = null) => {
    if (front == null) faces.push(prism(outline, y0, y1, { vBase: y6 }));
    else {
      faces.push(prism(outline, y0, y1, { vBase: y6, keep: (x, z) => z < front }));
      winFaces.push(prism(outline, y0, y1, { vBase: y6, keep: (x, z) => z >= front }));
    }
    structure.push(roof(outline, y1, cap));
  };
  {                                                                                   // decks 6–7, to the front (flush with the curve above)
    const outl = blockOutline(-146, NOSE, 0, SHIP.TOPW, NOSE);
    faces.push(prism(outl, y6, y8, { vBase: y6, keep: (x, z) => z < FRONT && z > -145.95 }));
    winFaces.push(prism(outl, y6, y8, { vBase: y6, keep: (x, z) => z >= FRONT }));
    structure.push(roof(outl, y8, WHITE));
    // its aft face over Surfside: real doorways into the aft lifts and the arcade (deck 7)
    const W = outl[0][0];
    box(structure, -W, W, y6, y7, -146.2, -146, WHITE);
    gapWall(structure, 'x', -146.2, -146, -W, W, y7, y8, [[-2, 2, 2.6], [9.05, 12.45, 2.6]], WHITE);
    for (let x = -W + 1.5; x < W - 1.5; x += 4.2) if (Math.abs(x) > 3.4 && !(x > 7.5 && x < 13.6)) box(structure, x, x + 2.6, y7 + 0.8, y7 + 2.2, -146.26, -146.2, WIN);
  }
  addBlock(blockOutline(SHIP.STERN, -146, 1.6), y6, y7, TEAK);                                    // deck 6 under Surfside
  addBlock(blockOutline(40, NOSE, 0, SHIP.TOPW, NOSE), y8, y15, DECKC, FRONT);                 // forward block, decks 8–14
  addBlock(blockOutline(-146, -86), y8, y15, DECKC);                                  // aft block
  for (const s of [-1, 1]) {                                                          // the two park towers
    const x0 = s * 9, x1 = s * SHIP.TOPW;
    const outl = s > 0 ? [[x0, PARK_TOWER.z0], [x1, PARK_TOWER.z0], [x1, PARK_TOWER.z1], [x0, PARK_TOWER.z1]] : [[x1, PARK_TOWER.z0], [x0, PARK_TOWER.z0], [x0, PARK_TOWER.z1], [x1, PARK_TOWER.z1]];
    const inner = (x) => Math.abs(Math.abs(x) - 9) < 0.01;
    faces.push(prism(outl, y8, y15, { vBase: y6, keep: (x) => !inner(x) }));
    faces.push(prism(outl, DY(9), y15, { vBase: y6, keep: (x) => inner(x) }));
    structure.push(roof(outl, y15, DECKC));
    // deck 8 along the park: shop-front glass and real doorways into the restaurants and the midship lifts
    const xa = s > 0 ? 9 : -9.25, xb = s > 0 ? 9.25 : -9;
    const gaps = [[-60.6, -57.4, 2.7], [-10.6, -7.4, 2.7], [4.5, 7.5, 2.7]];
    gapWall(structure, 'z', xa, xb, PARK_TOWER.z0, PARK_TOWER.z1, y8, DY(9), gaps, WHITE);
    for (let z = PARK_TOWER.z0 + 2; z < PARK_TOWER.z1 - 3; z += 3.5) if (!gaps.some(([g0, g1]) => z + 2.6 > g0 - 0.3 && z < g1 + 0.3)) box(structure, s > 0 ? 8.94 : -9.31, s > 0 ? 9.31 : -8.94, y8 + 0.4, y8 + 2.5, z, z + 2.6, WIN);
  }
  // the stern towers: port and starboard, |x| 9 out to the hull's side, from the aft block back over Surfside. Each
  // ends in a rounded tier of balconies, the lower decks reaching furthest aft (a wedding cake seen from astern).
  const STERN_TIERS = [[y8, DY(10), -174, 6.5], [DY(10), DY(12), -170, 6], [DY(12), DY(14), -165, 5.5], [DY(14), y15, -159, 5]];
  const towerOutline = (s, zEnd, Rz) => {
    const outer = (z) => Math.min(SHIP.TOPW, hullHW(z, 13) + 1.6);
    const zc = zEnd + Rz, oe = outer(zc), xc = (9 + oe) / 2, a = (oe - 9) / 2, pts = [];
    for (let i = 0; i <= 16; i++) { const th = Math.PI * (1 - i / 16); pts.push([xc + a * Math.cos(th), zc - Rz * Math.sin(th)]); }
    for (let z = zc + 4; z < -146; z += 4) pts.push([outer(z), z]);
    pts.push([outer(-146), -146], [9, -146]);
    return s > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse();
  };
  for (const s of [-1, 1]) for (const [y0, y1, zEnd, Rz] of STERN_TIERS) addBlock(towerOutline(s, zEnd, Rz), y0, y1, TEAK);
  // the Surfside arch: a great white arch from tower to tower over the stern, the crown and anchor at its top
  {
    const pts = [];
    const AZ = LAYOUT.archZ;
    for (let i = 0; i <= 24; i++) { const th = Math.PI * i / 24; pts.push(new THREE.Vector3(15.5 * Math.cos(th), y7 + 17.5 * Math.pow(Math.sin(th), 0.8), AZ)); }
    const ag = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.75, 10, false);
    ag.translate(0, 0, -AZ); ag.scale(1, 1, 2.2); ag.translate(0, 0, AZ);
    structure.push({ geo: ag, color: 0xffffff });
    structure.push({ geo: CYL(2.2, 2.2, 0.5, 24), color: NAVY, x: 0, y: y7 + 17.5, z: AZ + 1.8, rx: Math.PI / 2 });
    structure.push({ geo: CYL(1.3, 1.3, 0.56, 16), color: 0xe8b832, x: 0, y: y7 + 17.5, z: AZ + 1.8, rx: Math.PI / 2 });
    for (const x of [-15.5, 15.5]) structure.push({ geo: CYL(1.4, 1.8, 1.2, 16), color: 0xe9eaea, x, y: y7 + 0.6, z: AZ });
  }
  // deck 16 over the aft block (Thrill Island) and the side galleries of Chill Island
  structure.push(roof(blockOutline(-146, -86, 1), y16, DECKC));
  faces.push(prism(blockOutline(-146, -86, 1), y15, y16, { vBase: y6, keep: (x, z) => z > -145.95 && z < -86.05 }));
  {
    const Wa = blockOutline(-146, -86, 1)[0][0], Wf = blockOutline(-146, -86, 1).find((q) => Math.abs(q[1] + 86) < 0.01)[0];
    gapWall(structure, 'x', -86.2, -86, -Wf, Wf, y15, y16, [[-1.5, 1.5, 2.6]], WHITE);
    gapWall(structure, 'x', -146.2, -146, -Wa, Wa, y15, y16, [[-16.5, -13.5, 2.5], [13.5, 16.5, 2.5]], WHITE);
    for (const zf of [-86.26, -146.26]) for (let x = -Wa + 1.5; x < Wa - 1.5; x += 4.2) if (Math.abs(x) > 3 && !(Math.abs(x + 1.3) > 12 && Math.abs(x + 1.3) < 18.5)) box(structure, x, x + 2.6, y15 + 0.7, y15 + 2.3, zf, zf + 0.06, WIN);
  }
  for (const s of [-1, 1]) {
    box(structure, s > 0 ? 16 : -24.5, s > 0 ? 24.5 : -16, y15, y16, 40, 98, WHITE);
    box(structure, s > 0 ? 16 : -24.5, s > 0 ? 24.5 : -16, y16 - 0.05, y16 + 0.05, 40, 98, DECKC);
  }
  // the foredeck in front of the superstructure: the mooring deck, its winches and bitts, the helipad circle
  structure.push(foredeckGeo(NOSE - 4));
  {
    const fy = FOREDECK_Y;
    for (const s of [-1, 1]) {
      for (const z of [158, 166]) structure.push({ geo: CYL(0.9, 0.9, 1.6, 16), color: 0x2f3a46, x: s * 6, y: fy + 0.9, z, rz: Math.PI / 2 });   // mooring winches
      for (const z of [156, 162, 170]) structure.push({ geo: CYL(0.35, 0.4, 0.8, 10), color: 0x2a2d31, x: s * (hullHW(z, fy) - 1.4), y: fy + 0.4, z });   // bitts
      structure.push({ geo: CYL(1.1, 1.1, 1.4, 16), color: 0x3a4048, x: s * 2.2, y: fy + 0.7, z: 172, rz: Math.PI / 2 });   // the anchor windlass
    }
    structure.push({ geo: new THREE.RingGeometry(5.2, 5.8, 40), color: 0xffd23b, x: 0, y: fy + 0.02, z: 163, rx: -Math.PI / 2 });
    structure.push({ geo: B(0.7, 0.02, 4.2), color: 0xffffff, x: -1.2, y: fy + 0.03, z: 163 }, { geo: B(0.7, 0.02, 4.2), color: 0xffffff, x: 1.2, y: fy + 0.03, z: 163 }, { geo: B(1.8, 0.02, 0.6), color: 0xffffff, x: 0, y: fy + 0.03, z: 163 });
  }
  // the bridge (deck 14), right under the dome at the front: a dark band of windows round the curve, and its wings
  // reaching out to 32.5 m each side (65 m in all), as wide as the dome above them
  {
    const yb = DY(14), Bd = LAYOUT.bridge;
    const band = blockOutline(FRONT - 8, NOSE, -0.08, SHIP.TOPW, NOSE);
    structure.push({ geo: prism(band, yb + 0.7, yb + 2.6, { keep: (x, z) => z > FRONT - 7.5 }), color: WIN });
    for (const s of [-1, 1]) {
      const xi = s * (supHW((Bd.z0 + Bd.z1) / 2, NOSE) - 1.5), xo = s * 32.5;
      box(structure, Math.min(xi, xo), Math.max(xi, xo), yb - 0.4, yb + 3.1, Bd.z0, Bd.z1, WHITE);
      box(structure, Math.min(xi, xo) - 0.05, Math.max(xi, xo) + 0.05, yb + 1.0, yb + 2.5, Bd.z1 - 0.1, Bd.z1 + 0.06, WIN);   // the wing's forward window
      box(structure, s > 0 ? 32.45 : -32.55, s > 0 ? 32.55 : -32.45, yb + 1.0, yb + 2.5, Bd.z0 + 0.5, Bd.z1 - 0.5, WIN);       // and its end window
      box(structure, Math.min(xi, xo), Math.max(xi, xo), yb + 3.1, yb + 3.4, Bd.z0 - 0.3, Bd.z1 + 0.3, WHITE_D);
      // the white fins under the wing, back to the ship's side
      box(structure, Math.min(xi, xo), Math.max(xi, xo), yb - 1.6, yb - 0.4, Bd.z0 + 2, Bd.z0 + 2.4, WHITE_D);
    }
  }

  const sMesh = meshOf(structure, PART_MAT);
  sMesh.name = 'icon-structure';
  far.add(sMesh);
  {
    // one geometry from all the balcony faces
    const g = mergeUV(faces);
    const m = new THREE.Mesh(g, M.balc); m.castShadow = true; m.receiveShadow = true; m.name = 'icon-cabins';
    far.add(m);
    const w = new THREE.Mesh(mergeUV(winFaces), M.win); w.castShadow = true; w.receiveShadow = true; w.name = 'icon-front';
    far.add(w);
  }

  // ---- the funnel: an oval stack with the crown and anchor, and the exhaust tops
  {
    const F = LAYOUT.funnel, zc = (F.z0 + F.z1) / 2;
    const g = new THREE.CylinderGeometry(1, 1, F.top - y16, 32, 1, true);
    g.scale(F.hw, 1, (F.z1 - F.z0) / 2); g.translate(0, (F.top + y16) / 2, zc);
    const m = new THREE.Mesh(g, M.funnel); m.castShadow = true; m.name = 'icon-funnel';
    far.add(m);
    const p = [];
    p.push({ geo: CYL(1, 1, 0.6, 32), color: NAVY, x: 0, y: F.top, z: zc, sx: F.hw, sz: (F.z1 - F.z0) / 2 });
    for (const [x, z] of [[-3, zc - 4], [3, zc - 4], [0, zc + 5], [-4, zc + 3], [4, zc + 3]]) p.push({ geo: CYL(1.1, 1.1, 3.2, 16), color: 0x2a2d31, x, y: F.top + 1.4, z });
    far.add(meshOf(p));
  }

  // ---- the AquaDome. On the real ship it sits right on the bridge at the very front: an egg-shaped glass drum
  // (bulging a little, the bridge wings at its foot), then a shallower faceted roof up to a small round crown. The glass
  // is a lattice of triangles (673 panes), green-blue on the drum and paler on the roof.
  const D = LAYOUT.dome;
  const domeAt = (f, h, th) => {                        // a point on ring f (fraction of the base) at height h, angle th
    const c = Math.cos(th), sn = Math.sin(th);          // th = 0 straight forward, PI/2 starboard
    return new THREE.Vector3(sn * D.hw * f, D.y + h, D.zc + c * f * (c > 0 ? D.z1 - D.zc : D.zc - D.z0));
  };
  const RINGS = [[1.0, 0], [1.03, 3.2], [1.05, 6.8], [1.04, 10], [0.98, 13], [0.86, 16], [0.69, 18.8], [0.48, 21.2], [0.28, 22.8], [0.15, 23.5]];
  {
    const NA = 64, pos = [], col = [], idx = [];
    const cDrum = new THREE.Color(0x4f9fae), cRoof = new THREE.Color(0xb3d9e3);
    RINGS.forEach(([f, h], r) => {
      const c = r <= 4 ? cDrum : cRoof;
      for (let i = 0; i <= NA; i++) { const p = domeAt(f, h, (i / NA) * Math.PI * 2); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
    });
    for (let r = 0; r < RINGS.length - 1; r++) for (let i = 0; i < NA; i++) {
      const a = r * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mat = M.domeGlass; mat.vertexColors = true; mat.color.set(0xffffff);
    const glass = new THREE.Mesh(g, mat); glass.name = 'icon-dome-glass'; glass.renderOrder = 2;
    far.add(glass);
    // the lattice: each ring's points, offset half a step on every other ring, joined round the ring and to the two
    // nearest points of the ring above; each strut a thin white ribbon lying on the glass
    const NS = 36, ribbons = [];
    const ringPt = (r, k) => domeAt(RINGS[r][0], RINGS[r][1], ((k + (r % 2) * 0.5) / NS) * Math.PI * 2);
    const rib = (A, B, w) => {
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const n = new THREE.Vector3(mid.x, (mid.y - D.y - 6) * 0.9, (mid.z - D.zc) * 0.95).normalize();
      const dir = B.clone().sub(A).normalize(), side = dir.clone().cross(n).normalize().multiplyScalar(w);
      const o = n.clone().multiplyScalar(0.06);
      ribbons.push([A.clone().add(side).add(o), A.clone().sub(side).add(o), B.clone().sub(side).add(o), B.clone().add(side).add(o), n]);
    };
    for (let r = 0; r < RINGS.length; r++) for (let k = 0; k < NS; k++) {
      rib(ringPt(r, k), ringPt(r, k + 1), r === 0 || r === 4 ? 0.3 : 0.14);
      if (r < RINGS.length - 1) { const up = r % 2 ? 1 : 0; rib(ringPt(r, k), ringPt(r + 1, k - 1 + up), 0.12); rib(ringPt(r, k), ringPt(r + 1, k + up), 0.12); }
    }
    const rp = new Float32Array(ribbons.length * 18), rn = new Float32Array(ribbons.length * 18), rc = new Float32Array(ribbons.length * 18).fill(0.93);
    ribbons.forEach(([a, b, c, d, n], i) => {
      [a, b, c, a, c, d].forEach((v, j) => { rp.set([v.x, v.y, v.z], i * 18 + j * 3); rn.set([n.x, n.y, n.z], i * 18 + j * 3); });
    });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(rn, 3)); fg.setAttribute('color', new THREE.BufferAttribute(rc, 3));
    const frame = new THREE.Mesh(fg, M.slide); frame.name = 'icon-dome-frame';
    far.add(frame);
    // the white ring at its foot, and the crown on top (a short drum with a cap)
    const p = [];
    const foot = [];
    for (let i = 0; i <= 64; i++) { const q = domeAt(1.005, 0, (i / 64) * Math.PI * 2); foot.push([q.x, q.z]); }
    p.push({ geo: prism(foot, D.y, D.y + 0.9), color: 0xf3f4f1 });
    const top = RINGS[RINGS.length - 1], cr = top[0];
    const crown = [];
    for (let i = 0; i <= 32; i++) { const q = domeAt(cr, 0, (i / 32) * Math.PI * 2); crown.push([q.x, q.z]); }
    p.push({ geo: prism(crown, D.y + top[1], D.top - 0.6), color: 0xf3f4f1 });
    p.push(roof(crown, D.top - 0.6, 0xdfe2e3));
    p.push({ geo: CYL(1.2, 1.6, 1.4, 16), color: 0xf3f4f1, x: 0, y: D.top + 0.1, z: D.zc - 1 });
    far.add(meshOf(p, M.slide));
  }

  // ---------------------------------------------------------------------------------------- mid detail
  const midParts = [];
  // lifeboats: 20 a side, orange and white, hanging in the side of deck 5 (instanced), with a gap at the gangway door
  const BOAT_Z = [];
  for (let k = 0; BOAT_Z.length < 20; k++) { const z = -136 + k * 11.8; if (Math.abs(z - LAYOUT.gangDoorZ) > 9) BOAT_Z.push(z); }
  {
    const lb = mergeParts([
      { geo: CYL(1.6, 1.6, 11.5, 14), color: 0xf28c1c, rx: Math.PI / 2, sx: 1, sy: 1, sz: 0.8 },
      { geo: B(3.0, 0.8, 11.2), color: 0xf4f5f2, y: 1.3 },
      { geo: B(2.6, 0.6, 5), color: 0xf28c1c, y: 1.9 },
    ]);
    const im = new THREE.InstancedMesh(lb, PART_MAT, 40);
    const mtx = new THREE.Matrix4();
    let n = 0;
    for (const s of [-1, 1]) for (const z of BOAT_Z) {
      mtx.makeTranslation(s * 25.6, DY(5) + 1.0, z);
      im.setMatrixAt(n++, mtx);
    }
    im.castShadow = true; im.name = 'icon-lifeboats';
    mid.add(im);
    // the davit arms behind them
    for (const s of [-1, 1]) for (const z of BOAT_Z) for (const dz of [-4, 4]) box(midParts, s * 24.3 - 0.2, s * 24.3 + 0.2, DY(5) - 1, DY(6) + 0.5, z + dz - 0.2, z + dz + 0.2, STEEL);
    // the gangway doors in the hull side on deck 5 (a recessed dark door with a white frame)
    for (const s of [-1, 1]) {
      box(midParts, s * 24.28 - 0.06, s * 24.28 + 0.06, DY(5) - 0.1, DY(5) + 2.5, LAYOUT.gangDoorZ - 1.6, LAYOUT.gangDoorZ + 1.6, 0xe4e6e3);
      box(midParts, s * 24.36 - 0.05, s * 24.36 + 0.05, DY(5), DY(5) + 2.3, LAYOUT.gangDoorZ - 1.3, LAYOUT.gangDoorZ + 1.3, 0x1d2733);
    }
  }
  // balcony dividers (white fins between balconies) on every cabin face, instanced
  {
    const fin = mergeParts([{ geo: B(0.12, 2.6, 1.6), color: 0xffffff }]);
    const spots0 = [];
    const ship = (x, y, z, yaw) => spots0.push([x, y, z, yaw]);
    for (let d = 7; d <= 14; d++) {
      const y = DY(d) + 1.3;
      for (let z = -144; z <= 150; z += 4) {
        if (z > FRONT - 2) continue;                                        // the rounded front has windows, not balconies
        if (z > 40 || z < -86 || d >= 8) {
          const hw = Math.min(SHIP.TOPW, hullHW(z, 13) + 1.6);
          if (hw < 6) continue;
          if (d >= 8 && z > 40 && z < 154) { ship(hw + 0.75, y, z, 0); ship(-hw - 0.75, y, z, 0); }
          else if (d >= 8 && z >= -86 && z <= 40) { ship(SHIP.TOPW + 0.75, y, z, 0); ship(-SHIP.TOPW - 0.75, y, z, 0); ship(9 - 0.75, y, z, 0); ship(-9 + 0.75, y, z, 0); }
          else if (d >= 8 && z < -86 && z > -146) { ship(SHIP.TOPW + 0.75, y, z, 0); ship(-SHIP.TOPW - 0.75, y, z, 0); }
          else if (d < 8) { ship(hw + 0.75, y, z, 0); ship(-hw - 0.75, y, z, 0); }
        }
      }
    }
    const im = new THREE.InstancedMesh(fin, PART_MAT, spots0.length);
    const mtx = new THREE.Matrix4(), col = new THREE.Color(0xf6f7f4);
    spots0.forEach(([x, y, z], i) => { mtx.makeTranslation(x, y, z); im.setMatrixAt(i, mtx); im.setColorAt(i, col); });
    im.name = 'icon-balcony-fins';
    mid.add(im);
  }
  // the tower tops' new places (bars, cabanas, the lift lobbies): loungers and the crowd keep out of these
  const TOP_KEEP = [[9.5, 21, 10, 30], [-21, -9.5, 10, 33], [-21, -9.5, -54, -36], [10.5, 16.5, 2, 10], [-16.5, -10.5, 2, 10]];
  // railings: posts and glass all round the open decks
  const railRuns = [];                 // [x0, z0, x1, z1, y]
  const rail = (x0, z0, x1, z1, y) => railRuns.push([x0, z0, x1, z1, y]);

  // ---------------------------------------------------------------------------------------- Chill Island (deck 15)
  {
    const P = LAYOUT.pool;
    // deck boards over the forward block top and the tower tops
    box(midParts, -24, 24, y15 - 0.12, y15, 40, 100, TEAK);
    for (const s of [-1, 1]) box(midParts, s > 0 ? 9 : -26, s > 0 ? 26 : -9, y15 - 0.12, y15, -86, 40, TEAK);
    box(midParts, -24, 24, y15 - 0.12, y15, -146, -86, 0x9fb2c0);
    // Royal Bay Pool: the biggest pool at sea, with its swim-up bar (Swim & Tonic) in the middle
    const pool = (x0, x1, z0, z1, depth, name) => {
      box(midParts, x0 - 0.6, x1 + 0.6, y15, y15 + 0.12, z0 - 0.6, z1 + 0.6, 0x1d7fa0);          // the pool's floor (seen through the water)
      for (const [a0, a1, b0, b1] of [[x0 - 0.6, x1 + 0.6, z0 - 0.6, z0], [x0 - 0.6, x1 + 0.6, z1, z1 + 0.6], [x0 - 0.6, x0, z0, z1], [x1, x1 + 0.6, z0, z1]]) box(midParts, a0, a1, y15, y15 + 0.35, b0, b1, 0xe9e5dc);   // coping
      const w = new THREE.Mesh(B(x1 - x0, 0.06, z1 - z0), M.pool);
      w.position.set((x0 + x1) / 2, y15 + 0.26, (z0 + z1) / 2); w.name = name;
      mid.add(w);
      plan.wall(x0, x1, z0, z1, y15 - 2, y15 + 0.3, { tag: 'pool', cam: false });            // (you walk round it; the edge is a kerb)
    };
    pool(-11, 11, 54, 84, 1.4, 'royal-bay-pool');
    box(midParts, -3.5, 3.5, y15, y15 + 1.2, 66, 72, 0x2a6f8f);                              // Swim & Tonic: the bar in the pool
    box(midParts, -3.8, 3.8, y15 + 3.4, y15 + 3.7, 65.7, 72.3, 0xf4f5f2);
    for (const [x, z] of [[-3.3, 66.2], [3.3, 66.2], [-3.3, 71.8], [3.3, 71.8]]) box(midParts, x - 0.12, x + 0.12, y15, y15 + 3.4, z - 0.12, z + 0.12, STEEL);
    // the Cove Pool with its infinity edge on the side gallery, and hot tubs
    pool(13, 22.5, 46, 62, 1.2, 'cove-pool');
    for (const [x, z] of [[-18, 50], [-18, 58], [18, 74], [18, 82]]) {
      const hot = new THREE.Mesh(CYL(1.9, 1.9, 0.3, 24), M.pool); hot.position.set(x, y15 + 0.6, z); mid.add(hot);
      midParts.push({ geo: CYL(2.3, 2.3, 0.5, 24), color: 0xe9e5dc, x, y: y15 + 0.25, z });
      plan.wall(x - 2.3, x + 2.3, z - 2.3, z + 2.3, y15 - 1, y15 + 0.5, { cam: false });
    }
    // sun loungers: rows round the pools (instanced)
    const lounger = mergeParts([{ geo: B(0.7, 0.12, 1.9), color: 0xffffff, y: 0.38 }, { geo: B(0.7, 0.1, 0.7), color: 0xffffff, y: 0.65, z: -0.75, rx: -0.6 }, { geo: B(0.66, 0.38, 0.06), color: 0x9aa3ab, y: 0.19, z: 0.85 }, { geo: B(0.66, 0.38, 0.06), color: 0x9aa3ab, y: 0.19, z: -0.6 }]);
    const ls = [];
    for (let z = 48; z <= 92; z += 2.4) for (const x of [-20, -16.5, 15.5]) if (!(x > 13 && z < 63)) ls.push([x, z]);
    // (the tower tops: the outer column gave way to the jogging track; the bars, cabanas and lift lobbies keep clear)
    for (let z = -80; z <= 34; z += 3) for (const x of [-19.5, -16, 12.5, 16, 19.5]) if (!TOP_KEEP.some((k) => x > k[0] - 0.4 && x < k[1] + 0.4 && z > k[2] - 1 && z < k[3] + 1)) ls.push([x, z]);
    const im = new THREE.InstancedMesh(lounger, PART_MAT, ls.length);
    const mtx = new THREE.Matrix4();
    ls.forEach(([x, z], i) => { mtx.makeTranslation(x, y15, z); im.setMatrixAt(i, mtx); });
    im.name = 'icon-loungers'; mid.add(im);
    for (const [x, z] of ls) plan.wall(x - 0.35, x + 0.35, z - 0.95, z + 0.95, y15, y15 + 0.7, { cam: false });
    // umbrellas
    for (const [x, z, c] of [[-14, 46, 0x0b2f6b], [-14, 92, 0x29b6e8], [14, 92, 0x0b2f6b], [-21, 70, 0xf28c1c], [21, 68, 0x29b6e8]]) {
      midParts.push({ geo: CYL(0.07, 0.07, 2.6, 6), color: 0xdddddd, x, y: y15 + 1.3, z });
      midParts.push({ geo: new THREE.ConeGeometry(1.8, 0.7, 10), color: c, x, y: y15 + 2.85, z });
    }
    // the deck 15 / 16 edges get railings (the park well too)
    rail(-24, 40, -24, 100, y15); rail(24, 40, 24, 100, y15);
    for (const s of [-1, 1]) { rail(s * 26, -86, s * 26, 40, y15); rail(s * 9, -80, s * 9, 40, y15); }
    rail(-9, -80, 9, -80, y15); rail(-9, 40, 9, 40, y15);
    plan.floor(-24, 24, 40, 100, y15, { tag: 'chill' });
    for (const s of [-1, 1]) plan.floor(s > 0 ? 9 : -26, s > 0 ? 26 : -9, -86, 40, y15, { tag: 'chill' });
    for (const s of [-1, 1]) { plan.wall(s > 0 ? 25.6 : -26.2, s > 0 ? 26.2 : -25.6, -86, 40, y15, y15 + 1.15, { cam: false }); plan.wall(s > 0 ? 9 : -9.4, s > 0 ? 9.4 : -9, -80, 40, y15, y15 + 1.15, { cam: false }); }
    plan.wall(-9, 9, -80.4, -80, y15, y15 + 1.15, { cam: false }); plan.wall(-9, 9, 40, 40.4, y15, y15 + 1.15, { cam: false });
    for (const s of [-1, 1]) plan.wall(s > 0 ? 23.8 : -24.4, s > 0 ? 24.4 : -23.8, 40, 100, y15, y15 + 1.15, { cam: false });
    // the side galleries (deck 16) are solid from below on the pool side: a wall, with the gallery reached by ramps
    for (const s of [-1, 1]) plan.wall(s > 0 ? 16 : -24.5, s > 0 ? 24.5 : -16, 63, 98, y15, y16 - 0.1);
    spots.chill = { x: 0, y: y15, z: 48, yaw: 0, deck: 15, name: 'Chill Island · Royal Bay Pool' };
  }

  // ---------------------------------------------------------------------------------------- AquaDome (deck 15 fwd)
  {
    { const fl = []; for (let i = 0; i <= 48; i++) { const q = domeAt(0.995, 0, (i / 48) * Math.PI * 2); fl.push([q.x, q.z]); } midParts.push(roof(fl, y15 + 0.01, 0x3e4a55)); }
    plan.floor(-22, 22, 100, 148, y15, { ceil: D.top - 2, tag: 'dome' });
    // the AquaTheater: the pool (deepest at sea), the stage around it, the 10 m diving towers and the seats
    const pz = 126;
    box(midParts, -10.6, 10.6, y15, y15 + 0.5, pz - 7.6, pz + 7.6, 0xd9dde0);
    const w = new THREE.Mesh(B(20, 0.1, 14), M.pool); w.position.set(0, y15 + 0.42, pz); w.name = 'aquatheater-pool'; mid.add(w);
    plan.wall(-10.6, 10.6, pz - 7.6, pz + 7.6, y15 - 1, y15 + 0.5, { cam: false });
    for (const x of [-7, 7]) {
      box(midParts, x - 0.8, x + 0.8, y15, y15 + 10, pz + 9, pz + 10.6, 0x8d96a0);
      box(midParts, x - 1.4, x + 1.4, y15 + 10, y15 + 10.3, pz + 6.8, pz + 10.6, 0xb9c2ca);   // the boards
      plan.wall(x - 0.8, x + 0.8, pz + 9, pz + 10.6, y15, y15 + 10);
    }
    // the waterfall down the back of the dome (a falling sheet of light blue)
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(8, 18), new THREE.MeshBasicMaterial({ color: 0xcdeffa, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    fall.position.set(0, y15 + 9, pz + 14.5); fall.name = 'dome-waterfall'; mid.add(fall);
    anim.push((dt, t) => { fall.material.opacity = 0.45 + 0.12 * Math.sin(t * 9); });
    // seats facing the pool, in rows rising back toward the dome's middle
    for (let r = 0; r < 6; r++) {
      const z0 = pz - 10 - r * 1.2, y = y15 + r * 0.45;
      box(midParts, -15, 15, y15, y + 0.45, z0 - 1.2, z0, 0x2d3c4c);
      for (let x = -14; x <= 14; x += 0.8) box(midParts, x - 0.28, x + 0.28, y + 0.45, y + 0.95, z0 - 0.9, z0 - 0.3, 0x1c6fb3);
    }
    plan.floor(-15, 15, pz - 17.2, pz - 10, y15, { y1: y15 + 2.7, along: 'z', tag: 'dome' });  // (rows climb like a ramp)
    // the dome's own rim walls (glass to the camera), round its egg-shaped foot
    for (let k = 0; k < 32; k++) {
      const A = domeAt(0.97, 0, (k / 32) * Math.PI * 2), Bq = domeAt(0.97, 0, ((k + 1) / 32) * Math.PI * 2);
      if (Math.min(A.z, Bq.z) < 101.5) continue;                                          // the entrance side
      plan.wall(Math.min(A.x, Bq.x) - 0.3, Math.max(A.x, Bq.x) + 0.3, Math.min(A.z, Bq.z) - 0.3, Math.max(A.z, Bq.z) + 0.3, y15, y15 + 6, { cam: false });
    }
    spots.dome = { x: 0, y: y15, z: 104, yaw: 0, deck: 15, name: 'AquaDome · AquaTheater' };
  }

  // ---------------------------------------------------------------------------------------- Thrill Island (deck 16)
  const slides = [];
  {
    const T = LAYOUT.thrill;
    box(midParts, -24, 24, y16 - 0.1, y16 + 0.02, T.z0, T.z1, 0x3a7fb5);
    plan.floor(-24, 24, T.z0, T.z1, y16, { tag: 'thrill' });
    rail(-24, T.z0, -24, T.z1, y16); rail(24, T.z0, 24, T.z1, y16); rail(-24, T.z0, 24, T.z0, y16);
    plan.wall(-24.4, -23.8, T.z0, T.z1, y16, y16 + 1.15, { cam: false }); plan.wall(23.8, 24.4, T.z0, T.z1, y16, y16 + 1.15, { cam: false });
    for (const [x0, x1] of [[-24, -20], [-12, 12], [20, 24]]) plan.wall(x0, x1, T.z1, T.z1 + 0.4, y16, y16 + 1.15, { cam: false, tag: 'rail86' });
    plan.wall(-24, 24, T.z0 - 0.4, T.z0, y16, y16 + 1.15, { cam: false });
    // ramps from the tower tops (deck 15) up to Thrill Island (deck 16), one each side
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? 12 : -20, x1 = s > 0 ? 20 : -12;
      plan.floor(x0, x1, -86, -71, y16, { y1: y15, along: 'z', tag: 'ramp' });
      box(midParts, x0, x1, y15, y15 + 0.15, -86, -71, 0x9aa3ab, { });
      structure.push({ geo: B(x1 - x0, 0.3, 15.3), color: 0xb0b8bf, x: (x0 + x1) / 2, y: (y15 + y16) / 2, z: -78.5, rx: -Math.atan2(3, 15) });
    }
    // the funnel stands in the middle: solid
    const F = LAYOUT.funnel;
    plan.wall(-F.hw, F.hw, F.z0, F.z1, y16, F.top);
    // FlowRider (two surf simulators) at the stern end
    // (5 m from the middle line, so the aft lifts open onto a 2 m walk between them and the slide tower)
    for (const x of [-12, 12]) {
      box(midParts, x - 5, x + 5, y16, y16 + 0.6, -145, -132, 0x1c6fb3);
      const wv = new THREE.Mesh(B(8.8, 0.1, 11.5), M.pool); wv.position.set(x, y16 + 0.66, -138.5); wv.rotation.x = 0.12; mid.add(wv);
      plan.wall(x - 5, x + 5, -145, -132, y16, y16 + 0.6, { cam: false });
    }
    spots.flowriders = [-12, 12].map((x) => ({ x, y: y16, z: -138.5, deck: 16, name: 'FlowRider' }));
    // Adrenaline Peak: the climbing wall up the forward face of the funnel
    {
      const rng = mulberry32(0x1C0A);
      box(midParts, -6, 6, y16, y16 + 14, F.z1 + 0.1, F.z1 + 0.6, 0x6b7c8a);
      for (let i = 0; i < 70; i++) midParts.push({ geo: B(0.25, 0.2, 0.2), color: [0xf28c1c, 0x2fc3df, 0xe23b4e, 0xffd23b][i % 4], x: -5.5 + rng() * 11, y: y16 + 0.5 + rng() * 13, z: F.z1 + 0.7 });
    }
    // the mini golf course on the port side
    box(midParts, -23, -14, y16, y16 + 0.08, -128, -102, 0x3f9b3a);
    for (const h of GOLF) {
      const [x, z] = h.cup;
      midParts.push({ geo: CYL(0.08, 0.08, 0.04, 8), color: 0x111111, x, y: y16 + 0.1, z }, { geo: B(0.02, 1.2, 0.02), color: 0xffffff, x, y: y16 + 0.7, z }, { geo: B(0.02, 0.25, 0.4), color: 0xe23b4e, x, y: y16 + 1.2, z: z + 0.2 });
      midParts.push({ geo: B(0.9, 0.03, 0.9), color: 0x2f7d2b, x: h.tee[0], y: y16 + 0.1, z: h.tee[1] });          // the tee mat
    }
    // the climbing wall's start: a mat and a sign at its foot
    box(midParts, -4, 4, y16, y16 + 0.12, F.z1 + 0.6, F.z1 + 2.6, 0x2a6f8f);
    spots.climb = { x: 0, y: y16, z: F.z1 + 1.6, top: y16 + 13.4, wallZ: F.z1 + 0.9, deck: 16, name: 'Adrenaline Peak' };
    spots.golf = { y: y16, holes: GOLF, deck: 16, name: 'Mini golf' };
    spots.thrill = { x: 0, y: y16, z: -88, yaw: Math.PI, deck: 16, name: 'Thrill Island' };

    // ---- Category 6: the slide tower and six slides
    const TZ = -128, TY = y16 + 15.5;                       // the top platform (where the slides start)
    box(midParts, -5, 5, y16, TY, TZ - 5, TZ + 5, 0x2a6f8f);
    box(midParts, -6, 6, TY, TY + 0.3, TZ - 6, TZ + 6, 0xe9e5dc);
    box(midParts, -6, 6, TY + 4.0, TY + 4.3, TZ - 6, TZ + 6, 0xf28c1c);                    // the canopy
    for (const [x, z] of [[-5.8, TZ - 5.8], [5.8, TZ - 5.8], [-5.8, TZ + 5.8], [5.8, TZ + 5.8]]) box(midParts, x - 0.15, x + 0.15, TY, TY + 4, z - 0.15, z + 0.15, STEEL);
    midParts.push({ geo: B(9.6, 1.6, 0.2), color: NAVY, x: 0, y: TY + 3.0, z: TZ + 6.1 });
    plan.wall(-5, 5, TZ - 5, TZ + 5, y16, TY);
    plan.floor(-6, 6, TZ - 6, TZ + 6, TY, { tag: 'slidetop' });
    rail(-6, TZ - 6, 6, TZ - 6, TY); rail(-6, TZ + 6, 6, TZ + 6, TY); rail(-6, TZ - 6, -6, TZ + 6, TY); rail(6, TZ - 6, 6, TZ + 6, TY);
    // splash-out pool where every slide ends
    box(midParts, -22, -8, y16, y16 + 0.5, -100, -88, 0xe9e5dc);
    const sp = new THREE.Mesh(B(13, 0.1, 11), M.pool); sp.position.set(-15, y16 + 0.45, -94); mid.add(sp);
    // the slides: each a curve from the top platform down to the splash-out, open (half-pipe) or closed tube
    const top = (dx, dz) => new THREE.Vector3(dx, TY + 0.3, TZ + dz);
    const end = (x, z) => new THREE.Vector3(x, y16 + 0.9, z);
    const defs = [
      { name: 'Pressure Drop', color: 0xe23b4e, r: 0.7, open: true, pts: [top(0, -6), new THREE.Vector3(0, TY - 1, TZ - 9), new THREE.Vector3(0, y16 + 3, TZ - 16), new THREE.Vector3(-6, y16 + 1.6, -108), end(-13, -97)] },
      { name: 'Frightening Bolt', color: 0xffd23b, r: 0.65, pts: [top(-6, 0), new THREE.Vector3(-14, TY - 3, TZ), new THREE.Vector3(-20, TY - 7, TZ + 10), new THREE.Vector3(-26, y16 + 6, TZ + 18), new THREE.Vector3(-20, y16 + 3, -100), end(-17, -96)] },
      { name: 'Storm Surge', color: 0x7b4bd6, r: 1.4, open: true, pts: [top(6, 0), new THREE.Vector3(14, TY - 2, TZ - 4), new THREE.Vector3(20, TY - 5, TZ - 14), new THREE.Vector3(26, TY - 8, TZ + 2), new THREE.Vector3(18, y16 + 4, -104), new THREE.Vector3(2, y16 + 2, -98), end(-10, -92)] },
      { name: 'Hurricane Hunter', color: 0x1c6fb3, r: 1.4, open: true, pts: [top(4, 6), new THREE.Vector3(10, TY - 2, TZ + 12), new THREE.Vector3(4, TY - 6, TZ + 20), new THREE.Vector3(-8, TY - 9, TZ + 18), new THREE.Vector3(-14, y16 + 3, -104), end(-12, -95)] },
      { name: 'Navigator', color: 0x2fc3df, r: 0.75, open: true, pts: [top(-3, 6), new THREE.Vector3(-3, TY - 3, TZ + 13), new THREE.Vector3(-3, y16 + 5, TZ + 21), new THREE.Vector3(-14, y16 + 2, -101), end(-19, -92)] },
      { name: 'Storm Chasers', color: 0xf28c1c, r: 0.75, pts: [top(-1, 6), new THREE.Vector3(-1, TY - 3, TZ + 13), new THREE.Vector3(-1, y16 + 5, TZ + 21), new THREE.Vector3(-11, y16 + 2, -99), end(-16, -91)] },
    ];
    const sp2 = [];
    for (const d of defs) {
      const curve = new THREE.CatmullRomCurve3(d.pts, false, 'centripetal');
      const segs = 80, rad = d.r;
      let geo;
      if (d.open) {
        // a half pipe: the lower half of a tube
        geo = new THREE.TubeGeometry(curve, segs, rad, 10, false);
        const pos = geo.attributes.position, n = geo.attributes.normal;
        const keep = [];
        const idx = geo.index.array;
        for (let i = 0; i < idx.length; i += 3) { let up = 0; for (let k = 0; k < 3; k++) up += n.getY(idx[i + k]); if (up < 0.8) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
        geo.setIndex(keep);
        void pos;
      } else geo = new THREE.TubeGeometry(curve, segs, rad, 12, false);
      const c = new THREE.Color(d.color), cols = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < cols.length; i += 3) { cols[i] = c.r; cols[i + 1] = c.g; cols[i + 2] = c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      sp2.push(geo);
      slides.push({ name: d.name, curve, length: curve.getLength(), open: !!d.open });
      // the struts holding it up, every few metres where it is high (none on the sports court)
      for (let k = 2; k < 20; k += 3) {
        const p = curve.getPointAt(k / 20);
        if (p.y - y16 > 2.5 && Math.abs(p.x) < 23 && p.z > -145 && !(p.x > 10.5 && p.z > -131 && p.z < -110)) box(midParts, p.x - 0.12, p.x + 0.12, y16, p.y - rad, p.z - 0.12, p.z + 0.12, STEEL);
      }
    }
    const sm = new THREE.Mesh(mergeGeos(sp2), M.slide); sm.castShadow = true; sm.name = 'icon-slides';
    mid.add(sm);
    spots.slides = { x: 0, y: TY, z: TZ - 4, yaw: Math.PI, deck: 19, name: 'Category 6 · the slide tops' };

    // ---- Crown's Edge: a ropes course along the starboard edge, ending on a plank out over the sea
    const CE = { x0: 18, x1: 34, z: -100, y: y16 + 4.2 };
    // a ramp up from the deck to the start of the course (x 10 at the deck, x 16.4 at the course)
    plan.floor(10, 16.4, -101, -99, y16, { y1: CE.y, along: 'x', tag: 'ramp' });
    plan.wall(10, 16.4, -101.4, -101, y16, CE.y + 1.1, { cam: false }); plan.wall(10, 16.4, -99, -98.6, y16, CE.y + 1.1, { cam: false });
    structure.push({ geo: B(Math.hypot(6.4, CE.y - y16), 0.25, 2), color: 0x2a6f8f, x: 13.2, y: (y16 + CE.y) / 2 - 0.1, z: -100, rz: Math.atan2(CE.y - y16, 6.4) });
    for (const z of [-101.2, -98.8]) structure.push({ geo: B(Math.hypot(6.4, CE.y - y16), 0.08, 0.08), color: 0xffd23b, x: 13.2, y: (y16 + CE.y) / 2 + 1.0, z, rz: Math.atan2(CE.y - y16, 6.4) });
    box(midParts, 16.4, 18.5, CE.y - 0.2, CE.y, -101.5, -98.5, 0x2a6f8f);
    // the course itself: beams and nets out from the tower to the plank 9 m past the hull side
    for (let x = 18.5; x < CE.x1; x += 2.5) {
      box(midParts, x, x + 1.6, CE.y - 0.15, CE.y, -101, -99, 0x6b4a2e);
      for (const z of [-101.1, -98.9]) box(midParts, x - 0.05, x + 1.65, CE.y + 1.0, CE.y + 1.1, z - 0.05, z + 0.05, 0xffd23b);
    }
    for (const x of [18.5, 26, 33.5]) box(midParts, x - 0.2, x + 0.2, CE.y, CE.y + 6, -100.2, -99.8, STEEL);
    box(midParts, 18.5, 33.5, CE.y + 6, CE.y + 6.3, -100.4, -99.6, STEEL);
    plan.floor(16.4, CE.x1, -101, -99, CE.y, { tag: 'crownsedge' });
    plan.wall(16.4, CE.x1, -101.5, -101.05, CE.y, CE.y + 1.2, { cam: false }); plan.wall(16.4, CE.x1, -98.95, -98.5, CE.y, CE.y + 1.2, { cam: false });
    plan.wall(CE.x1, CE.x1 + 0.5, -101.5, -98.5, CE.y, CE.y + 1.2, { cam: false });
    spots.crownsedge = { x: 31, y: CE.y, z: -100, yaw: Math.PI / 2, deck: 16, name: "Crown's Edge" };
    spots.crownsedgeEnd = { x: CE.x1 - 1, y: CE.y, z: -100 };
  }

  // ---------------------------------------------------------------------------------------- the top decks: more of the real ship
  // (9 Dec 2026, Michael: "more on top of the ship, most things on the real ship"): on the tower tops (deck 15) the
  // Lime & Coconut bar, the Pesky Parrot, cabanas, palms, umbrellas and a jogging track round the park; on Thrill
  // Island (deck 16) a sports court; behind the AquaDome the radar mast; aft, over Surfside, the Hideaway (on the
  // real ship an adults' pool with a suspended infinity pool; here it is for everyone)
  {
    const sign = (text, bg, w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, bg), toneMapped: false }));
      m.position.set(x, y, z); m.rotation.y = ry; mid.add(m); return m;
    };
    const ringWalls = (x0, x1, z0, z1, y, h, th, color, top = 0xf4f1ea) => {           // a counter all round (you stand outside it)
      for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + th], [x0, x1, z1 - th, z1], [x0, x0 + th, z0, z1], [x1 - th, x1, z0, z1]]) {
        box(midParts, a0, a1, y, y + h, b0, b1, color); box(midParts, a0 - 0.05, a1 + 0.05, y + h, y + h + 0.08, b0 - 0.05, b1 + 0.05, top);
      }
      plan.wall(x0, x1, z0, z1, y, y + h, { cam: false });
    };
    const post = (x, z, y0, y1, color = 0x6b4a2e, w = 0.25) => { box(midParts, x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, color); plan.wall(x - w / 2, x + w / 2, z - w / 2, z + w / 2, y0, y1, { cam: false }); };
    const prng = mulberry32(0x70D5);
    // a palm: a leaning trunk in five pieces and a crown of drooping fronds
    const palm = (x, y, z, h = 5.5) => {
      const lean = (prng() - 0.5) * 0.9, dir = prng() * Math.PI * 2;
      let tx = x, tz = z;
      for (let i = 0; i < 5; i++) {
        const k = (i + 1) / 5, ox = x + Math.sin(dir) * lean * k * k, oz = z + Math.cos(dir) * lean * k * k;
        midParts.push({ geo: CYL(0.17 - 0.015 * i, 0.21 - 0.015 * i, h / 5 + 0.08, 6), color: i % 2 ? 0x8a6a45 : 0x7a5c3a, x: (tx + ox) / 2, y: y + h / 5 * (i + 0.5), z: (tz + oz) / 2 });
        tx = ox; tz = oz;
      }
      for (let k = 0; k < 8; k++) {
        const g = B(0.5, 0.04, 2.7); g.translate(0, 0, 1.35); g.rotateX(0.35 + prng() * 0.3); g.rotateY((k / 8) * Math.PI * 2 + prng() * 0.4);
        midParts.push({ geo: g, color: k % 2 ? 0x3f8f3a : 0x2f7a2e, x: tx, y: y + h, z: tz });
      }
      midParts.push({ geo: new THREE.SphereGeometry(0.3, 6, 5), color: 0x6b4a2e, x: tx, y: y + h - 0.2, z: tz });
    };
    const planterPalm = (x, z, y = y15) => {
      box(midParts, x - 0.8, x + 0.8, y, y + 0.6, z - 0.8, z + 0.8, 0xf4f1ea); box(midParts, x - 0.7, x + 0.7, y + 0.6, y + 0.62, z - 0.7, z + 0.7, 0x5b4630);
      plan.wall(x - 0.8, x + 0.8, z - 0.8, z + 0.8, y, y + 0.6, { cam: false });
      palm(x, y + 0.6, z, 4.6 + prng() * 1.6);
    };
    const umbrella = (x, z, c, y = y15) => {
      midParts.push({ geo: CYL(0.06, 0.06, 2.6, 6), color: 0xdddddd, x, y: y + 1.3, z });
      midParts.push({ geo: new THREE.ConeGeometry(1.7, 0.6, 10), color: c, x, y: y + 2.8, z });
    };
    const UMB = [0x0b2f6b, 0x29b6e8, 0xf28c1c, 0xffd23b, 0xe23b4e, 0xffffff];
    const inKeep = (x, z, pad = 1) => TOP_KEEP.some((k) => x > k[0] - pad && x < k[1] + pad && z > k[2] - pad && z < k[3] + pad);

    // ---- palms in planters along the park's edge, umbrellas between the loungers
    for (const s of [-1, 1]) for (const z of [-74, -62, -50, -26, -14, 36]) if (!inKeep(s * 10.7, z)) planterPalm(s * 10.7, z);
    { let i = 0; for (const s of [-1, 1]) for (let z = -77; z <= 34; z += 9) if (!inKeep(s * 17.8, z, 1.8)) umbrella(s * 17.8, z, UMB[i++ % UMB.length]); }

    // ---- the jogging track: a red running lane all round the park, past the pools at the front and the Windjammer aft
    {
      const lane = (x0, x1, z0, z1) => { box(midParts, x0, x1, y15, y15 + 0.02, z0, z1, 0xb5523b); };
      const line = (x0, x1, z0, z1) => box(midParts, x0, x1, y15 + 0.02, y15 + 0.03, z0, z1, 0xffffff);
      for (const s of [-1, 1]) { lane(s > 0 ? 21 : -23.4, s > 0 ? 23.4 : -21, -84.6, 43.4); line(s > 0 ? 22.17 : -22.23, s > 0 ? 22.23 : -22.17, -82.2, 41); }
      lane(-21, 21, 41, 43.4); lane(-21, 21, -84.6, -82.2);
      line(-22.2, 22.2, 42.17, 42.23); line(-22.2, 22.2, -83.43, -83.37);
      for (const s of [-1, 1]) for (let z = -70; z < 40; z += 25) line(s > 0 ? 21 : -23.4, s > 0 ? 23.4 : -21, z - 0.08, z + 0.08);   // marks every 25 m
      // the start: a post with the sign
      box(midParts, 24.4, 24.6, y15, y15 + 2.6, -60.1, -59.9, STEEL);
      sign('Jogging track · 340 m', '#b5523b', 3.2, 0.6, 24.35, y15 + 2.2, -60, -Math.PI / 2);
      const pts = [[22.2, -60], [22.2, 42.2], [-22.2, 42.2], [-22.2, -83.4], [22.2, -83.4], [22.2, -60]];
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      spots.track = { x: 22.2, y: y15, z: -60, pts, len, deck: 15, name: 'Jogging track' };
    }

    // ---- Lime & Coconut: the big open-air bar on the starboard tower top (two levels, a green canopy, palms)
    {
      const cx = 15.2, cz = 20;
      box(midParts, 10, 20.6, y15, y15 + 0.06, 11.6, 28.4, 0xe8dcc0);
      ringWalls(cx - 3.5, cx + 3.5, cz - 3.5, cz + 3.5, y15, 1.1, 0.7, 0x6dbb3c);
      box(midParts, cx - 0.9, cx + 0.9, y15, y15 + 2.4, cz - 0.9, cz + 0.9, 0xf4f1ea);              // the back bar in the middle
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; midParts.push({ geo: CYL(0.07, 0.07, 0.34, 6), color: [0x7cc242, 0xffd23b, 0xf28c1c, 0x2fc3df][k % 4], x: cx + Math.cos(a) * 1.0, y: y15 + 1.6 + (k % 2) * 0.45, z: cz + Math.sin(a) * 1.0 }); }
      for (let i = 0; i < 6; i++) for (const [dx, dz] of [[-4.2, -2.5 + i], [4.2, -2.5 + i], [-2.5 + i, -4.2], [-2.5 + i, 4.2]]) midParts.push({ geo: CYL(0.24, 0.2, 0.75, 8), color: i % 2 ? 0x2fc3df : 0x7cc242, x: cx + dx, y: y15 + 0.37, z: cz + dz });   // stools
      for (const [x, z] of [[10.5, 12.1], [19.9, 12.1], [10.5, 27.9], [19.9, 27.9]]) post(x, z, y15, y15 + 3.4, 0xf4f1ea, 0.3);
      box(midParts, 10.1, 20.3, y15 + 3.4, y15 + 3.62, 11.7, 28.3, 0x7cc242);                           // the canopy (the upper level's floor)
      for (let z = 12; z < 28.3; z += 1.6) box(midParts, 10.05, 20.35, y15 + 3.62, y15 + 3.66, z, z + 0.8, 0xf4f5f2);
      box(midParts, cx - 3.2, cx + 3.2, y15 + 3.66, y15 + 4.9, cz - 3.2, cz + 3.2, 0xf4f1ea);              // the upper bar
      box(midParts, cx - 3.4, cx + 3.4, y15 + 4.9, y15 + 5.1, cz - 3.4, cz + 3.4, 0x5fae3b);
      midParts.push({ geo: new THREE.ConeGeometry(4.6, 1.4, 12), color: 0xc9a25a, x: cx, y: y15 + 5.8, z: cz });   // a thatched top
      for (const [x, z] of [[10.6, 12.2], [19.8, 12.2], [10.6, 27.8], [19.8, 27.8]]) { box(midParts, x - 0.04, x + 0.04, y15 + 3.66, y15 + 4.7, z - 0.04, z + 0.04, STEEL); }
      rail(10.3, 11.9, 20.1, 11.9, y15 + 3.62); rail(10.3, 28.1, 20.1, 28.1, y15 + 3.62); rail(10.3, 11.9, 10.3, 28.1, y15 + 3.62); rail(20.1, 11.9, 20.1, 28.1, y15 + 3.62);
      sign('Lime & Coconut', '#5fae3b', 6, 1.1, 10.0, y15 + 2.75, cz, -Math.PI / 2);
      sign('Lime & Coconut', '#5fae3b', 6, 1.1, cx, y15 + 2.75, 11.55, Math.PI);
      sign('Lime & Coconut', '#5fae3b', 6, 1.1, cx, y15 + 2.75, 28.45, 0);
      palm(20.4, y15, 11.2, 6.4); palm(20.4, y15, 28.8, 5.6);
      spots.limecoconut = { x: cx, y: y15, z: cz, r: 6.5, deck: 15, name: 'Lime & Coconut' };
    }

    // ---- the Pesky Parrot: a tiki bar with a thatched roof and a giant parrot on top (port tower top)
    {
      const cx = -15.2, cz = -45;
      box(midParts, -20.6, -9.8, y15, y15 + 0.06, -52.5, -37.5, 0xd9c49a);
      ringWalls(cx - 3, cx + 3, cz - 3, cz + 3, y15, 1.1, 0.7, 0xe23b4e);
      box(midParts, cx - 0.8, cx + 0.8, y15, y15 + 2.2, cz - 0.8, cz + 0.8, 0x6b4a2e);
      for (let i = 0; i < 5; i++) for (const [dx, dz] of [[-3.7, -2 + i], [3.7, -2 + i], [-2 + i, -3.7], [-2 + i, 3.7]]) midParts.push({ geo: CYL(0.24, 0.2, 0.75, 8), color: i % 2 ? 0xffd23b : 0x1c6fb3, x: cx + dx, y: y15 + 0.37, z: cz + dz });
      for (const [x, z] of [[-20, -51.6], [-10.4, -51.6], [-20, -38.4], [-10.4, -38.4]]) post(x, z, y15, y15 + 3.4, 0x6b4a2e, 0.35);
      midParts.push({ geo: new THREE.ConeGeometry(8, 2.6, 10), color: 0xc9a25a, x: cx, y: y15 + 4.7, z: cz });
      midParts.push({ geo: CYL(7.6, 7.6, 0.35, 10), color: 0xa8823f, x: cx, y: y15 + 3.45, z: cz });
      // the parrot (red, blue and yellow), perched on the roof's peak
      const py = y15 + 6.0, red = 0xe23b4e;
      midParts.push({ geo: new THREE.SphereGeometry(0.9, 12, 9), color: red, x: cx, y: py + 1.2, z: cz, sy: 1.5 });
      midParts.push({ geo: new THREE.SphereGeometry(0.62, 12, 9), color: red, x: cx, y: py + 2.75, z: cz + 0.35 });
      midParts.push({ geo: new THREE.ConeGeometry(0.22, 0.6, 8), color: 0xffd23b, x: cx, y: py + 2.6, z: cz + 1.0, rx: Math.PI / 2 + 0.5 });
      for (const sx of [-1, 1]) {
        midParts.push({ geo: new THREE.SphereGeometry(0.12, 8, 6), color: 0x111111, x: cx + sx * 0.42, y: py + 2.95, z: cz + 0.7 });
        midParts.push({ geo: B(0.25, 1.6, 0.9), color: 0x1c6fb3, x: cx + sx * 0.95, y: py + 1.3, z: cz - 0.1, rz: sx * 0.25 });
        midParts.push({ geo: B(0.22, 0.5, 0.8), color: 0xffd23b, x: cx + sx * 1.0, y: py + 0.45, z: cz - 0.15, rz: sx * 0.25 });
      }
      midParts.push({ geo: B(0.5, 1.8, 0.18), color: 0x1c6fb3, x: cx, y: py - 0.2, z: cz - 0.9, rx: -0.35 });
      midParts.push({ geo: B(0.4, 1.5, 0.16), color: 0xffd23b, x: cx, y: py - 0.1, z: cz - 1.05, rx: -0.5 });
      sign('Pesky Parrot', '#e23b4e', 5, 1, -9.9, y15 + 2.8, cz, Math.PI / 2);
      sign('Pesky Parrot', '#e23b4e', 5, 1, cx, y15 + 2.8, -37.2, 0);
      palm(-20.2, y15, -36.4, 6.0);
      spots.peskyparrot = { x: cx, y: y15, z: cz, r: 6.0, deck: 15, name: 'Pesky Parrot' };
    }

    // ---- cabanas: four white cabanas with curtains and day beds (port tower top, opening onto the deck)
    {
      spots.cabanas = [];
      for (let i = 0; i < 4; i++) {
        const z0 = 12.5 + i * 5, z1 = z0 + 4.6, c = i % 2 ? 0x29b6e8 : 0x0b2f6b;
        box(midParts, -20.8, -20.5, y15, y15 + 2.6, z0, z1, 0xf4f5f2);
        for (const zz of [z0, z1 - 0.15]) box(midParts, -20.8, -16, y15, y15 + 2.6, zz, zz + 0.15, 0xf4f5f2);
        box(midParts, -21, -15.6, y15 + 2.6, y15 + 2.78, z0 - 0.1, z1 + 0.1, c);
        box(midParts, -15.7, -15.55, y15 + 2.25, y15 + 2.6, z0, z1, c);
        for (const [a, b] of [[z0 + 0.15, z0 + 0.9], [z1 - 0.9, z1 - 0.15]]) box(midParts, -16.2, -15.95, y15 + 0.05, y15 + 2.5, a, b, 0xe9f4fb);
        box(midParts, -20.3, -17.3, y15, y15 + 0.45, z0 + 0.8, z1 - 0.8, 0xf4f5f2);
        box(midParts, -20.3, -17.3, y15 + 0.45, y15 + 0.6, z0 + 0.8, z1 - 0.8, c === 0x0b2f6b ? 0x29b6e8 : 0xffd23b);
        for (const zz of [z0 + 1.4, z1 - 1.4]) box(midParts, -20.2, -19.6, y15 + 0.6, y15 + 0.85, zz - 0.35, zz + 0.35, 0xffffff);
        plan.wall(-20.8, -20.5, z0, z1, y15, y15 + 2.6);
        for (const zz of [z0, z1 - 0.15]) plan.wall(-20.8, -16, zz, zz + 0.15, y15, y15 + 2.6);
        plan.wall(-20.3, -17.3, z0 + 0.8, z1 - 0.8, y15, y15 + 0.6, { cam: false });
        spots.cabanas.push({ x: -16.6, y: y15, z: (z0 + z1) / 2, no: i + 1 });
      }
      sign('Cabanas', '#0b2f6b', 3, 0.6, -15.5, y15 + 3.2, 22.5, Math.PI / 2);
    }

    // ---- the sports court on Thrill Island (starboard, between the FlowRider and Crown's Edge): basketball, fenced
    {
      const X0 = 12.2, X1 = 23.4, Z0 = -130, Z1 = -111, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, yc = y16;
      box(midParts, X0, X1, yc, yc + 0.04, Z0, Z1, 0x2a6fb5);
      box(midParts, cx - 2.4, cx + 2.4, yc + 0.04, yc + 0.05, Z0 + 0.6, Z0 + 5.2, 0xe8742c); box(midParts, cx - 2.4, cx + 2.4, yc + 0.04, yc + 0.05, Z1 - 5.2, Z1 - 0.6, 0xe8742c);
      const ln = (x0, x1, z0, z1) => box(midParts, x0, x1, yc + 0.05, yc + 0.06, z0, z1, 0xffffff);
      ln(X0 + 0.5, X1 - 0.5, Z0 + 0.5, Z0 + 0.6); ln(X0 + 0.5, X1 - 0.5, Z1 - 0.6, Z1 - 0.5); ln(X0 + 0.5, X0 + 0.6, Z0 + 0.5, Z1 - 0.5); ln(X1 - 0.6, X1 - 0.5, Z0 + 0.5, Z1 - 0.5); ln(X0 + 0.5, X1 - 0.5, cz - 0.05, cz + 0.05);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; midParts.push({ geo: B(0.1, 0.01, 0.75), color: 0xffffff, x: cx + Math.cos(a) * 1.8, y: yc + 0.055, z: cz + Math.sin(a) * 1.8, ry: -a }); }
      for (const [pz, dir] of [[Z0 + 0.3, 1], [Z1 - 0.3, -1]]) {               // the hoops
        box(midParts, cx - 0.12, cx + 0.12, yc, yc + 3.55, pz - 0.12, pz + 0.12, 0x333a44);
        box(midParts, cx - 0.06, cx + 0.06, yc + 3.4, yc + 3.5, pz, pz + dir * 0.55, 0x333a44);
        box(midParts, cx - 0.9, cx + 0.9, yc + 2.85, yc + 3.9, pz + dir * 0.55, pz + dir * 0.6, 0xffffff);
        box(midParts, cx - 0.3, cx + 0.3, yc + 3.05, yc + 3.45, pz + dir * 0.61, pz + dir * 0.62, 0xe23b4e);
        midParts.push({ geo: new THREE.TorusGeometry(0.23, 0.025, 6, 16), color: 0xf28c1c, x: cx, y: yc + 3.05, z: pz + dir * 0.85, rx: Math.PI / 2 });
        plan.wall(cx - 0.15, cx + 0.15, pz - 0.15, pz + 0.15, yc, yc + 3.5, { cam: false });
      }
      // the fence: posts, rails and a net, a gate on the inboard side
      const fence = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.2)), ang = Math.atan2(x1 - x0, z1 - z0);
        for (let i = 0; i <= n; i++) midParts.push({ geo: B(0.08, 3.5, 0.08), color: 0x2e4a3a, x: x0 + (x1 - x0) * i / n, y: yc + 1.75, z: z0 + (z1 - z0) * i / n });
        for (const h of [0.05, 1.2, 2.35, 3.5]) midParts.push({ geo: B(0.05, 0.05, len), color: 0x2e4a3a, x: (x0 + x1) / 2, y: yc + h, z: (z0 + z1) / 2, ry: ang });
        for (let k = 0; k < 7; k++) midParts.push({ geo: B(0.015, 0.015, len), color: 0x4c6b58, x: (x0 + x1) / 2, y: yc + 0.4 + k * 0.45, z: (z0 + z1) / 2, ry: ang });
        plan.wall(Math.min(x0, x1) - 0.1, Math.max(x0, x1) + 0.1, Math.min(z0, z1) - 0.1, Math.max(z0, z1) + 0.1, yc, yc + 3.5, { cam: false });
      };
      fence(X0, Z0, X1, Z0); fence(X0, Z1, X1, Z1); fence(X1, Z0, X1, Z1);
      fence(X0, Z0, X0, cz - 2); fence(X0, cz + 2, X0, Z1);
      sign('Sports court', '#2a6fb5', 3.2, 0.6, X0 - 0.06, yc + 3.0, cz, -Math.PI / 2);
      spots.court = { x: cx, y: yc, z: cz, hoopX: cx, hoopY: yc + 3.05, hoopZ: Z0 + 0.3 + 0.85, line: Z0 + 5.2, gate: { x: X0 - 1.2, z: cz }, deck: 16, name: 'Sports court' };
    }

    // ---- the radar mast behind the AquaDome: two white legs, a crossbeam, spinning radars and two radomes
    {
      const zc = 97, top = y15 + 18;
      for (const s of [-1, 1]) {
        box(midParts, s * 6 - 0.45, s * 6 + 0.45, y15, top, zc - 0.45, zc + 0.45, WHITE);
        plan.wall(s * 6 - 0.45, s * 6 + 0.45, zc - 0.45, zc + 0.45, y15, top);
        midParts.push({ geo: CYL(0.5, 0.6, 0.9, 12), color: WHITE, x: s * 6, y: top + 0.45, z: zc });
        midParts.push({ geo: new THREE.SphereGeometry(1.25, 14, 10), color: 0xf6f7f4, x: s * 6, y: top + 1.9, z: zc });
      }
      box(midParts, -6.5, 6.5, top - 1.1, top, zc - 0.6, zc + 0.6, WHITE);
      midParts.push({ geo: CYL(0.22, 0.3, 6.5, 8), color: WHITE, x: 0, y: top + 3.25, z: zc });
      midParts.push({ geo: B(2.4, 0.12, 0.12), color: WHITE, x: 0, y: top + 4.8, z: zc });
      for (const x of [-1.1, 1.1, 0]) midParts.push({ geo: new THREE.SphereGeometry(0.14, 8, 6), color: 0xffd23b, x, y: x === 0 ? top + 6.55 : top + 4.95, z: zc });
      const radars = [];
      for (const x of [-2.8, 2.8]) {
        midParts.push({ geo: CYL(0.3, 0.35, 0.6, 10), color: WHITE, x, y: top + 0.3, z: zc });
        const r = new THREE.Mesh(mergeParts([{ geo: B(4.6, 0.28, 0.4), color: 0xf4f5f2 }, { geo: B(4.6, 0.06, 0.42), color: 0x333a44, y: -0.1 }]), PART_MAT);
        r.position.set(x, top + 0.75, zc); r.name = 'icon-radar'; mid.add(r); radars.push(r);
      }
      anim.push((dt) => { radars[0].rotation.y += dt * 2.2; radars[1].rotation.y -= dt * 1.7; });
      spots.mast = { x: 0, y: top, z: zc };
    }

    // ---- the Hideaway: a sun deck on the stern towers' tops and a pool that hangs out over Surfside between them,
    // its far edge glass (the infinity edge), reached through doors at the back of the Windjammer
    {
      const H = { z0: -157.5, z1: -146, step: -154 };
      plan.floor(-23.5, 23.5, H.step, H.z1, y15, { tag: 'hideaway' });
      plan.floor(-21.5, 21.5, H.z0, H.step, y15, { tag: 'hideaway' });
      // the slab between the towers, under the pool (its white underside seen from Surfside)
      box(midParts, -11, 11, y15 - 1.5, y15 - 0.02, H.z0, H.z1, WHITE);
      box(midParts, -11, 11, y15 - 0.04, y15, H.z0, H.z1, TEAK);
      box(midParts, -11, 11, y15 - 1.6, y15 - 1.5, H.z0 + 0.3, H.z1, 0x0b2f6b);
      // edges: rails and walls
      for (const s of [-1, 1]) {
        plan.wall(s > 0 ? 23.5 : -23.9, s > 0 ? 23.9 : -23.5, H.step, H.z1, y15, y15 + 1.15, { cam: false });
        plan.wall(s > 0 ? 21.5 : -23.9, s > 0 ? 23.9 : -21.5, H.step - 0.4, H.step, y15, y15 + 1.15, { cam: false });
        plan.wall(s > 0 ? 21.5 : -21.9, s > 0 ? 21.9 : -21.5, H.z0 - 0.4, H.step, y15, y15 + 1.15, { cam: false });
        rail(s * 23.5, H.z1, s * 23.5, H.step, y15); rail(s * 23.5, H.step, s * 21.5, H.step, y15); rail(s * 21.5, H.step, s * 21.5, H.z0, y15);
      }
      plan.wall(-21.9, 21.9, H.z0 - 0.4, H.z0, y15, y15 + 1.15, { cam: false });
      rail(-21.5, H.z0, -8, H.z0, y15); rail(8, H.z0, 21.5, H.z0, y15);
      // the Windjammer's back wall, with two doors out to the Hideaway
      plan.wall(-24, -16.5, -146.3, -146, y15, y16 - 0.1); plan.wall(-13.5, 13.5, -146.3, -146, y15, y16 - 0.1); plan.wall(16.5, 24, -146.3, -146, y15, y16 - 0.1);
      sign('The Hideaway · pool for everyone', '#0b8fb3', 7, 0.9, 0, y15 + 2.0, -146.1, Math.PI);
      // the infinity pool: hangs between the towers; the water runs right up to the glass at its far end
      const px0 = -7.5, px1 = 7.5, pz0 = H.z0 + 0.3, pz1 = -149.5;
      box(midParts, px0 - 0.6, px1 + 0.6, y15, y15 + 0.12, pz0, pz1 + 0.6, 0x1d7fa0);
      for (const [a0, a1, b0, b1] of [[px0 - 0.6, px1 + 0.6, pz1, pz1 + 0.6], [px0 - 0.6, px0, pz0, pz1], [px1, px1 + 0.6, pz0, pz1]]) box(midParts, a0, a1, y15, y15 + 0.35, b0, b1, 0xe9e5dc);
      const w = new THREE.Mesh(B(px1 - px0, 0.06, pz1 - pz0), M.pool); w.position.set(0, y15 + 0.3, (pz0 + pz1) / 2); w.name = 'hideaway-infinity-pool'; mid.add(w);
      const sheet = new THREE.Mesh(B(px1 - px0, 1.5, 0.05), M.pool); sheet.position.set(0, y15 - 0.45, H.z0 - 0.05); sheet.name = 'hideaway-infinity-edge'; mid.add(sheet);
      anim.push((dt, t) => { sheet.material.opacity = 0.75 + 0.1 * Math.sin(t * 6); });
      box(midParts, px0 - 0.6, px1 + 0.6, y15 + 0.3, y15 + 1.25, H.z0 - 0.02, H.z0 + 0.04, 0xbfe3f2);
      plan.wall(px0, px1, pz0, pz1, y15 - 2, y15 + 0.3, { tag: 'pool', cam: false });
      // hot tubs, loungers, palms, umbrellas on the tower tops
      for (const s of [-1, 1]) {
        const hx = s * 16.5, hz = -151;
        const hot = new THREE.Mesh(CYL(1.9, 1.9, 0.3, 24), M.pool); hot.position.set(hx, y15 + 0.6, hz); mid.add(hot);
        midParts.push({ geo: CYL(2.3, 2.3, 0.5, 24), color: 0xe9e5dc, x: hx, y: y15 + 0.25, z: hz });
        plan.wall(hx - 2.3, hx + 2.3, hz - 2.3, hz + 2.3, y15 - 1, y15 + 0.5, { cam: false });
        for (const x of [10.5, 12.5, 20.5]) {
          const lx = s * x, lz = x > 20 ? -150.5 : -155.2;
          box(midParts, lx - 0.35, lx + 0.35, y15 + 0.3, y15 + 0.44, lz - 0.95, lz + 0.95, 0xffffff);
          midParts.push({ geo: B(0.7, 0.1, 0.7), color: 0xffffff, x: lx, y: y15 + 0.65, z: lz + 0.75, rx: 0.6 });
          box(midParts, lx - 0.33, lx + 0.33, y15, y15 + 0.3, lz - 0.85, lz + 0.85, 0x9aa3ab);
          plan.wall(lx - 0.35, lx + 0.35, lz - 0.95, lz + 0.95, y15, y15 + 0.7, { cam: false });
        }
        planterPalm(s * 22.4, -147.2);
        umbrella(s * 11.5, -153, s > 0 ? 0x0b8fb3 : 0xffd23b);
      }
      sign('ARCADE', '#7b2bd6', 3.2, 0.5, 10.75, y7 + 2.88, -146.3, Math.PI);
      spots.hideaway = { x: 0, y: y15, z: -148, yaw: Math.PI, deck: 15, name: 'The Hideaway', pool: { x0: px0, x1: px1, z: (pz0 + pz1) / 2 } };
    }
  }

  // ---------------------------------------------------------------------------------------- Surfside (deck 7 aft)
  {
    const S = LAYOUT.surfside, ys = S.y;
    // the deck follows the rounded stern: plan strips 3 m long, each as wide as the hull at its aft end
    const surfHW = (z) => Math.min(S.x1, hullHW(z, 13) - 0.4);
    for (let z = S.z1; z > S.z0 + 0.01; z -= 3) {
      const za = Math.max(S.z0, z - 3), w = surfHW(za);
      plan.floor(-w, w, za, z, ys, { tag: 'surfside' });
      for (const sd of [-1, 1]) plan.wall(sd > 0 ? w : -w - 0.4, sd > 0 ? w + 0.4 : -w, za, z, ys, ys + 1.15, { cam: false });
    }
    plan.wall(-surfHW(S.z0) - 0.4, surfHW(S.z0) + 0.4, S.z0 - 0.4, S.z0, ys, ys + 1.15, { cam: false });
    {
      const edge = [];
      for (let z = S.z1; z >= S.z0 - 0.01; z -= 2) edge.push([hullHW(z, 13) - 0.2, z]);
      for (let i = 0; i < edge.length - 1; i++) for (const sd of [-1, 1]) rail(sd * edge[i][0], edge[i][1], sd * edge[i + 1][0], edge[i + 1][1], ys);
      const e = edge[edge.length - 1]; rail(-e[0], e[1], e[0], e[1], ys);
    }
    // the arch's feet
    for (const x of [-15.5, 15.5]) plan.wall(x - 1.8, x + 1.8, LAYOUT.archZ - 1.8, LAYOUT.archZ + 1.8, ys, ys + 6);
    // Water's Edge pool, the Splashaway Bay splash pad with its tipping bucket, the carousel
    box(midParts, -16, -4, ys, ys + 0.35, -176, -164, 0xe9e5dc);
    const wp = new THREE.Mesh(B(11, 0.1, 11), M.pool); wp.position.set(-10, ys + 0.3, -170); wp.name = 'waters-edge-pool'; mid.add(wp);
    plan.wall(-16, -4, -176, -164, ys - 1, ys + 0.35, { cam: false });
    box(midParts, 4, 18, ys, ys + 0.06, -176, -162, 0x29b6e8);
    for (const [x, z, c] of [[7, -173, 0xf28c1c], [11, -166, 0xe23b4e], [15, -172, 0xffd23b]]) {     // (low: the starboard tower is overhead)
      midParts.push({ geo: CYL(0.15, 0.15, 1.9, 8), color: c, x, y: ys + 0.95, z });
      midParts.push({ geo: CYL(0.6, 0.45, 0.7, 12), color: c, x, y: ys + 2.2, z });
    }
    // the big tipping bucket stands in the open middle, under the sky
    midParts.push({ geo: CYL(0.3, 0.3, 5.5, 10), color: 0x2fc3df, x: 5, y: ys + 2.75, z: -168 });     // (the bucket itself tips: see below)
    plan.wall(4.6, 5.4, -168.4, -167.6, ys, ys + 6.5);
    // the carousel: a turning deck under a striped canopy, twelve horses that rise and fall on brass poles
    {
      const K = CAROUSEL, cp = [];
      cp.push({ geo: CYL(K.r + 1.2, K.r + 1.3, 0.35, 32), color: 0x2a6f8f, x: K.x, y: ys + 0.17, z: K.z });
      cp.push({ geo: CYL(0.5, 0.5, 4.6, 16), color: 0xe8b832, x: K.x, y: ys + 2.65, z: K.z });
      const base = mergeParts(cp); const bm = new THREE.Mesh(base, PART_MAT); bm.name = 'carousel-base'; mid.add(bm);
      const top = new THREE.Group(); top.position.set(K.x, 0, K.z); top.name = 'carousel'; mid.add(top);
      const tp = [];
      for (let i = 0; i < 16; i++) {                                                    // the canopy: 16 stripes
        const g = new THREE.ConeGeometry(K.r + 1.5, 1.8, 2, 1, true, (i / 16) * Math.PI * 2, Math.PI * 2 / 16);
        tp.push({ geo: g, color: i % 2 ? 0xffffff : 0xe23b4e, y: ys + 5.6 });
      }
      tp.push({ geo: CYL(K.r + 1.5, K.r + 1.5, 0.6, 32, 1, true), color: 0x0b2f6b, y: ys + 4.5 });
      tp.push({ geo: new THREE.SphereGeometry(0.4, 12, 8), color: 0xe8b832, y: ys + 6.7 });
      tp.push({ geo: CYL(K.r + 1.2, K.r + 1.2, 0.12, 32), color: 0xd9c9a3, y: ys + 0.4 });
      for (let i = 0; i < K.n; i++) { const a = (i / K.n) * Math.PI * 2; tp.push({ geo: CYL(0.05, 0.05, 4.1, 8), color: 0xe8b832, x: Math.sin(a) * K.r, y: ys + 2.45, z: Math.cos(a) * K.r }); }
      const tm = new THREE.Mesh(mergeParts(tp), M.slide); top.add(tm);
      const horseGeo = animalGeometry('horse', 3).clone(); horseGeo.scale(0.62, 0.62, 0.62);
      const horses = new THREE.InstancedMesh(horseGeo, ANIMAL_MAT, K.n); horses.name = 'carousel-horses'; top.add(horses);
      const hm = new THREE.Matrix4(), hq = new THREE.Quaternion(), hs = new THREE.Vector3(1, 1, 1), hp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      const hc = new THREE.Color(), HCOL = [0xffffff, 0xf3d9a4, 0xb9d7f0, 0xf6c1d0];
      for (let i = 0; i < K.n; i++) horses.setColorAt(i, hc.set(HCOL[i % 4]));
      K.y = ys;
      K.angle = 0;
      K.horseAt = (i, ang = K.angle, t = K.time || 0) => {           // a horse's seat in the ship's frame (and its heading)
        const a = (i / K.n) * Math.PI * 2 + ang, bob = 0.25 * Math.sin(t * 2.2 + i * 1.7);
        return { x: K.x + Math.sin(a) * K.r, y: ys + 1.15 + bob, z: K.z + Math.cos(a) * K.r, yaw: a + Math.PI / 2, bob };
      };
      anim.push((dt, t) => {
        K.time = t; K.angle = (K.angle + dt * K.spin) % (Math.PI * 2); top.rotation.y = 0;
        for (let i = 0; i < K.n; i++) {
          const h = K.horseAt(i);
          hp.set(h.x - K.x, h.y - 0.45, h.z - K.z); hq.setFromAxisAngle(up, h.yaw); hm.compose(hp, hq, hs); horses.setMatrixAt(i, hm);
        }
        horses.instanceMatrix.needsUpdate = true;
        tm.rotation.y = K.angle;
      });
      plan.wall(K.x - 0.6, K.x + 0.6, K.z - 0.6, K.z + 0.6, ys, ys + 5);                 // the centre pole
      spots.carousel = { x: K.x, y: ys, z: K.z + K.r + 2.2, deck: 7, name: 'Surfside Carousel' };
    }
    // Splashaway Bay: jets that leap and fall, and the big bucket that tips every 20 seconds
    {
      const jetMat = new THREE.MeshBasicMaterial({ color: 0xcdeffa, transparent: true, opacity: 0.6, depthWrite: false });
      const jets = [];
      for (const [x, z] of [[6, -175], [9, -174], [13, -175], [16, -170], [8, -164], [14, -163], [12, -169]]) {
        const j = new THREE.Mesh(CYL(0.09, 0.16, 1, 8), jetMat); j.position.set(x, ys, z); mid.add(j); jets.push(j);
      }
      const bucket = new THREE.Group(); bucket.position.set(5, ys + 6, -168); mid.add(bucket);
      bucket.add(new THREE.Mesh(mergeParts([{ geo: CYL(1.6, 1.2, 1.4, 16), color: 0xffd23b }]), PART_MAT));
      const sheet = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 5.6, 16, 1, true), jetMat); sheet.position.set(5, ys + 2.9, -168); sheet.visible = false; mid.add(sheet);
      const SPLASH = { tipAt: 0, fire: null };
      SPLASH.fire = () => { SPLASH.tipAt = SPLASH.t || 0; };
      anim.push((dt, t) => {
        SPLASH.t = t;
        jets.forEach((j, i) => { const h = 0.2 + 2.2 * Math.max(0, Math.sin(t * 2.1 + i * 1.3)); j.scale.y = h; j.position.y = ys + h / 2; });
        const since = (t - SPLASH.tipAt) % 20, k = since < 2.5 ? Math.sin((since / 2.5) * Math.PI) : 0;
        bucket.rotation.z = k * 1.6; sheet.visible = since > 0.6 && since < 2.2;
      });
      spots.splash = { x: 11, y: ys, z: -168, deck: 7, name: 'Splashaway Bay', splash: SPLASH };
    }
    spots.surfside = { x: 0, y: ys, z: -150, yaw: Math.PI, deck: 7, name: 'Surfside' };
  }

  // railings as instanced posts + one merged glass panel run
  {
    const posts = [];
    const glassParts = [];
    for (const [x0, z0, x1, z1, y] of railRuns) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2));
      for (let i = 0; i <= n; i++) posts.push([x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n]);
      const ang = Math.atan2(x1 - x0, z1 - z0);
      glassParts.push({ geo: B(0.04, 1.0, len), color: 0xffffff, x: (x0 + x1) / 2, y: y + 0.55, z: (z0 + z1) / 2, ry: ang });
      midParts.push({ geo: B(0.12, 0.08, len), color: 0xdfe3e6, x: (x0 + x1) / 2, y: y + 1.08, z: (z0 + z1) / 2, ry: ang });
    }
    const im = new THREE.InstancedMesh(mergeParts([{ geo: B(0.07, 1.1, 0.07), color: 0xd8dce0 }]), PART_MAT, posts.length);
    const mtx = new THREE.Matrix4();
    posts.forEach(([x, y, z], i) => { mtx.makeTranslation(x, y + 0.55, z); im.setMatrixAt(i, mtx); });
    im.name = 'icon-rail-posts'; mid.add(im);
    const gm = new THREE.Mesh(mergeParts(glassParts), MAT.glass); gm.name = 'icon-rail-glass'; mid.add(gm);
  }
  const midMesh = meshOf(midParts, PART_MAT); midMesh.name = 'icon-mid-structure';
  mid.add(midMesh);

  // ---------------------------------------------------------------------------------------- the walkable inside
  // (the floors and walls go into the plan now; their meshes are only made by buildNear())
  const P = LAYOUT;
  // deck 4: one long hall from the dining room aft to the theatre forward, with the gangway lobby amidships
  const y4 = DY(4), y5 = DY(5);
  plan.floor(-23.6, 23.6, -172, 140, y4, { ceil: y5 - 0.3, tag: 'deck4' });
  plan.floor(P.ice.x0, P.ice.x1, P.ice.z0, P.ice.z1, y4, { ceil: P.ice.ceil, tag: 'ice' });
  plan.floor(P.theater.x0, P.theater.x1, P.theater.z0, P.theater.z1, y4, { ceil: P.theater.ceil, tag: 'theater' });
  // the outer walls of deck 4, and the ice arena and theatre walls
  for (const s of [-1, 1]) plan.wall(s > 0 ? 23.4 : -24, s > 0 ? 24 : -23.4, -172, 140, y4, y5);
  // deck 5: the gangway doors (you board here, as on the real ship) and a short embarkation hall each side, straight
  // onto the Royal Promenade by Guest Services
  const doorWalls = [];
  {
    const dz = P.gangDoorZ, hz0 = dz - 1.6, hz1 = dz + 1.6;
    for (const s of [-1, 1]) {
      const xo0 = s > 0 ? 23.4 : -24, xo1 = s > 0 ? 24 : -23.4;
      plan.wall(xo0, xo1, dz - 7, dz - 1.4, y5, y5 + 2.7); plan.wall(xo0, xo1, dz + 1.4, dz + 7, y5, y5 + 2.7);
      const dw = plan.wall(xo0, xo1, dz - 1.4, dz + 1.4, y5, y5 + 2.7, { tag: 'door' }); dw.side = s > 0 ? 'starboard' : 'port'; doorWalls.push(dw);
      // the door sill reaches the hull side, so the gangway meets it
      plan.floor(s > 0 ? 23.4 : -24.8, s > 0 ? 24.8 : -23.4, dz - 1.3, dz + 1.3, y5, { ceil: y5 + 2.4, tag: 'sill' });
      // the hall from the door in to the promenade (it passes the midship lift lobby)
      plan.floor(s > 0 ? 10.1 : -23.6, s > 0 ? 23.6 : -10.1, hz0, hz1, y5, { ceil: y5 + 2.7, tag: 'embark' });
      plan.wall(s > 0 ? 10.4 : -23.6, s > 0 ? 23.6 : -10.4, hz1, hz1 + 0.3, y5, y5 + 2.7);
      plan.wall(s > 0 ? 16 : -23.6, s > 0 ? 23.6 : -16, hz0 - 0.3, hz0, y5, y5 + 2.7);
    }
  }
  plan.wall(-23.6, 23.6, -172.4, -172, y4, y5); plan.wall(-23.6, 23.6, 140, 140.4, y4, y7);
  plan.room(P.ice.x0, P.ice.x1, P.ice.z0, P.ice.z1, y4, P.ice.ceil, [{ side: 'n', at: 0, w: 6 }], { noFloor: true });
  plan.room(P.theater.x0, P.theater.x1, P.theater.z0, P.theater.z1, y4, P.theater.ceil, [{ side: 's', at: -8, w: 4 }, { side: 's', at: 8, w: 4 }], { noFloor: true });
  plan.room(P.dining.x0, P.dining.x1, P.dining.z0, P.dining.z1, y4, P.dining.ceil, [{ side: 'n', at: 0, w: 5 }], { noFloor: true });
  // the ice rink's boards (you watch from round it); the theatre's stage is solid
  plan.wall(-12, 12, -118, -86, y4, y4 + 1.1, { cam: false, tag: 'rink' });
  plan.wall(-18, 18, 130, 138, y4, y4 + 1.2, { tag: 'stage' });
  plan.floor(-17, 17, 100, 128, y4, { y1: y4 + 3.2, along: 'z', ceil: P.theater.ceil, tag: 'theater' });   // the raked stalls, as a ramp up toward the back
  // deck 5: the Royal Promenade, two decks high, with shops and cafés both sides (rooms with a door onto it)
  const PR = P.promenade;
  plan.floor(PR.x0, PR.x1, PR.z0, PR.z1, y5, { ceil: PR.ceil, tag: 'promenade' });
  const shops = [];
  const SHOP_NAMES = [
    ['Royal Caribbean Store', 0x0b2f6b], ['Sorrento\'s Pizza', 0xc0392b], ['Pearl Café', 0x2c6e63], ['Sugar Beach', 0xff6fa8],
    ['Icon Photo Gallery', 0x333a44], ['Guest Services', 0x1c6fb3], ['Watch & Jewel Shop', 0x8a6d1f], ['Toys & Treats', 0xf28c1c],
    ['Sweets Parlour', 0xa0428a], ['Promenade Juice Bar', 0x5fae3b],
  ];
  {
    let i = 0;
    for (const s of [-1, 1]) for (let z = -64; z + 11 <= 0; z += 13) {
      if (i >= SHOP_NAMES.length) break;
      const [name, color] = SHOP_NAMES[i++];
      const x0 = s > 0 ? 10.4 : -22, x1 = s > 0 ? 22 : -10.4;
      plan.room(x0, x1, z, z + 11, y5, y5 + HT, [{ side: s > 0 ? 'w' : 'e', at: z + 5.5, w: 3.2 }]);
      shops.push({ name, color, x0, x1, z0: z, z1: z + 11, side: s, door: { x: s > 0 ? 10.4 : -10.4, z: z + 5.5 } });
    }
    // the promenade's own side walls between and beyond the shops
    for (const s of [-1, 1]) {
      const xw0 = s > 0 ? 10.1 : -10.4, xw1 = s > 0 ? 10.4 : -10.1;
      plan.wall(xw0, xw1, PR.z0, -64, y5, PR.ceil);
      plan.wall(xw0, xw1, -1, 4.5, y5, PR.ceil);
      plan.wall(xw0, xw1, 7.5, P.gangDoorZ - 1.6, y5, PR.ceil);
      plan.wall(xw0, xw1, P.gangDoorZ + 1.6, PR.z1, y5, PR.ceil);       // (the gap: the embarkation hall)
    }
    plan.wall(-10, -2.2, PR.z1, PR.z1 + 0.4, y5, PR.ceil); plan.wall(2.2, 10, PR.z1, PR.z1 + 0.4, y5, PR.ceil);   // (the gap: the forward lifts)
  }
  // deck 8: Central Park, open to the sky, with the restaurants in the towers on each side
  const PK = P.park;
  plan.floor(PK.x0, PK.x1, PK.z0, PK.z1, PK.y, { tag: 'park' });
  for (const s of [-1, 1]) plan.wall(s > 0 ? 9 : -9.4, s > 0 ? 9.4 : -9, PK.z0, PK.z1, PK.y, PK.y + 3.2);
  plan.wall(-9, 9, PK.z0 - 0.4, PK.z0, PK.y, PK.y + 3.2); plan.wall(-9, 9, PK.z1, PK.z1 + 0.4, PK.y, PK.y + 3.2);
  const restaurants = [];
  for (const [name, s, z0, z1, color] of [['Chops Grille', 1, -70, -48, 0x5a2e1f], ['Izumi', -1, -70, -48, 0x2b2b2b], ['Giovanni\'s Italian Kitchen', 1, -20, 2, 0x7a3b1d], ['Park Café', -1, -20, 2, 0x2c6e63]]) {
    const x0 = s > 0 ? 9.4 : -24, x1 = s > 0 ? 24 : -9.4;
    plan.room(x0, x1, z0, z1, PK.y, PK.y + HT, [], { noFloor: false, tag: 'rest' });
    restaurants.push({ name, color, s, x0, x1, z0, z1, door: { x: s > 0 ? 9.2 : -9.2, z: (z0 + z1) / 2 } });
    // the doorway through the park's side wall into it
    const mid0 = (z0 + z1) / 2;
    for (const w of plan.walls) if (w.y0 === PK.y && ((s > 0 && w.x0 === 9) || (s < 0 && w.x1 === -9)) && w.z0 <= mid0 && w.z1 >= mid0) {
      const a = { ...w, z1: mid0 - 1.6 }, b = { ...w, z0: mid0 + 1.6 };
      w.z1 = a.z1; plan.wall(b.x0, b.x1, b.z0, b.z1, b.y0, b.y1);
    }
    plan.cut(s > 0 ? 9 : -9.8, s > 0 ? 9.8 : -9, mid0 - 1.6, mid0 + 1.6, PK.y + 1);                 // (the room's own wall, too)
    for (const w of plan.walls) if (w.y0 === PK.y && w.tag === null && ((s > 0 && Math.abs(w.x0 - x0) < 0.01) || (s < 0 && Math.abs(w.x1 - x1) < 0.01)) && w.z0 <= mid0 && w.z1 >= mid0 && w.x1 - w.x0 < 0.5) {
      const zEnd = w.z1; w.z1 = mid0 - 1.6; plan.wall(w.x0, w.x1, mid0 + 1.6, zEnd, w.y0, w.y1);
    }
  }
  // the cabin corridors: decks 9, 10 and 12 in the towers; your cabin is on deck 9, port side
  const cabins = [];
  const corridor = (deck, s) => {
    const y = DY(deck), xc0 = s > 0 ? 15.8 : -17.6, xc1 = s > 0 ? 17.6 : -15.8;
    plan.floor(xc0, xc1, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, y, { ceil: y + 2.6, tag: 'corridor' });
    plan.wall(s > 0 ? 15.5 : -17.9, s > 0 ? 15.8 : -17.6, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, y, y + 2.7);
    plan.wall(s > 0 ? 17.6 : -15.8, s > 0 ? 17.9 : -15.5, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, y, y + 2.7);
    plan.wall(xc0, xc1, PARK_TOWER.z0 + 1.6, PARK_TOWER.z0 + 2, y, y + 2.7);
    plan.wall(xc0, xc1, PARK_TOWER.z1 - 2, PARK_TOWER.z1 - 1.6, y, y + 2.7);
    for (let z = PARK_TOWER.z0 + 4; z < PARK_TOWER.z1 - 4; z += 4) for (const side of ['out', 'in']) {
      const n = `${deck}${s > 0 ? (side === 'out' ? 1 : 2) : (side === 'out' ? 5 : 6)}${String(Math.round((z - PARK_TOWER.z0) / 4)).padStart(2, '0')}`;
      cabins.push({ no: n, deck, s, side, z, y });
    }
  };
  corridor(9, -1); corridor(9, 1); corridor(10, -1); corridor(12, 1);
  // your cabin: an outside balcony cabin off the deck 9 port corridor
  const myCabin = { deck: 9, s: -1, z0: -10, z1: -6, no: null };
  {
    const y = DY(9);
    const c = cabins.find((q) => q.deck === 9 && q.s < 0 && q.side === 'out' && Math.abs(q.z - (-8)) < 2.1);
    myCabin.no = c ? c.no : '9516';
    myCabin.z0 = c ? c.z - 2 : -10; myCabin.z1 = myCabin.z0 + 4;
    // its room (x -24.25..-17.9), bathroom at the corridor end, balcony out to -26
    plan.floor(-24.25, -17.9, myCabin.z0, myCabin.z1, y, { ceil: y + 2.6, tag: 'mycabin' });
    plan.floor(-26, -24.25, myCabin.z0, myCabin.z1, y, { tag: 'mybalcony' });
    const doorZ = (myCabin.z0 + myCabin.z1) / 2;
    // cut a door into the corridor's outer wall
    for (const w of plan.walls) if (w.y0 === y && Math.abs(w.x0 + 17.9) < 0.01 && w.z0 <= doorZ && w.z1 >= doorZ) {
      const zEnd = w.z1; w.z1 = doorZ - 0.85; plan.wall(w.x0, w.x1, doorZ + 0.85, zEnd, w.y0, w.y1);
    }
    plan.wall(-26, -17.9, myCabin.z0 - 0.15, myCabin.z0, y, y + 2.7); plan.wall(-26, -17.9, myCabin.z1, myCabin.z1 + 0.15, y, y + 2.7);
    plan.wall(-26.3, -26, myCabin.z0, myCabin.z1, y, y + 1.1, { cam: false });
    plan.wall(-24.3, -24.2, myCabin.z0, myCabin.z0 + 1.2, y, y + 2.6);                       // the balcony door frame
    plan.wall(-21.5, -18.2, myCabin.z0, myCabin.z0 + 0.1, y, y + 2.6);
    plan.wall(-23.9, -22.2, myCabin.z0 + 0.2, myCabin.z0 + 2.3, y, y + 0.6, { tag: 'bed' });   // the bed
    spots.mycabin = { x: -21, y, z: doorZ, yaw: -Math.PI / 2, deck: 9, name: 'Your cabin' };
    spots.corridor9 = { x: -16.7, y, z: 4, yaw: Math.PI, deck: 9, name: 'Deck 9 cabins' };
  }
  // every other cabin: a door off the corridor, a room 4 m wide, outside cabins with a sea balcony, inside cabins with a
  // balcony over Central Park (as on the real ship). Inside cabins by the lift lobbies are left out (the lobby is there)
  const openCabins = [];
  for (const c of cabins) {
    if (c.deck === myCabin.deck && c.s === myCabin.s && c.side === 'out' && Math.abs(c.z - (myCabin.z0 + 2)) < 0.01) continue;
    if (c.side === 'in' && Math.abs(c.z - 6) <= 4) continue;
    const y = c.y, out = c.side === 'out';
    const xd = c.s * (out ? 17.9 : 15.5), xw = c.s * (out ? 24.25 : 9.9), xe = c.s * (out ? 26 : 9.4), dir = Math.sign(xw - xd);
    const [rx0, rx1] = [Math.min(xd, xw), Math.max(xd, xw)], [bx0, bx1] = [Math.min(xw, xe), Math.max(xw, xe)];
    plan.floor(rx0, rx1, c.z - 2, c.z + 2, y, { ceil: y + 2.6, tag: 'cabin' });
    plan.floor(bx0, bx1, c.z - 2, c.z + 2, y, { tag: 'balcony' });
    plan.cut(Math.min(xd, xd - dir * 0.3) - 0.01, Math.max(xd, xd - dir * 0.3) + 0.01, c.z - 0.85, c.z + 0.85, y + 1);
    const [px0, px1] = [Math.min(xd, xe), Math.max(xd, xe)];
    plan.wall(px0, px1, c.z - 2.075, c.z - 1.925, y, y + 2.7);                                       // partitions
    plan.wall(px0, px1, c.z + 1.925, c.z + 2.075, y, y + 2.7);
    plan.wall(Math.min(xe, xe + dir * 0.3), Math.max(xe, xe + dir * 0.3), c.z - 2, c.z + 2, y, y + 1.1, { cam: false });   // balcony rail
    plan.wall(Math.min(xw, xw - dir * 0.1), Math.max(xw, xw - dir * 0.1), c.z - 2, c.z - 0.8, y, y + 2.6);                 // the balcony door's fixed pane
    const bu = 3.6;                                                                                     // the bed, 3.6 m in
    plan.wall(Math.min(xd + dir * (bu - 1), xd + dir * (bu + 1)), Math.max(xd + dir * (bu - 1), xd + dir * (bu + 1)), c.z + 0.3, c.z + 1.9, y, y + 0.6, { tag: 'bed', cam: false });
    plan.wall(Math.min(xd + dir * 0.2, xd + dir * 1.6), Math.max(xd + dir * 0.2, xd + dir * 1.6), c.z - 1.9, c.z - 1.0, y, y + 2.4);   // the bathroom
    openCabins.push({ ...c, xd, xw, xe, dir });
  }
  // the bridge (deck 14), for the tour
  {
    const y = DY(14), Bd = P.bridge;
    // (right under the dome's front: the room runs across the ship and out into both wings)
    plan.floor(-31.5, 31.5, Bd.z0 + 0.6, Bd.z1 - 0.6, y, { ceil: y + 2.9, tag: 'bridge' });
    plan.room(-31.8, 31.8, Bd.z0 + 0.3, Bd.z1 - 0.3, y, y + 2.9, [{ side: 's', at: 0, w: 2.4 }], { noFloor: true });
    plan.wall(-12, 12, Bd.z1 - 2.2, Bd.z1 - 1.4, y, y + 1.1, { tag: 'console', cam: false });
    void Bd;
    spots.bridge = { x: 0, y, z: Bd.z0 + 3, yaw: 0, deck: 14, name: 'The Bridge' };
  }
  // elevator lobbies: floor patches at each stop (and their walls), which the elevator menu moves you between
  const banks = [
    { id: 'fwd', name: 'Forward elevators', x: 0, z: 88, stops: [4, 5, 14, 15] },
    { id: 'mid', name: 'Midship elevators (port)', x: -13.5, z: 6, stops: [4, 5, 8, 9, 10, 15] },
    { id: 'mid2', name: 'Midship elevators (starboard)', x: 13.5, z: 6, stops: [4, 5, 8, 9, 12, 15] },
    { id: 'aft', name: 'Aft elevators', x: 0, z: -138, stops: [4, 7, 15, 16] },
  ];
  for (const b of banks) for (const d of b.stops) {
    const y = DY(d);
    plan.floor(b.x - 2.5, b.x + 2.5, b.z - 2.5, b.z + 2.5, y, { ceil: y + 2.7, tag: 'lift' });
  }
  // links from each lobby to where it opens: (short corridor floors)
  // fwd: deck 4/5 at z 85–90 onto the hall / the promenade's forward end; 14 to the bridge; 15 to the dome entrance
  plan.floor(-2, 2, 82, 86, y5, { ceil: y5 + 2.7 });
  plan.floor(-2, 2, 90.5, 100, y15, { ceil: y15 + 2.7 });
  plan.floor(-2, 2, 90.5, P.bridge.z0 + 0.6, DY(14), { ceil: DY(14) + 2.6 });
  // mid: deck 8 onto the park, 9/10/12 onto the corridors (they open at z 6), 15 onto the tower tops, 5 onto the promenade
  for (const s of [-1, 1]) {
    const bx = s * 13.5;
    plan.floor(s > 0 ? 9 : -11, s > 0 ? 11 : -9, 4.5, 7.5, DY(8), { ceil: DY(8) + 2.7 });
    plan.floor(s > 0 ? 10.4 : -11, s > 0 ? 11 : -10.4, 4.5, 7.5, y5, { ceil: y5 + 2.7 });
    for (const d of (s > 0 ? [9, 12] : [9, 10])) { plan.floor(s > 0 ? 15.8 : -16, s > 0 ? 16 : -15.8, 4.5, 7.5, DY(d), { ceil: DY(d) + 2.7 }); plan.cut(s > 0 ? 15.4 : -16, s > 0 ? 16 : -15.4, 4.5, 7.5, DY(d) + 1); }
    plan.cut(s > 0 ? 8.9 : -9.5, s > 0 ? 9.5 : -8.9, 4.5, 7.5, DY(8) + 1);              // the park's side wall
    // the lobby's own walls: fore and aft of it on the decks with rooms round it
    void bx;
  }
  // aft: 7 onto Surfside, 16 onto Thrill Island, 15 a deck below it (the stern end of the tower-top walk)
  plan.floor(-2, 2, -146, -140.5, y7, { ceil: y7 + 2.7 });
  // the arcade on deck 7, through a door from Surfside (starboard of the aft lifts); and the rest of Surfside's forward
  // edge is a wall (deck 7 forward of it has no floor but the lift link and the arcade)
  const ARC = { x0: 3.5, x1: 20.5, z0: -146, z1: -128, y: y7, door: 10.75 };
  plan.room(ARC.x0, ARC.x1, ARC.z0, ARC.z1, y7, y7 + 2.7, [{ side: 's', at: ARC.door, w: 3.4 }], { tag: 'arcade' });
  plan.wall(-24, -2, -146.3, -146, y7, y7 + 2.7); plan.wall(2, ARC.x0, -146.3, -146, y7, y7 + 2.7); plan.wall(ARC.x1, 24, -146.3, -146, y7, y7 + 2.7);
  plan.wall(-2.3, -2, -146, -140.5, y7, y7 + 2.7); plan.wall(2, 2.3, -146, -140.5, y7, y7 + 2.7);
  {
    const games = [];
    for (let i = 0; i < 3; i++) games.push({ kind: 'skee', x: 17 + i * 1.2, z: -142.6, name: 'Skee-Ball' });
    for (const x of [5, 6.7]) games.push({ kind: 'claw', x, z: -143.4, name: 'Claw machine' });
    for (let i = 0; i < 4; i++) games.push({ kind: 'race', x: 6 + i * 2.6, z: -130.4, name: 'Grand Prix racer' });
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) games.push({ kind: 'video', x: 8.4 + i * 1.6, z: -137.5 + sd * 1.2, name: ['Space Splash', 'Pirate Coins', 'Wave Runner'][i] });
    games.push({ kind: 'hockey', x: 15.5, z: -132.2, name: 'Air hockey' });
    spots.arcade = { ...ARC, games, prize: { x: 4.6, z: -136 }, deck: 7, name: 'Arcade' };
  }
  plan.floor(-24, 24, -146, -86, y15, { ceil: y16 - 0.3, tag: 'windjammer' });                // the Windjammer under Thrill Island
  plan.wall(-24, -1.5, -86.3, -86, y15, y16 - 0.1); plan.wall(1.5, 24, -86.3, -86, y15, y16 - 0.1);   // its front, with a door in the middle
  plan.floor(-24, 24, -86, -80, y15, { tag: 'deck15walk' });                                    // a walkway across the park's aft end
  spots.lobby = { x: 0, y: y5, z: P.gangDoorZ, yaw: 0, deck: 5, name: 'Deck 5 · Royal Promenade (the gangway)' };
  spots.promenade = { x: 0, y: y5, z: 0, yaw: 0, deck: 5, name: 'Royal Promenade' };
  spots.park = { x: 0, y: PK.y, z: 0, yaw: Math.PI, deck: 8, name: 'Central Park' };
  spots.ice = { x: 0, y: y4, z: -80, yaw: Math.PI, deck: 4, name: 'Absolute Zero · the ice arena' };
  spots.theater = { x: 0, y: y4, z: 94, yaw: 0, deck: 4, name: 'Royal Theater' };
  spots.dining = { x: 0, y: y4, z: -132, yaw: Math.PI, deck: 4, name: 'Main Dining Room' };
  spots.windjammer = { x: 0, y: y15, z: -100, yaw: Math.PI, deck: 15, name: 'Windjammer' };
  plan.finish();

  // ---------------------------------------------------------------------------------------- near detail (lazy)
  let nearBuilt = false;
  const nearAnim = [];
  let nearWalls = false;
  function buildNear() {
    if (nearBuilt) return;
    nearBuilt = true;
    const pw = (...a) => { if (!nearWalls) plan.wall(...a); };      // tables and counters: into the plan once
    const p = [];                      // merged interior structure
    const ceil = [];                   // ceilings: drawn unlit-bright, as if the lights were on (else the sky's ground colour turns them olive)
    const rng = mulberry32(0x1C04);
    // deck 4 hall: floor carpet and the ceiling, the lobby, the long windows
    box(p, -23.4, 23.4, y4 - 0.1, y4, -172, 140, 0x34465c);
    box(ceil, -23.4, 23.4, y5 - 0.35, y5 - 0.3, -172, -128, 0xeeeeea);
    box(ceil, -23.4, 23.4, y5 - 0.35, y5 - 0.3, -76, 96, 0xeeeeea);
    box(p, -6, 6, y4, y4 + 0.02, 0, 20, 0xc9a24a);                                         // the lobby's gold inlay
    box(p, -4, 4, y4, y4 + 1.1, 25, 27, 0x5d3a22);                                         // a desk: Guest Services
    // gangway doors (painted panels that slide away when open: see setDoors)
    // the ice arena: the rink, the boards, tiered seats
    box(p, -12, 12, y4, y4 + 0.05, -118, -86, 0xffffff);
    const ice = new THREE.Mesh(B(23.6, 0.06, 31.6), M.ice); ice.position.set(0, y4 + 0.06, -102); near.add(ice);
    for (const [x0, x1, z0, z1] of [[-12.2, 12.2, -118.3, -118], [-12.2, 12.2, -86, -85.7], [-12.3, -12, -118, -86], [12, 12.3, -118, -86]]) box(p, x0, x1, y4, y4 + 1.1, z0, z1, 0xdde7ee);
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) box(p, s > 0 ? 13 + r * 1.0 : -14 - r * 1.0, s > 0 ? 14 + r * 1.0 : -13 - r * 1.0, y4, y4 + 0.5 + r * 0.5, -120, -84, 0x1c6fb3);
    box(p, -18, 18, P.ice.ceil - 0.1, P.ice.ceil, -128, -76, 0x0f1824);
    // the Royal Theater: raked seats, the stage, the proscenium and its curtain
    for (let r = 0; r < 18; r++) {
      const z = 101 + r * 1.5, y = y4 + (r * 1.5 + 0.75) / 28 * 3.2;
      box(p, -17, 17, y4, y, z - 0.75, z + 0.75, 0x2b1f22);
      for (let x = -16.4; x <= 16.4; x += 0.6) if (Math.abs(x) > 1.2) box(p, x - 0.24, x + 0.24, y, y + 0.55, z - 0.3, z + 0.3, 0x8e1b2b);
    }
    box(p, -18, 18, y4, y4 + 1.2, 130, 138, 0x2a2a2e);
    box(p, -18, 18, y4 + 1.2, P.theater.ceil, 138, 138.6, 0x111114);
    const curtain = new THREE.Mesh(B(30, 7.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x8e1b2b, roughness: 0.9 }));
    curtain.position.set(0, y4 + 1.2 + 3.6, 131); near.add(curtain);
    box(p, -20, 20, P.theater.ceil - 0.1, P.theater.ceil, 96, 138, 0x14101a);
    // the dining room: round tables with white cloths
    for (let z = -168; z <= -138; z += 4) for (let x = -18; x <= 18; x += 4.5) {
      p.push({ geo: CYL(0.9, 0.9, 0.06, 18), color: 0xffffff, x, y: y4 + 0.76, z });
      p.push({ geo: CYL(0.1, 0.1, 0.74, 8), color: 0x4a4a4a, x, y: y4 + 0.37, z });
      pw(x - 0.9, x + 0.9, z - 0.9, z + 0.9, y4, y4 + 0.8, { cam: false });
    }
    box(ceil, -22, 22, P.dining.ceil - 0.1, P.dining.ceil, -172, -134, 0xf2efe6);
    // the promenade: marble floor, the shop fronts with their signs, The Pearl at the forward end
    box(p, PR.x0, PR.x1, y5 - 0.08, y5, PR.z0, PR.z1, 0xe8e3d8);
    for (let z = PR.z0 + 3; z < PR.z1; z += 6) box(p, -0.3, 0.3, y5, y5 + 0.01, z - 1.5, z + 1.5, 0xc9a24a);
    box(ceil, PR.x0, PR.x1, PR.ceil - 0.1, PR.ceil, PR.z0, PR.z1, 0xf8f6f0);
    // Sugar Beach: the candy store (on the real ship too). A wall of candy bins, a pick-and-mix island, gumball machines,
    // giant lollipops at the door, a counter with jars, and a candy-striped floor and ceiling
    function candyStore(s) {
      const sd = s.side, X = (a) => sd * a, xs = (a, b) => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
      const bx = (a, b, y0, y1, z0, z1, c, o) => { const [x0, x1] = xs(a, b); box(p, x0, x1, y0, y1, z0, z1, c, o); };
      const solid = (a, b, z0, z1, h) => { const [x0, x1] = xs(a, b); pw(x0, x1, z0, z1, y5, y5 + h, { cam: false }); };
      const CANDY = [0xff6fa8, 0xe23b4e, 0xffd23b, 0x7cc242, 0x2fc3df, 0x7b4bd6, 0xf28c1c, 0xffffff, 0x8b4a2b];
      for (let k = 0; k < 11; k++) bx(10.4, 22, y5 + 0.001, y5 + 0.004, s.z0 + k, s.z0 + k + 0.5, k % 2 ? 0xffffff : 0xffc2dc);      // stripes
      bx(10.4, 22, y5 + HT - 0.02, y5 + HT, s.z0, s.z1, 0xffc2dc);
      // the bin wall at the back: 4 rows of clear bins full of colour
      bx(21.4, 22, y5, y5 + 2.5, s.z0 + 0.4, s.z1 - 0.4, 0xffffff);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) bx(21.0, 21.4, y5 + 0.35 + r * 0.55, y5 + 0.75 + r * 0.55, s.z0 + 0.7 + k * 0.7, s.z0 + 1.25 + k * 0.7, CANDY[(r * 5 + k) % CANDY.length]);
      solid(21.0, 22, s.z0 + 0.4, s.z1 - 0.4, 2.5);
      // pick-and-mix island with scoops
      bx(15.6, 18.4, y5, y5 + 0.9, s.z0 + 3.2, s.z1 - 3.2, 0xffffff);
      for (let k = 0; k < 8; k++) bx(15.8 + (k % 2) * 1.4, 17 + (k % 2) * 1.4, y5 + 0.9, y5 + 1.05, s.z0 + 3.4 + Math.floor(k / 2) * 1.1, s.z0 + 4.3 + Math.floor(k / 2) * 1.1, CANDY[k]);
      solid(15.6, 18.4, s.z0 + 3.2, s.z1 - 3.2, 0.9);
      // gumball machines along the side wall
      for (let k = 0; k < 3; k++) {
        const x = X(13 + k * 2.2), z = s.z1 - 0.9;
        p.push({ geo: CYL(0.25, 0.32, 1.0, 10), color: 0xe23b4e, x, y: y5 + 0.5, z }, { geo: new THREE.SphereGeometry(0.42, 12, 9), color: CANDY[(k * 3 + 1) % CANDY.length], x, y: y5 + 1.35, z }, { geo: CYL(0.12, 0.12, 0.12, 8), color: 0xe23b4e, x, y: y5 + 1.82, z });
        pw(x - 0.4, x + 0.4, z - 0.4, z + 0.4, y5, y5 + 1.8, { cam: false });
      }
      // the counter with sweet jars and a till
      bx(17.5, 21, y5, y5 + 1.0, s.z0 + 0.4, s.z0 + 1.2, 0xff6fa8);
      bx(17.4, 21.1, y5 + 1.0, y5 + 1.06, s.z0 + 0.35, s.z0 + 1.25, 0xffffff);
      for (let k = 0; k < 4; k++) p.push({ geo: CYL(0.16, 0.16, 0.36, 10), color: CANDY[k + 2], x: X(17.9 + k * 0.6), y: y5 + 1.24, z: s.z0 + 0.8 });
      bx(20.2, 20.7, y5 + 1.06, y5 + 1.36, s.z0 + 0.55, s.z0 + 1.0, 0x333a44);
      solid(17.5, 21, s.z0 + 0.4, s.z0 + 1.2, 1.0);
      // giant swirl lollipops either side of the door, and candy canes
      for (const dz of [-2.4, 2.4]) {
        const x = X(11.2), z = (s.z0 + s.z1) / 2 + dz;
        p.push({ geo: CYL(0.06, 0.06, 1.9, 6), color: 0xffffff, x, y: y5 + 0.95, z });
        for (let r = 0; r < 4; r++) p.push({ geo: CYL(0.75 - r * 0.18, 0.75 - r * 0.18, 0.1 + r * 0.005, 18), color: [0xff6fa8, 0xffffff, 0x2fc3df, 0xffd23b][r], x, y: y5 + 2.5, z, rz: Math.PI / 2 });
        pw(x - 0.2, x + 0.2, z - 0.2, z + 0.2, y5, y5 + 1.9, { cam: false });
      }
      for (const z of [s.z0 + 1.8, s.z1 - 2.4]) for (let k = 0; k < 6; k++) p.push({ geo: B(0.16, 0.25, 0.16), color: k % 2 ? 0xe23b4e : 0xffffff, x: X(21.2), y: y5 + 2.65 + k * 0.03, z: z + k * 0.001 });
      // a big candy sculpture hanging from the ceiling: wrapped sweets
      for (let k = 0; k < 6; k++) {
        const x = X(13.5 + (k % 3) * 2.5), z = s.z0 + 3 + Math.floor(k / 3) * 5, c = CANDY[k % CANDY.length];
        p.push({ geo: new THREE.SphereGeometry(0.28, 10, 8), color: c, x, y: y5 + 2.2, z, sx: 1.6 });
        for (const e of [-1, 1]) p.push({ geo: new THREE.ConeGeometry(0.2, 0.3, 8), color: c, x: x + e * 0.55, y: y5 + 2.2, z, rz: e * Math.PI / 2 });
        p.push({ geo: B(0.02, HT - 2.4, 0.02), color: 0xffffff, x, y: y5 + 2.35 + (HT - 2.4) / 2, z });
      }
    }
    for (const s of shops) {
      const fx = s.side > 0 ? 10.25 : -10.25;
      gapWall(p, 'z', Math.min(fx, fx + s.side * 0.3), Math.max(fx, fx + s.side * 0.3), s.z0, s.z1, y5, y5 + HT + 0.4, [[s.door.z - 1.6, s.door.z + 1.6, 2.5]], s.color);
      for (const [a, b] of [[s.z0 + 0.6, s.door.z - 2.2], [s.door.z + 2.2, s.z1 - 0.6]]) box(p, s.side > 0 ? 10.06 : -10.12, s.side > 0 ? 10.12 : -10.06, y5 + 0.5, y5 + 2.3, a, b, 0xbfe3f2);   // shop windows
      box(p, s.side > 0 ? 10.4 : -22, s.side > 0 ? 22 : -10.4, y5 - 0.06, y5, s.z0, s.z1, 0xd8d2c4);
      box(ceil, s.side > 0 ? 10.4 : -22, s.side > 0 ? 22 : -10.4, y5 + HT, y5 + HT + 0.1, s.z0, s.z1, 0xf4f1ea);
      if (s.name === 'Sugar Beach') candyStore(s);
      else {
      // counter and shelves inside
      const cx = s.side > 0 ? 19 : -19;
      box(p, cx - 0.5, cx + 0.5, y5, y5 + 1.0, s.z0 + 2, s.z1 - 2, 0x6b4a2e);
      pw(cx - 0.5, cx + 0.5, s.z0 + 2, s.z1 - 2, y5, y5 + 1.0);
      box(p, s.side > 0 ? 21.6 : -22, s.side > 0 ? 22 : -21.6, y5, y5 + 2.2, s.z0 + 0.5, s.z1 - 0.5, 0xb89a6a);
      for (let k = 0; k < 10; k++) box(p, s.side > 0 ? 21.3 : -21.6, s.side > 0 ? 21.6 : -21.3, y5 + 0.4 + (k % 3) * 0.65, y5 + 0.65 + (k % 3) * 0.65, s.z0 + 1 + k * 0.9, s.z0 + 1.6 + k * 0.9, [0xe23b4e, 0x2fc3df, 0xffd23b, 0x7b4bd6][k % 4]);
      }
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), new THREE.MeshBasicMaterial({ map: signTexture(s.name, '#' + s.color.toString(16).padStart(6, '0')), toneMapped: false }));
      sg.position.set(s.side > 0 ? 10.0 : -10.0, y5 + HT + 0.9, (s.z0 + s.z1) / 2); sg.rotation.y = s.side > 0 ? -Math.PI / 2 : Math.PI / 2;
      near.add(sg);
    }
    {
      // The Pearl: a great hollow sphere of tiles at the promenade's forward end
      const pearl = new THREE.Mesh(new THREE.IcosahedronGeometry(6.2, 3), new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.3, metalness: 0.6, flatShading: true, wireframe: false }));
      pearl.position.set(0, y5 + 6.2, 74); pearl.name = 'the-pearl'; near.add(pearl);
      pw(-4.6, 4.6, 69.4, 78.6, y5, y5 + 12.4);
      nearAnim.push((dt) => { pearl.rotation.y += dt * 0.05; });
    }
    // Central Park: paths, lawns, real trees, benches, lamps, the restaurant fronts
    box(p, PK.x0, PK.x1, PK.y - 0.08, PK.y, PK.z0, PK.z1, 0xb8a98c);
    // the planted beds down both sides, with paths across them to the lifts and the restaurant doors
    {
      const gaps = [6, ...restaurants.map((r) => (r.z0 + r.z1) / 2)].sort((a, b) => a - b);
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? 3 : -8.6, x1 = s > 0 ? 8.6 : -3;
        let z = PK.z0 + 2;
        for (const gz of [...gaps, Infinity]) {
          const zEnd = Math.min(gz - 1.8, PK.z1 - 2);
          if (zEnd > z) { box(p, x0, x1, PK.y, PK.y + 0.4, z, zEnd, 0x4f8a3a); pw(x0, x1, z, zEnd, PK.y, PK.y + 0.4, { cam: false, tag: 'planter' }); }
          if (gz !== Infinity) box(p, x0, x1, PK.y, PK.y + 0.02, gz - 1.8, gz + 1.8, 0xc8b99a);
          z = gz + 1.8;
        }
      }
    }
    {
      const tree = mergeParts([
        { geo: CYL(0.14, 0.22, 3.4, 8), color: 0x5b4130, y: 1.7 },
        { geo: new THREE.IcosahedronGeometry(1.6, 1), color: 0x3f7a35, y: 3.9, sx: 1.1, sy: 0.9, sz: 1.1 },
        { geo: new THREE.IcosahedronGeometry(1.1, 1), color: 0x55913f, x: 0.8, y: 4.6, z: 0.3 },
      ]);
      const pts = [];
      for (let z = PK.z0 + 5; z < PK.z1 - 3; z += 6.5) for (const s of [-1, 1]) pts.push([s * (5.5 + (rng() - 0.5) * 2), z + (rng() - 0.5) * 2]);
      { const gz = [6, ...restaurants.map((r) => (r.z0 + r.z1) / 2)]; for (const q of pts) if (gz.some((g) => Math.abs(q[1] - g) < 2.6)) q[1] += q[1] > gz.find((g) => Math.abs(q[1] - g) < 2.6) ? 2.4 : -2.4; }   // (keep the paths clear)
      const im = new THREE.InstancedMesh(tree, PART_MAT, pts.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      pts.forEach(([x, z], i) => { const k = 0.8 + rng() * 0.5; sc.set(k, k, k); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6); m4.compose(new THREE.Vector3(x, PK.y + 0.4, z), q, sc); im.setMatrixAt(i, m4); });
      im.castShadow = true; im.name = 'park-trees'; near.add(im);
      for (let z = PK.z0 + 8; z < PK.z1; z += 10) for (const s of [-1, 1]) {
        box(p, s * 2.6 - 0.25, s * 2.6 + 0.25, PK.y, PK.y + 0.45, z - 0.8, z + 0.8, 0x6b4a2e);
        p.push({ geo: CYL(0.06, 0.08, 3.4, 8), color: 0x2a2d31, x: s * 2.7, y: PK.y + 1.7, z: z + 4 });
        p.push({ geo: new THREE.SphereGeometry(0.22, 10, 8), color: 0xfff1c9, x: s * 2.7, y: PK.y + 3.5, z: z + 4 });
      }
    }
    for (const r of restaurants) {
      const fx = r.s > 0 ? 9.25 : -9.25;
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.9), new THREE.MeshBasicMaterial({ map: signTexture(r.name, '#' + r.color.toString(16).padStart(6, '0')), toneMapped: false }));
      sg.position.set(r.s > 0 ? 8.95 : -8.95, PK.y + 2.8, (r.z0 + r.z1) / 2); sg.rotation.y = r.s > 0 ? -Math.PI / 2 : Math.PI / 2; near.add(sg);
      box(p, Math.min(fx, fx + r.s * 0.2), Math.max(fx, fx + r.s * 0.2), PK.y + 3.2, PK.y + 3.4, r.z0, r.z1, r.color);
      box(p, r.x0, r.x1, PK.y - 0.06, PK.y, r.z0, r.z1, 0x6b4a2e);
      for (let z = r.z0 + 3; z < r.z1 - 2; z += 4) for (let x = (r.s > 0 ? 13 : -21); x <= (r.s > 0 ? 21 : -13); x += 4) {
        p.push({ geo: CYL(0.6, 0.6, 0.05, 14), color: 0xffffff, x, y: PK.y + 0.76, z }, { geo: CYL(0.08, 0.08, 0.74, 6), color: 0x333333, x, y: PK.y + 0.37, z });
        pw(x - 0.6, x + 0.6, z - 0.6, z + 0.6, PK.y, PK.y + 0.8, { cam: false });
        for (const dz of [-0.95, 0.95]) { box(p, x - 0.22, x + 0.22, PK.y, PK.y + 0.45, z + dz - 0.22, z + dz + 0.22, r.color); box(p, x - 0.22, x + 0.22, PK.y + 0.45, PK.y + 1.0, z + dz * 1.17 - 0.04, z + dz * 1.17 + 0.04, r.color); }
        p.push({ geo: CYL(0.05, 0.05, 0.2, 6), color: 0xfff1c9, x, y: PK.y + 0.88, z });
      }
    }
    // the cabin corridors: carpet, ceiling, door after door (instanced), numbers
    {
      const doors = [];
      for (const c of cabins) {
        const x = c.s > 0 ? (c.side === 'out' ? 17.62 : 15.78) : (c.side === 'out' ? -17.62 : -15.78);
        doors.push([x, c.y, c.z]);
      }
      const dm = new THREE.InstancedMesh(mergeParts([{ geo: B(0.06, 2.1, 0.95), color: 0xffffff }]), PART_MAT, doors.length);
      const m4 = new THREE.Matrix4(), col = new THREE.Color();
      doors.forEach(([x, y, z], i) => { m4.makeTranslation(x, y + 1.05, z); dm.setMatrixAt(i, m4); dm.setColorAt(i, col.set(0x1c6fb3)); });
      dm.name = 'cabin-doors'; near.add(dm);
      // open doors: the leaf swung back against the partition, inside the cabin
      {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
        let i = 0;
        for (const c of cabins) {
          const oc = openCabins.find((o) => o.no === c.no);
          if (oc) { pos.set(oc.xd + oc.dir * 0.5, c.y + 1.05, c.z + 0.82); m4.compose(pos, q, one); dm.setMatrixAt(i, m4); }
          i++;
        }
        dm.instanceMatrix.needsUpdate = true;
      }
      // the cabins' insides: one piece of furniture set per cabin, built facing +x or -x, placed by instancing
      {
        const set = (dir, D, E) => {
          const X = (u) => u * dir, q = [];
          const bx = (u0, u1, y0, y1, z0, z1, color) => q.push({ geo: B(Math.abs(u1 - u0), y1 - y0, z1 - z0), color, x: X((u0 + u1) / 2), y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
          bx(0, D, -0.04, 0, -2, 2, 0x8a7560);                      // carpet
          bx(0, D, 2.6, 2.64, -2, 2, 0xf4f1ea);                     // ceiling
          bx(0.2, 1.6, 0, 2.4, -1.9, -1.0, 0xe9e2d4);                 // the bathroom
          bx(2.6, 4.6, 0, 0.45, 0.3, 1.9, 0xffffff); bx(2.6, 4.6, 0.45, 0.6, 0.3, 1.9, 0x1c6fb3);   // the bed (a blue throw)
          bx(4.3, 4.6, 0.6, 0.85, 0.45, 1.0, 0xffffff); bx(4.3, 4.6, 0.6, 0.85, 1.2, 1.75, 0xffffff);   // pillows
          bx(4.6, 4.75, 0, 1.3, 0.3, 1.9, 0x6b4a2e);                  // headboard
          bx(4.8, 5.3, 0, 0.55, 1.4, 1.9, 0x6b4a2e);                  // bedside table + lamp
          q.push({ geo: CYL(0.12, 0.16, 0.4, 8), color: 0xfff1c9, x: X(5.05), y: 0.75, z: 1.65 });
          bx(3.0, 5.2, 0, 0.45, -1.9, -1.15, 0x2a6f8f); bx(3.0, 5.2, 0.45, 0.9, -1.95, -1.75, 0x2a6f8f);   // the sofa
          bx(1.9, 2.6, 0, 0.75, -1.95, -1.3, 0x6b4a2e); bx(1.95, 2.55, 0.95, 1.45, -1.97, -1.93, 0x111111);   // desk and TV
          bx(D - 0.15, D, 0, 2.6, -2, -0.8, 0xbfe3f2); bx(D - 0.15, D, 2.3, 2.6, -0.8, 2, 0xf4f5f2);             // balcony door glass, frame
          bx(D, E, 0, 0.05, -2, 2, 0xa8835a);                     // balcony decking
          if (E - D > 1) { bx(D + 0.4, D + 0.7, 0.45, 0.5, 0.5, 1.5, 0xffffff); bx(D + 0.3, D + 0.8, 0, 0.45, 0.6, 1.4, 0xdddddd); }   // balcony table/chair hint
          for (const z of [-1.95, 1.95]) bx(0, E, 0, 2.6, z - 0.06, z + 0.06, 0xece6da);           // partitions
          return mergeParts(q);
        };
        for (const [dir, out] of [[1, true], [-1, true], [1, false], [-1, false]]) {
          const list = openCabins.filter((c) => c.dir === dir && (c.side === 'out') === out);
          if (!list.length) continue;
          const im = new THREE.InstancedMesh(out ? set(dir, 6.35, 8.1) : set(dir, 5.6, 6.1), PART_MAT, list.length);
          list.forEach((c, i) => { m4.makeTranslation(c.xd, c.y, c.z); im.setMatrixAt(i, m4); });
          im.name = 'cabin-insides'; im.receiveShadow = true; near.add(im);
        }
      }
      for (const [d, s] of [[9, -1], [9, 1], [10, -1], [12, 1]]) {
        const y = DY(d), xc0 = s > 0 ? 15.8 : -17.6, xc1 = s > 0 ? 17.6 : -15.8;
        box(p, xc0, xc1, y - 0.06, y, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, 0x2a4d7a);
        box(ceil, xc0, xc1, y + 2.6, y + 2.65, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, 0xf4f1ea);
        for (const xw of [s > 0 ? 15.6 : -17.8, s > 0 ? 17.8 : -15.6]) {
          const innerW = Math.abs(xw) < 16, gaps = [];
          if (innerW) gaps.push([4.5, 7.5, 2.4]);                                                   // to the lift lobby
          if (!innerW && d === myCabin.deck && s === myCabin.s) gaps.push([(myCabin.z0 + myCabin.z1) / 2 - 0.85, (myCabin.z0 + myCabin.z1) / 2 + 0.85, 2.2]);   // your cabin
          for (const c of openCabins) if (c.deck === d && c.s === s && (c.side === 'in') === innerW) gaps.push([c.z - 0.85, c.z + 0.85, 2.2]);
          gapWall(p, 'z', xw - 0.1, xw + 0.1, PARK_TOWER.z0 + 2, PARK_TOWER.z1 - 2, y, y + 2.6, gaps, 0xe9e2d4);
        }
        for (let z = PARK_TOWER.z0 + 6; z < PARK_TOWER.z1 - 2; z += 8) p.push({ geo: B(0.5, 0.06, 0.5), color: 0xfff1c9, x: (xc0 + xc1) / 2, y: y + 2.58, z });
      }
    }
    // your cabin: bed, sofa, desk, the balcony with two chairs, the bathroom
    {
      const y = DY(9), z0 = myCabin.z0, z1 = myCabin.z1;
      box(p, -24.2, -17.95, y - 0.05, y, z0, z1, 0x8a7d6b);
      box(ceil, -24.2, -17.95, y + 2.6, y + 2.65, z0, z1, 0xf4f1ea);
      box(p, -24.25, -17.9, y, y + 2.6, z0 - 0.15, z0, 0xe9e2d3); box(p, -24.25, -17.9, y, y + 2.6, z1, z1 + 0.15, 0xe9e2d3);   // the cabin's side walls
      { const dz = (z0 + z1) / 2; box(p, -17.95, -17.65, y, y + 2.6, z0, dz - 0.85, 0xe9e2d3); box(p, -17.95, -17.65, y, y + 2.6, dz + 0.85, z1, 0xe9e2d3); box(p, -17.95, -17.65, y + 2.15, y + 2.6, dz - 0.85, dz + 0.85, 0xe9e2d3); }
      box(p, -20.0, -17.95, y, y + 2.6, z1 - 0.9, z1 - 0.8, 0xdcd4c4);                                                       // the bathroom's wall
      box(p, -23.9, -22.2, y, y + 0.55, z0 + 0.2, z0 + 2.3, 0xffffff);
      box(p, -24.1, -23.9, y, y + 1.2, z0 + 0.2, z0 + 2.3, 0x5d3a22);
      box(p, -22.9, -22.3, y + 0.55, y + 0.7, z0 + 0.4, z0 + 2.1, 0x1c6fb3);
      box(p, -20.8, -19.9, y, y + 0.45, z1 - 1.0, z1 - 0.2, 0x2c6e63);
      box(p, -24.1, -20.4, y, y + 0.75, z1 - 0.6, z1 - 0.1, 0x6b4a2e);
      box(p, -26, -24.25, y - 0.05, y, z0, z1, 0x9aa3ab);
      for (const z of [z0 + 1, z1 - 1]) box(p, -25.4, -24.9, y, y + 0.8, z - 0.25, z + 0.25, 0x2a2d31);
      const glassDoor = new THREE.Mesh(B(0.05, 2.3, 2.6), M.glass); glassDoor.position.set(-24.25, y + 1.15, (z0 + z1) / 2 + 0.6); near.add(glassDoor);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshBasicMaterial({ map: signTexture(myCabin.no, '#c9a24a', '#111', 256, 96), toneMapped: false }));
      tag.position.set(-17.65, y + 1.7, (z0 + z1) / 2 - 0.7); tag.rotation.y = Math.PI / 2; near.add(tag);
    }
    // the bridge: consoles, screens, the captain's chair, a wheel
    {
      const y = DY(14), Bd = P.bridge, zc = Bd.z1 - 1.8;
      box(p, -31.5, 31.5, y - 0.05, y, Bd.z0 + 0.6, Bd.z1 - 0.6, 0x3a3f46);
      box(ceil, -31.5, 31.5, y + 2.85, y + 2.9, Bd.z0 + 0.6, Bd.z1 - 0.6, 0xeeeeea);
      box(p, -12, 12, y, y + 1.0, zc - 0.4, zc + 0.4, 0x2a2d31);
      for (let x = -11; x <= 11; x += 2) box(p, x - 0.7, x + 0.7, y + 1.0, y + 1.5, zc - 0.2, zc, 0x14304a);
      p.push({ geo: CYL(0.4, 0.5, 1.0, 12), color: 0x2a2d31, x: 0, y: y + 0.5, z: zc - 2.2 }, { geo: B(0.9, 0.12, 0.9), color: 0x1c1c1c, x: 0, y: y + 1.05, z: zc - 2.2 });
      for (const s of [-1, 1]) box(p, s * 30 - 1, s * 30 + 1, y, y + 1.0, zc - 0.4, zc + 0.4, 0x2a2d31);
    }
    // the embarkation halls on deck 5: carpet, ceiling, a welcome sign
    for (const s of [-1, 1]) {
      const dz = P.gangDoorZ;
      box(p, s > 0 ? 10.4 : -23.6, s > 0 ? 23.6 : -10.4, y5 - 0.06, y5, dz - 1.6, dz + 1.6, 0x2a4d7a);
      box(ceil, s > 0 ? 10.4 : -23.6, s > 0 ? 23.6 : -10.4, y5 + 2.7, y5 + 2.75, dz - 1.6, dz + 1.6, 0xf4f1ea);
      box(p, s > 0 ? 16 : -23.6, s > 0 ? 23.6 : -16, y5, y5 + 2.7, dz - 1.9, dz - 1.6, 0xe9e2d4);
      box(p, s > 0 ? 10.4 : -23.6, s > 0 ? 23.6 : -10.4, y5, y5 + 2.7, dz + 1.6, dz + 1.9, 0xe9e2d4);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: signTexture('Welcome aboard · Deck 5'), toneMapped: false }));
      sg.position.set(s * 17, y5 + 2.2, dz + 1.55); sg.rotation.y = Math.PI; near.add(sg);
    }
    // the arcade (deck 7, off Surfside): dark carpet with neon dots, glowing machines, Skee-Ball, claw machines,
    // Grand Prix racers, air hockey and the prize counter
    {
      const A = spots.arcade, ya = A.y, GLOW = [0xff3fa4, 0x2fe0ff, 0xffe14a, 0x7cff6b, 0xb26bff, 0xff8a2f];
      box(p, A.x0, A.x1, ya - 0.05, ya, A.z0, A.z1, 0x1b1633);
      const dr = mulberry32(0xA2CADE);
      for (let k = 0; k < 90; k++) p.push({ geo: B(0.18, 0.005, 0.18), color: GLOW[k % GLOW.length], x: A.x0 + 0.3 + dr() * (A.x1 - A.x0 - 0.6), y: ya + 0.003, z: A.z0 + 0.3 + dr() * (A.z1 - A.z0 - 0.6) });
      box(ceil, A.x0, A.x1, ya + 2.7, ya + 2.75, A.z0, A.z1, 0x2a2340);
      for (const [x0, x1, z0, z1] of [[A.x0, A.x1, A.z1 - 0.3, A.z1], [A.x0, A.x0 + 0.3, A.z0, A.z1], [A.x1 - 0.3, A.x1, A.z0, A.z1]]) box(p, x0, x1, ya, ya + 2.7, z0, z1, 0x241c45);
      for (const [x0, x1] of [[A.x0, A.door - 1.7], [A.door + 1.7, A.x1]]) box(p, x0, x1, ya, ya + 2.7, A.z0, A.z0 + 0.3, 0x241c45);
      for (let k = 0; k < 6; k++) box(p, A.x0 + 0.31, A.x0 + 0.33, ya + 2.2, ya + 2.3, A.z0 + 1 + k * 3, A.z0 + 2.6 + k * 3, GLOW[k % GLOW.length]);   // neon strips
      for (let k = 0; k < 6; k++) box(p, A.x0 + 1 + k * 2.8, A.x0 + 2.6 + k * 2.8, ya + 2.2, ya + 2.3, A.z1 - 0.33, A.z1 - 0.31, GLOW[(k + 2) % GLOW.length]);
      for (const g of A.games) {
        const c = GLOW[Math.floor(dr() * GLOW.length)];
        if (g.kind === 'skee') {           // a lane sloping up to the rings at the far end
          p.push({ geo: B(0.9, 0.1, 4.6), color: 0xb07a3f, x: g.x, y: ya + 0.95, z: g.z + 2.9, rx: -0.12 });
          box(p, g.x - 0.5, g.x + 0.5, ya, ya + 0.65, g.z + 0.6, g.z + 5.2, 0x3a2a6a);
          box(p, g.x - 0.5, g.x + 0.5, ya, ya + 2.3, g.z + 5.2, g.z + 5.6, 0x3a2a6a);
          for (let r = 0; r < 3; r++) p.push({ geo: CYL(0.42 - r * 0.12, 0.42 - r * 0.12, 0.05, 16), color: [0xffe14a, 0xff3fa4, 0x2fe0ff][r], x: g.x, y: ya + 1.45 + r * 0.02, z: g.z + 4.95 - r * 0.02, rx: Math.PI / 2 - 0.6 });
          box(p, g.x - 0.45, g.x + 0.45, ya + 1.9, ya + 2.25, g.z + 5.15, g.z + 5.2, c);
          pw(g.x - 0.5, g.x + 0.5, g.z + 0.6, g.z + 5.6, ya, ya + 1.2, { cam: false });
        } else if (g.kind === 'claw') {    // a glass box of plush toys and a claw
          box(p, g.x - 0.7, g.x + 0.7, ya, ya + 0.9, g.z - 0.7, g.z + 0.7, c);
          p.push({ geo: B(1.3, 1.1, 1.3), color: 0xbfe3f2, x: g.x, y: ya + 1.45, z: g.z });
          for (let k = 0; k < 6; k++) p.push({ geo: new THREE.SphereGeometry(0.17, 8, 6), color: GLOW[(k + 1) % GLOW.length], x: g.x - 0.4 + (k % 3) * 0.4, y: ya + 1.05, z: g.z - 0.25 + Math.floor(k / 3) * 0.45 });
          box(p, g.x - 0.72, g.x + 0.72, ya + 2.0, ya + 2.25, g.z - 0.72, g.z + 0.72, c);
          p.push({ geo: CYL(0.02, 0.02, 0.5, 4), color: 0xdddddd, x: g.x, y: ya + 1.75, z: g.z }, { geo: CYL(0.12, 0.05, 0.15, 6), color: 0xdddddd, x: g.x, y: ya + 1.45, z: g.z });
          pw(g.x - 0.7, g.x + 0.7, g.z - 0.7, g.z + 0.7, ya, ya + 2.2, { cam: false });
        } else if (g.kind === 'race') {    // a sit-in racer: seat, wheel, big screen showing a red race car
          box(p, g.x - 0.75, g.x + 0.75, ya, ya + 1.9, g.z + 0.9, g.z + 1.5, 0x111122);
          box(p, g.x - 0.65, g.x + 0.65, ya + 0.9, ya + 1.7, g.z + 0.88, g.z + 0.9, 0x2a7fd6);
          box(p, g.x - 0.2, g.x + 0.2, ya + 1.05, ya + 1.2, g.z + 0.87, g.z + 0.88, 0xe23b4e);
          box(p, g.x - 0.75, g.x + 0.75, ya + 1.9, ya + 2.2, g.z + 0.9, g.z + 1.5, c);
          p.push({ geo: new THREE.TorusGeometry(0.17, 0.03, 6, 14), color: 0x222222, x: g.x, y: ya + 0.95, z: g.z + 0.5, rx: -0.5 });
          box(p, g.x - 0.35, g.x + 0.35, ya, ya + 0.45, g.z - 0.6, g.z, 0xe23b4e); box(p, g.x - 0.35, g.x + 0.35, ya + 0.45, ya + 1.1, g.z - 0.75, g.z - 0.6, 0xe23b4e);
          pw(g.x - 0.75, g.x + 0.75, g.z + 0.3, g.z + 1.5, ya, ya + 2.0, { cam: false });
        } else if (g.kind === 'video') {   // an upright cabinet with a glowing screen, back to back down the middle
          const f = g.z > -137.5 ? 1 : -1;  // which way it faces (the player stands on the open side)
          const zc = g.z - f * 0.7;
          box(p, g.x - 0.4, g.x + 0.4, ya, ya + 1.8, zc - 0.35, zc + 0.35, 0x221a3a);
          box(p, g.x - 0.32, g.x + 0.32, ya + 1.0, ya + 1.5, zc + f * 0.351, zc + f * 0.36, c);
          box(p, g.x - 0.4, g.x + 0.4, ya + 1.8, ya + 2.0, zc - 0.35, zc + 0.35, GLOW[(GLOW.indexOf(c) + 3) % GLOW.length]);
          box(p, g.x - 0.36, g.x + 0.36, ya + 0.85, ya + 0.95, zc + f * 0.35, zc + f * 0.55, 0x111111);
          pw(g.x - 0.4, g.x + 0.4, zc - 0.35, zc + 0.35, ya, ya + 1.9, { cam: false });
        } else if (g.kind === 'hockey') {  // the air hockey table
          box(p, g.x - 0.75, g.x + 0.75, ya, ya + 0.8, g.z - 1.25, g.z + 1.25, 0x2a7fd6);
          box(p, g.x - 0.7, g.x + 0.7, ya + 0.8, ya + 0.82, g.z - 1.2, g.z + 1.2, 0xf4f5f2);
          box(p, g.x - 0.7, g.x + 0.7, ya + 0.821, ya + 0.825, g.z - 0.02, g.z + 0.02, 0xe23b4e);
          for (const e of [-1, 1]) p.push({ geo: CYL(0.1, 0.1, 0.08, 12), color: e > 0 ? 0xe23b4e : 0x2fe0ff, x: g.x, y: ya + 0.87, z: g.z + e * 0.8 });
          p.push({ geo: CYL(0.05, 0.05, 0.02, 10), color: 0x111111, x: g.x + 0.2, y: ya + 0.835, z: g.z - 0.3 });
          pw(g.x - 0.75, g.x + 0.75, g.z - 1.25, g.z + 1.25, ya, ya + 0.85, { cam: false });
        }
      }
      // the prize counter on the port wall, shelves of prizes behind it
      const pz = A.prize.z;
      box(p, A.x0 + 1.6, A.x0 + 2.2, ya, ya + 1.0, pz - 2.5, pz + 2.5, 0xff3fa4);
      box(p, A.x0 + 1.55, A.x0 + 2.25, ya + 1.0, ya + 1.06, pz - 2.55, pz + 2.55, 0xf4f5f2);
      pw(A.x0 + 1.6, A.x0 + 2.2, pz - 2.5, pz + 2.5, ya, ya + 1.0, { cam: false });
      for (let r = 0; r < 3; r++) {
        box(p, A.x0 + 0.3, A.x0 + 0.7, ya + 0.6 + r * 0.6, ya + 0.64 + r * 0.6, pz - 2.4, pz + 2.4, 0xdddddd);
        for (let k = 0; k < 8; k++) p.push({ geo: new THREE.SphereGeometry(0.15 + (k % 3) * 0.03, 8, 6), color: GLOW[(k + r) % GLOW.length], x: A.x0 + 0.5, y: ya + 0.82 + r * 0.6, z: pz - 2.1 + k * 0.6 });
      }
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.6), new THREE.MeshBasicMaterial({ map: signTexture('Prize counter', '#ff3fa4'), toneMapped: false }));
      sg.position.set(A.x0 + 0.34, ya + 2.35, pz); sg.rotation.y = Math.PI / 2; near.add(sg);
    }
    // the Windjammer under Thrill Island: buffet counters and tables
    for (let z = -140; z <= -92; z += 6) for (let x = -18; x <= 18; x += 6) {
      if (Math.abs(x) < 3 && z < -132) continue;
      p.push({ geo: CYL(0.7, 0.7, 0.05, 14), color: 0xffffff, x, y: y15 + 0.76, z }, { geo: CYL(0.08, 0.08, 0.74, 6), color: 0x333333, x, y: y15 + 0.37, z });
      pw(x - 0.7, x + 0.7, z - 0.7, z + 0.7, y15, y15 + 0.8, { cam: false });
      for (const [dx, dz] of [[1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05]]) { box(p, x + dx - 0.22, x + dx + 0.22, y15, y15 + 0.45, z + dz - 0.22, z + dz + 0.22, 0x2a6f8f); box(p, x + dx * 1.2 - (dz ? 0.22 : 0.04), x + dx * 1.2 + (dz ? 0.22 : 0.04), y15 + 0.45, y15 + 0.95, z + dz * 1.2 - (dx ? 0.22 : 0.04), z + dz * 1.2 + (dx ? 0.22 : 0.04), 0x2a6f8f); }
      for (let k = 0; k < 3; k++) p.push({ geo: CYL(0.13, 0.13, 0.03, 10), color: 0xf4f5f2, x: x + Math.cos(k * 2.1) * 0.4, y: y15 + 0.8, z: z + Math.sin(k * 2.1) * 0.4 });
    }
    // the buffet: the long counter with a glass sneeze guard and trays of food, and a drinks station each side
    box(p, -10, 10, y15, y15 + 1.0, -90, -88.5, 0x8a8f96); pw(-10, 10, -90, -88.5, y15, y15 + 1.0);
    box(p, -10, 10, y15 + 1.0, y15 + 1.04, -90.05, -88.45, 0xf4f5f2);
    { const FOOD = [0xe8b84a, 0x7cc242, 0xe23b4e, 0xf2e3c0, 0xc0702a, 0xffd23b, 0x8a5a2b, 0xf28c1c];
      for (let k = 0; k < 16; k++) box(p, -9.6 + k * 1.2, -8.7 + k * 1.2, y15 + 1.04, y15 + 1.12, -89.6, -88.9, FOOD[k % FOOD.length]);
      box(p, -10, 10, y15 + 1.5, y15 + 1.53, -89.9, -89.3, 0xbfe3f2);
      for (const x of [-9.8, 0, 9.8]) box(p, x - 0.04, x + 0.04, y15 + 1.04, y15 + 1.5, -89.65, -89.55, STEEL);
      for (const sx of [-1, 1]) { const x = sx * 21; box(p, x - 1.2, x + 1.2, y15, y15 + 1.0, -90.5, -89, 0x6b4a2e); for (let k = 0; k < 3; k++) p.push({ geo: CYL(0.18, 0.2, 0.5, 10), color: [0xf28c1c, 0x7cc242, 0xe23b4e][k], x: x - 0.7 + k * 0.7, y: y15 + 1.25, z: -89.75 }); pw(x - 1.2, x + 1.2, -90.5, -89, y15, y15 + 1.0, { cam: false }); }
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('Windjammer', '#c0702a'), toneMapped: false }));
      sg.position.set(0, y15 + 2.3, -88.42); near.add(sg); }
    box(p, -24, 24, y16 - 0.4, y16 - 0.3, -146, -86, 0xf4f1ea);
    // lift doors at every stop
    for (const b of banks) for (const d of b.stops) {
      const y = DY(d);
      const back = b.id === 'mid' || b.id === 'mid2' ? -1 : b.id === 'fwd' ? (d >= 14 ? -1 : 1) : 1, zb = b.z + back * 2.45;
      box(p, b.x - 2.2, b.x + 2.2, y, y + 2.75, zb - 0.06, zb + 0.06, 0xf4f1ea);
      for (const dx of [-1.15, 1.15]) {
        box(p, b.x + dx - 0.95, b.x + dx + 0.95, y + 0.05, y + 2.35, zb - back * 0.12, zb - back * 0.07, 0xc9a24a);
        box(p, b.x + dx - 0.02, b.x + dx + 0.02, y + 0.05, y + 2.35, zb - back * 0.13, zb - back * 0.12, 0x8a6d1f);
      }
      box(p, b.x - 0.5, b.x + 0.5, y + 2.45, y + 2.65, zb - back * 0.13, zb - back * 0.07, 0x111111);
      pw(b.x - 2.2, b.x + 2.2, Math.min(zb, zb - back * 0.15), Math.max(zb, zb - back * 0.15) + 0.01, y, y + 2.6, { cam: false });
    }
    // people: merged low-poly crowds on the promenade, in the park, round the pools, at Surfside and Thrill Island
    {
      const looks = [0xe23b4e, 0x2fc3df, 0xffd23b, 0x7b4bd6, 0xffffff, 0x3f9b3a, 0xf28c1c, 0x1c6fb3];
      const skins = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
      const hairs = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c];
      const crowd = [];
      // low-poly people (terminal.js personParts, ~900 triangles each; a full npcBodyGeo is ~8,600)
      const add = (x, y, z, ry, pose = 'stand') => {
        const c = { skin: skins[Math.floor(rng() * skins.length)], shirt: looks[Math.floor(rng() * looks.length)], pants: [0x2b3a55, 0x6b6b6b, 0xd9cfb4, 0x1a1a1a][Math.floor(rng() * 4)], hair: hairs[Math.floor(rng() * 4)], long: rng() < 0.35 };
        const sc = 0.8 + rng() * 0.25;
        const g = mergeParts(personParts(c, pose)); g.scale(sc, sc, sc); g.rotateY(ry); g.translate(x, y, z); crowd.push(g);
      };
      for (let i = 0; i < 50; i++) add(-8 + rng() * 16, y5, PR.z0 + 2 + rng() * (PR.z1 - PR.z0 - 14), rng() * 6.28);
      for (let i = 0; i < 28; i++) add((rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 2), PK.y, PK.z0 + 2 + rng() * (PK.z1 - PK.z0 - 4), rng() * 6.28);
      for (let i = 0; i < 40; i++) { const a = rng(), x = a < 0.5 ? -22 + rng() * 9 : 13 + rng() * 9, z = a < 0.7 ? 44 + rng() * 52 : -80 + rng() * 110, r = rng() * 6.28; if (!TOP_KEEP.some((k) => x > k[0] - 0.5 && x < k[1] + 0.5 && z > k[2] - 0.5 && z < k[3] + 0.5)) add(x, y15, z, r); }
      // the new top-deck places: at the bars, in the cabanas, on the track, at the Hideaway and on the court
      const ring = (cx, cz, r, n) => { for (let i = 0; i < n; i++) { const a = rng() * 6.28; add(cx + Math.cos(a) * r, y15, cz + Math.sin(a) * r, -a - Math.PI / 2); } };
      ring(15.2, 20, 4.6, 9); ring(-15.2, -45, 4.1, 7);
      for (const c of spots.cabanas) if (rng() < 0.75) add(-18.8, y15 + 0.4, c.z + (rng() - 0.5), Math.PI / 2, 'sit');
      for (let i = 0; i < 10; i++) { const k = rng(), side = rng() < 0.5 ? -1 : 1; if (k < 0.7) add(side * (21.6 + rng() * 1.2), y15, -80 + rng() * 120, side > 0 ? 0 : Math.PI); else add(-18 + rng() * 36, y15, side > 0 ? 42.2 : -83.4, side > 0 ? -Math.PI / 2 : Math.PI / 2); }
      for (let i = 0; i < 12; i++) { const x = -21 + rng() * 42, z = -148 + rng() * 1.5; if (Math.abs(Math.abs(x) - 15) > 2) add(x, y15, z, rng() * 6.28); }
      for (const s2 of [-1, 1]) for (const x of [10.5, 20.5]) if (rng() < 0.8) add(s2 * x, y15 + 0.45, x > 20 ? -150.5 : -155.2, Math.PI, 'sit');
      for (let i = 0; i < 4; i++) add(spots.court.x - 3 + rng() * 6, y16, spots.court.z - 6 + rng() * 12, rng() * 6.28);
      // diners: in the Windjammer and the park's restaurants, and people in a few cabins
      for (let z = -140; z <= -92; z += 6) for (let x = -18; x <= 18; x += 6) if (!(Math.abs(x) < 3 && z < -132) && rng() < 0.45) add(x + 1.05, y15 + 0.05, z, -Math.PI / 2, 'sit');
      for (const r of restaurants) for (let z = r.z0 + 3; z < r.z1 - 2; z += 4) for (let x = (r.s > 0 ? 13 : -21); x <= (r.s > 0 ? 21 : -13); x += 4) if (rng() < 0.5) add(x, PK.y + 0.05, z + 0.95, Math.PI, 'sit');
      for (const c of openCabins) if (rng() < 0.12) add(c.xd + c.dir * 3.0, c.y, c.z - 0.3, rng() * 6.28);
      for (let i = 0; i < 16; i++) { const x = -20 + rng() * 40, z = -158 + rng() * 10, r = rng() * 6.28; if (Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) > CAROUSEL.r + 2) add(x, DY(7), z, r); }
      for (let i = 0; i < 16; i++) add(-20 + rng() * 14, y16, -126 + rng() * 22, rng() * 6.28);
      for (let i = 0; i < 26; i++) add(-15 + rng() * 30, y15 + 0.5, 112 + rng() * 6, 0, 'sit');
      for (let r = 0; r < 18; r += 2) for (let k = 0; k < 4; k++) { const zz = 101 + r * 1.5; add(-15 + rng() * 30, y4 + (r * 1.5 + 0.75) / 28 * 3.2, zz, 0, 'sit'); }
      const cm = new THREE.Mesh(mergeGeos(crowd), PART_MAT); cm.name = 'icon-crowd'; near.add(cm); for (const g of crowd) g.dispose();
    }
    const nm = meshOf(p, M.inside); nm.name = 'icon-interiors'; { const cm = new THREE.Mesh(mergeParts(ceil), M.ceil); cm.name = 'icon-ceilings'; near.add(cm); }
    near.add(nm);
    // the shows: AquaTheater divers, skaters on the ice
    {
      const divers = [];
      const dg = mergeParts([{ geo: CYL(0.16, 0.12, 1.5, 8), color: 0x1c6fb3, y: 0.75 }, { geo: new THREE.SphereGeometry(0.13, 8, 6), color: 0xf1c27d, y: 1.65 }]);
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(dg, PART_MAT); near.add(m); divers.push(m); }
      const pz = 126;
      nearAnim.push((dt, t) => {
        divers.forEach((m, i) => {
          const c = ((t * 0.18 + i / 3) % 1);
          const x = i === 1 ? 0 : (i === 0 ? -7 : 7);
          if (c < 0.55) { m.position.set(x, y15 + 10.3, pz + 8); m.rotation.set(0, Math.PI, 0); }
          else { const k = (c - 0.55) / 0.45; m.position.set(x, y15 + 10.3 + 3 * Math.sin(k * Math.PI) - 10.5 * k * k, pz + 8 - 5 * k); m.rotation.x = k * Math.PI * 2.5; }
        });
      });
      const skaters = [];
      for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(npcBodyGeo({ skin: 0xf1c27d, shirt: [0x7fd8f5, 0xe23b4e, 0xffffff][i % 3], pants: 0x1c1c1c, outfit: i % 2 ? 'dress' : 'pants' }), CHAR_MAT); near.add(m); skaters.push(m); }
      nearAnim.push((dt, t) => {
        skaters.forEach((m, i) => {
          const a = t * 0.45 + (i / skaters.length) * Math.PI * 2;
          m.position.set(Math.cos(a) * 8, y4 + 0.08, -102 + Math.sin(a) * 12);
          m.rotation.y = -a; m.rotation.z = 0.1;
        });
      });
    }
    if (!nearWalls) { nearWalls = true; plan.finish(); }
  }
  function dropNear() {
    if (!nearBuilt) return;
    nearBuilt = false;
    for (const c of [...near.children]) { near.remove(c); c.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); }
    nearAnim.length = 0;
    // (walls that buildNear added for tables and counters stay in the plan: cheap, and harmless when unseen)
  }

  // ---- doors: closed at sea (the gangway door walls are solid), open at the berth
  // open: false/null (all shut), true (both), 'port' or 'starboard' (the quay side only)
  function setDoors(open) { for (const w of doorWalls) w.on = !(open === true || open === w.side); }
  setDoors(false);

  let detail = 2;
  function setDetail(level) {
    if (level === detail) return;
    detail = level;
    mid.visible = level >= 1;
  }
  let t = 0;
  function update(dt) {
    t += dt;
    if (mid.visible) for (const f of anim) f(dt, t);
    if (nearBuilt) for (const f of nearAnim) f(dt, t);
  }

  group.traverse((q) => { q.__noCull = true; });
  return {
    group, far, mid, near, plan, spots, banks, slides, shops, restaurants, cabins, myCabin, openCabins,
    buildNear, dropNear, setDoors, setDetail, update,
    get nearBuilt() { return nearBuilt; },
  };
}

// merge plain geometries that carry position (and normal, uv, color if they have them); indexed or not
export function mergeGeos(list) {
  let n = 0;
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of flat) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  const hasCol = flat.every((g) => g.attributes.color);
  for (const g of flat) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (hasCol) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (hasCol) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
// merge geometries with uvs (the balcony faces)
function mergeUV(list) {
  let n = 0, ni = 0;
  for (const g of list) { n += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
    const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[oi + i] = gi[i] + o;
    o += g.attributes.position.count; oi += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
