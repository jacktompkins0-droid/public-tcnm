// austinstores.js — what downtown Austin's walk-in shops sell (the owner, 5 Dec 2026: "in Austin I want as many of
// those shops as possible to be able to actually sell stuff"; he asked for a Formula race wear store, a Le Mans diecast
// store, an arts and crafts store and an F1 painting store with paintings and posters that go up in your homes).
//
// Every store here is an ordinary shop.js store (registered with extendShop), so its things go in the cart, are paid
// for at the till with coins, Phone Pay or a card, and land in the backpack; from there they can go on the display
// shelves at home (displayroom.js) like anything else bought. Posters are look 'poster' (unrolled flat on show, drawn by
// storeplay.js), paintings are look 'painting' (a framed canvas, its picture painted here).
//
// The shops themselves (which lot is which store, the glass fronts, shelves and tills) are austinshops.js.
import * as THREE from 'three';
import { extendShop, shopMesh } from './shop.js';
import { SHOP_STREET } from './shopmore.js';
import { POSTERS } from './storeplay.js';
import { TEAMS } from './cotarace.js';
import { teeCanvas, canvasTex } from './gfx/shopart.js';
import { lowBall } from './gfx/animals.js';
import { mulberry32 } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SPH = (r, n = 12) => lowBall(r, n);                     // (THREE.SphereGeometry is forced to 728+ triangles in this game)
const HALF = Math.PI / 2;
const WHT = 0xf4f4f4, BLK = 0x17181b, WOOD = 0x8a6a48;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
const printed = (name, emoji, price, base, accent, print, extra = {}) => {   // a tee with its own print, worn as it is
  const key = 'atxtee:' + slug(name), draw = () => teeCanvas({ base, accent, ...print });
  return it(name, emoji, price, 'shirt', base, accent ?? base, { o: { print: () => canvasTex(key, draw) }, printCanvas: draw, ...extra });
};

// ------------------------------------------------------------------ the paintings: brush-stroke pictures, painted here
// A painting is one of these subjects, drawn on a 640 x 480 canvas in loose strokes (seeded, so a painting is the same
// every time): a grand prix car flat out past the camera, or a scene.
export const PAINTINGS = {};
function paintCar(g, W, H, s, rnd) {
  // sky and a blurred grandstand, the track, the car side-on with motion streaks
  const sky = g.createLinearGradient(0, 0, 0, H * 0.6); sky.addColorStop(0, s.sky[0]); sky.addColorStop(1, s.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {                                // the crowd: dabs of colour
    g.fillStyle = `hsl(${Math.floor(rnd() * 360)},${40 + rnd() * 40}%,${45 + rnd() * 25}%)`;
    g.fillRect(rnd() * W, H * 0.36 + rnd() * H * 0.14, 6 + rnd() * 8, 4 + rnd() * 5);
  }
  g.fillStyle = '#5d5f64'; g.fillRect(0, H * 0.52, W, H * 0.48);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${90 + rnd() * 40},${92 + rnd() * 40},${98 + rnd() * 40},.5)`; g.fillRect(rnd() * W, H * 0.52 + rnd() * H * 0.48, 30 + rnd() * 60, 3 + rnd() * 4); }
  g.fillStyle = '#d2262c'; for (let x = 0; x < W; x += 40) { g.fillStyle = (x / 40) % 2 ? '#f2f2f2' : '#d2262c'; g.fillRect(x, H * 0.52, 40, 12); }   // the kerb
  const cx = W * 0.5, cy = H * 0.7, L = W * 0.78, base = hex(s.c), acc = hex(s.a);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? `rgba(255,255,255,${0.15 + rnd() * 0.2})` : base; g.lineWidth = 2 + rnd() * 5; const y = cy - 50 + rnd() * 70; g.beginPath(); g.moveTo(cx + L * 0.38, y); g.lineTo(cx + L * 0.38 + 60 + rnd() * 160, y); g.stroke(); }
  const P = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x * L, cy + y * L) : g.moveTo(cx + x * L, cy + y * L))); g.closePath(); g.fill(); };
  P([[-0.5, -0.02], [-0.3, -0.035], [-0.1, -0.05], [0.12, -0.11], [0.3, -0.1], [0.4, -0.05], [0.42, 0.0], [-0.5, 0.01]], base);          // the body, nose left
  P([[-0.52, -0.005], [-0.4, -0.01], [-0.4, 0.015], [-0.52, 0.015]], acc);                                                             // front wing
  P([[0.36, -0.17], [0.46, -0.17], [0.46, -0.12], [0.36, -0.12]], acc); P([[0.4, -0.12], [0.42, -0.12], [0.42, -0.04], [0.4, -0.04]], '#17181b');   // rear wing
  P([[-0.2, -0.03], [0.2, -0.06], [0.28, -0.05], [0.28, -0.02], [-0.2, -0.01]], acc);                                                   // a stripe down the side
  g.fillStyle = hex(s.helmet ?? 0xf2c12e); g.beginPath(); g.arc(cx + 0.02 * L, cy - 0.08 * L, 0.028 * L, 0, Math.PI * 2); g.fill();     // the driver's helmet
  g.strokeStyle = '#17181b'; g.lineWidth = 6; g.beginPath(); g.arc(cx + 0.02 * L, cy - 0.065 * L, 0.05 * L, Math.PI * 1.05, Math.PI * 1.95); g.stroke();   // halo
  for (const wx of [-0.32, 0.3]) { g.fillStyle = '#121214'; g.beginPath(); g.arc(cx + wx * L, cy - 0.005 * L, 0.07 * L, 0, Math.PI * 2); g.fill(); g.strokeStyle = hex(s.tyre ?? 0xe8322b); g.lineWidth = 4; g.beginPath(); g.arc(cx + wx * L, cy - 0.005 * L, 0.05 * L, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#ffffff'; g.font = `900 ${Math.round(0.05 * L)}px "Segoe UI", Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(s.num), cx - 0.08 * L, cy - 0.04 * L);
}
function paintScene(g, W, H, s, rnd) {
  const sky = g.createLinearGradient(0, 0, 0, H * 0.7); sky.addColorStop(0, s.sky[0]); sky.addColorStop(1, s.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,220,140,.9)'; g.beginPath(); g.arc(W * 0.72, H * 0.42, 46, 0, Math.PI * 2); g.fill();
  if (s.scene === 'cota') {                                     // the tower and the climb to Turn 1 at sunset
    g.fillStyle = '#3a3d44'; g.beginPath(); g.moveTo(0, H * 0.75); g.quadraticCurveTo(W * 0.45, H * 0.5, W * 0.7, H * 0.58); g.lineTo(W, H * 0.62); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.strokeStyle = '#d2262c'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, H * 0.73); g.quadraticCurveTo(W * 0.45, H * 0.48, W * 0.7, H * 0.565); g.stroke();
    g.fillStyle = '#c8102e'; for (let i = 0; i < 18; i++) g.fillRect(W * 0.2 + i * 3, H * 0.15 + i * 13, 4, 12);                     // the tower's red plumes
    g.fillStyle = '#e8e6e0'; g.fillRect(W * 0.22, H * 0.12, 30, 10);
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff8000', '#dc0000', '#1e2a5a'][i]; g.beginPath(); g.ellipse(W * (0.3 + i * 0.08), H * (0.66 - i * 0.03), 14, 5, -0.3, 0, Math.PI * 2); g.fill(); }
  } else {                                                      // Austin from across Lady Bird Lake: towers, the Capitol, the water
    for (let i = 0; i < 22; i++) { const x = i * W / 22, bh = 60 + rnd() * 190; g.fillStyle = `rgba(${40 + rnd() * 30},${44 + rnd() * 30},${70 + rnd() * 40},.95)`; g.fillRect(x, H * 0.66 - bh, W / 22 + 2, bh); }
    g.fillStyle = '#e9dcc5'; g.beginPath(); g.arc(W * 0.46, H * 0.5, 26, Math.PI, 0); g.fill(); g.fillRect(W * 0.46 - 3, H * 0.38, 6, 30);
    g.fillStyle = '#245e63'; g.fillRect(0, H * 0.66, W, H * 0.34);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,${200 + rnd() * 55},${120 + rnd() * 80},${0.2 + rnd() * 0.4})`; g.fillRect(rnd() * W, H * 0.67 + rnd() * H * 0.3, 18 + rnd() * 40, 2 + rnd() * 3); }
  }
}
export function paintingCanvas(key) {
  const s = PAINTINGS[key] || { kind: 'scene', scene: 'austin', sky: ['#f6a35c', '#fbe0b0'] };
  const W = 640, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), rnd = mulberry32(key.length * 7919 + key.charCodeAt(0) * 31 + key.charCodeAt(key.length - 1));
  (s.kind === 'car' ? paintCar : paintScene)(g, W, H, s, rnd);
  for (let i = 0; i < 900; i++) {                                // brush texture over everything
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.05})`; g.lineWidth = 2 + rnd() * 6;
    const x = rnd() * W, y = rnd() * H, a = rnd() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.stroke();
  }
  g.fillStyle = 'rgba(30,20,10,.75)'; g.font = 'italic 20px Georgia, serif'; g.textAlign = 'right'; g.fillText(s.artist || 'J. T.', W - 18, H - 16);
  return cv;
}
const paintMat = new Map();
export function paintingMaterial(key) {
  if (!paintMat.has(key)) paintMat.set(key, new THREE.MeshLambertMaterial({ map: canvasTex('atxpaint:' + key, () => paintingCanvas(key)) }));
  return paintMat.get(key);
}
// a painting as a thing: a gilt or black frame round the canvas, standing on its own little back strut (it stands up on a
// shelf and in your hands); 0.6 x 0.45 m. o: { key, frame }
function paintingLook(c, a, o = {}) {
  return () => {
    const fr = o.frame ?? 0xb08a3a, W = 0.6, H = 0.45, g = new THREE.Group();
    g.add(shopMesh([
      { geo: B(W + 0.08, 0.045, 0.035), color: fr, y: 0.02 + 0.0225 }, { geo: B(W + 0.08, 0.045, 0.035), color: fr, y: 0.02 + H + 0.0675 },
      { geo: B(0.045, H + 0.09, 0.035), color: fr, x: -(W / 2 + 0.0175), y: 0.02 + H / 2 + 0.045 }, { geo: B(0.045, H + 0.09, 0.035), color: fr, x: W / 2 + 0.0175, y: 0.02 + H / 2 + 0.045 },
      { geo: B(W, H, 0.012), color: 0xe9e2d0, y: 0.02 + H / 2 + 0.045, z: -0.008 },
      { geo: B(0.03, 0.36, 0.02), color: WOOD, y: 0.2, z: -0.1, rx: -0.5 },                         // the strut behind
    ]));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, H - 0.01), paintingMaterial(o.key));
    pic.position.set(0, 0.02 + H / 2 + 0.045, 0.0); g.add(pic);
    g.userData.painting = o.key;
    return g;
  };
}

// ------------------------------------------------------------------ looks for things nobody sold before
const LOOKS = {
  painting: paintingLook,
  canvas: (c = 0xf6f3ea, a = WOOD) => () => shopMesh([{ geo: B(0.4, 0.3, 0.025), color: c, y: 0.17, rx: -0.12 }, { geo: B(0.42, 0.02, 0.03), color: a, y: 0.02 }, { geo: B(0.02, 0.32, 0.02), color: a, y: 0.16, z: -0.07, rx: -0.4 }]),
  paintset: (c = 0x17181b, a = 0xffffff) => () => {           // a tin of watercolours, lid open
    const P = [{ geo: B(0.24, 0.02, 0.1), color: c, y: 0.01 }, { geo: B(0.24, 0.1, 0.006), color: c, y: 0.06, z: -0.053 }];
    [0xd4141e, 0xf28c1e, 0xf2d23a, 0x2e9e4f, 0x1f78d1, 0x6a2f9e, 0x6e4a2f, 0x17181b].forEach((col, i) => P.push({ geo: B(0.024, 0.008, 0.035), color: col, x: -0.1 + (i % 8) * 0.0285, y: 0.024, z: 0.01 }));
    P.push({ geo: CY(0.003, 0.003, 0.2, 6), color: a, y: 0.026, z: 0.04, rz: HALF });
    return shopMesh(P);
  },
  brushes: (c = 0xdfe2e6, a = 0xc98d4a) => () => {            // a jar of brushes
    const P = [{ geo: CY(0.04, 0.035, 0.1, 16), color: c, y: 0.05 }];
    for (let i = 0; i < 6; i++) { const t = (i - 2.5) * 0.12; P.push({ geo: CY(0.004, 0.004, 0.2, 6), color: [a, 0xd4141e, 0x1f78d1, 0x2e9e4f, 0xf2c12e, BLK][i], x: Math.sin(t) * 0.08, y: 0.15, rz: -t }); P.push({ geo: CY(0.002, 0.006, 0.03, 6), color: 0x3a2a1c, x: Math.sin(t) * 0.18, y: 0.26, rz: -t }); }
    return shopMesh(P);
  },
  pencils: (c = 0x2e7d46, a = 0xf2d23a) => () => {            // a box of coloured pencils standing open
    const P = [{ geo: B(0.2, 0.12, 0.03), color: c, y: 0.06 }, { geo: B(0.2, 0.04, 0.032), color: a, y: 0.1 }];
    [0xd4141e, 0xf28c1e, 0xf2d23a, 0x9cc94a, 0x2e9e4f, 0x38bdf8, 0x1f78d1, 0x6a2f9e, 0xf2a6b6, 0x6e4a2f, BLK, WHT].forEach((col, i) => P.push({ geo: CY(0.0045, 0.0045, 0.06, 6), color: col, x: -0.088 + i * 0.016, y: 0.15 }));
    return shopMesh(P);
  },
  crayons: (c = 0xf2d23a, a = 0x2e7d46) => () => shopMesh([{ geo: B(0.12, 0.15, 0.04), color: c, y: 0.075 }, { geo: B(0.12, 0.05, 0.042), color: a, y: 0.09 },
    ...[0xd4141e, 0x1f78d1, 0x2e9e4f, 0xf28c1e, 0x6a2f9e].map((col, i) => ({ geo: CY(0.005, 0.005, 0.03, 6), color: col, x: -0.04 + i * 0.02, y: 0.165 }))]),
  yarn: (c = 0xd4141e) => () => shopMesh([{ geo: SPH(0.07, 12), color: c, y: 0.07 }, { geo: new THREE.TorusGeometry(0.068, 0.006, 6, 20), color: c, y: 0.07, rx: 0.6 }, { geo: new THREE.TorusGeometry(0.068, 0.006, 6, 20), color: c, y: 0.07, rz: 0.9 }]),
  clay: (c = 0xd4141e, a = 0xf2d23a) => () => shopMesh([0, 1, 2, 3].map((i) => ({ geo: CY(0.035, 0.035, 0.06, 16), color: [c, a, 0x1f78d1, 0x2e9e4f][i], x: (i % 2 - 0.5) * 0.08, y: 0.03, z: (Math.floor(i / 2) - 0.5) * 0.08 }))),
  easel: (c = WOOD, a = 0xf6f3ea) => () => shopMesh([{ geo: B(0.025, 0.5, 0.025), color: c, x: -0.1, y: 0.25, rz: 0.15 }, { geo: B(0.025, 0.5, 0.025), color: c, x: 0.1, y: 0.25, rz: -0.15 }, { geo: B(0.025, 0.48, 0.025), color: c, y: 0.24, z: -0.12, rx: -0.3 },
    { geo: B(0.26, 0.02, 0.05), color: c, y: 0.18, z: 0.02 }, { geo: B(0.24, 0.2, 0.015), color: a, y: 0.3, z: 0.01, rx: -0.1 }]),
  guitar: (c = 0xc98d4a, a = 0x3a2a1c) => () => shopMesh([   // an acoustic (or electric) guitar on a little stand
    { geo: CY(0.17, 0.17, 0.09, 20), color: c, y: 0.2, rx: HALF }, { geo: CY(0.13, 0.13, 0.09, 20), color: c, y: 0.42, rx: HALF }, { geo: CY(0.04, 0.04, 0.092, 14), color: 0x17181b, y: 0.36, rx: HALF },
    { geo: B(0.05, 0.48, 0.03), color: a, y: 0.78 }, { geo: B(0.07, 0.12, 0.03), color: a, y: 1.06 }, { geo: B(0.06, 0.015, 0.02), color: 0x17181b, y: 0.17, z: 0.046 },
    { geo: B(0.22, 0.03, 0.12), color: 0x2b2d31, y: 0.015 },
  ]),
  ukulele: (c = 0xd9a560, a = 0x6e4a2f) => () => shopMesh([{ geo: CY(0.08, 0.08, 0.05, 18), color: c, y: 0.1, rx: HALF }, { geo: CY(0.065, 0.065, 0.05, 18), color: c, y: 0.2, rx: HALF }, { geo: CY(0.02, 0.02, 0.052, 12), color: 0x17181b, y: 0.17, rx: HALF },
    { geo: B(0.03, 0.22, 0.02), color: a, y: 0.36 }, { geo: B(0.04, 0.06, 0.02), color: a, y: 0.49 }]),
  ball: (c = 0x8a4a22, a = WHT, o = {}) => () => {             // football, basketball, soccer ball, baseball
    const r = o.r ?? 0.11, k = o.kind ?? 'round';
    const P = [{ geo: SPH(r, 14), color: c, y: r, sx: k === 'football' ? 1.55 : 1, sy: k === 'football' ? 0.95 : 1 }];
    if (k === 'football') { P.push({ geo: B(0.1, 0.008, 0.01), color: a, y: r * 1.92 }); for (let i = -2; i <= 2; i++) P.push({ geo: B(0.006, 0.006, 0.03), color: a, x: i * 0.018, y: r * 1.93 }); }
    else P.push({ geo: new THREE.TorusGeometry(r * 1.002, 0.004, 4, 28), color: a, y: r }, { geo: new THREE.TorusGeometry(r * 1.002, 0.004, 4, 28), color: a, y: r, ry: HALF });
    P.push({ geo: CY(r * 0.6, r * 0.7, 0.02, 16), color: 0x2b2d31, y: 0.01 });
    return shopMesh(P);
  },
  boots: (c = 0x6e4a2f, a = 0xc98d4a) => () => shopMesh([-1, 1].flatMap((s) => [
    { geo: B(0.08, 0.26, 0.09), color: c, x: s * 0.06, y: 0.16 }, { geo: B(0.082, 0.07, 0.24), color: c, x: s * 0.06, y: 0.045, z: 0.06 }, { geo: B(0.084, 0.03, 0.25), color: 0x2b1d12, x: s * 0.06, y: 0.012, z: 0.06 },
    { geo: B(0.083, 0.06, 0.092), color: a, x: s * 0.06, y: 0.22 },
  ])),
  bouquet: (c = 0xd4141e, a = 0x2e7d46, o = {}) => () => {    // flowers in a wrap
    const P = [{ geo: CY(0.07, 0.025, 0.22, 14), color: o.wrap ?? 0xf2efe6, y: 0.11 }];
    for (let i = 0; i < 9; i++) { const an = i * 2.4, rr = i ? 0.04 + (i % 3) * 0.015 : 0; P.push({ geo: SPH(0.028, 8), color: i % 4 === 3 ? (o.second ?? WHT) : c, x: Math.cos(an) * rr, y: 0.26 + (i % 2) * 0.02, z: Math.sin(an) * rr }); }
    for (let i = 0; i < 4; i++) P.push({ geo: B(0.03, 0.008, 0.07), color: a, x: Math.cos(i * 1.6) * 0.06, y: 0.21, z: Math.sin(i * 1.6) * 0.06, ry: i * 1.6 });
    return shopMesh(P);
  },
  pot: (c = 0x2e7d46, a = 0xc4683a, o = {}) => () => {        // a plant in a clay pot (a cactus, a sunflower, a bluebonnet)
    const P = [{ geo: CY(0.07, 0.05, 0.1, 16), color: a, y: 0.05 }, { geo: CY(0.075, 0.075, 0.02, 16), color: a, y: 0.1 }];
    if (o.kind === 'cactus') { P.push({ geo: CY(0.035, 0.04, 0.2, 12), color: c, y: 0.2 }, { geo: SPH(0.035, 8), color: c, y: 0.3 }, { geo: CY(0.018, 0.018, 0.07, 8), color: c, x: 0.05, y: 0.2, rz: -0.9 }, { geo: CY(0.018, 0.018, 0.08, 8), color: c, x: 0.07, y: 0.25 }, { geo: SPH(0.012, 6), color: 0xf2a6b6, y: 0.335 }); }
    else { P.push({ geo: CY(0.006, 0.006, 0.28, 6), color: 0x3f7d3a, y: 0.24 }, { geo: CY(0.06, 0.06, 0.012, 16), color: o.petal ?? 0xf2c12e, y: 0.38, rx: 1.2 }, { geo: CY(0.025, 0.025, 0.016, 12), color: 0x5a3a1c, y: 0.385, z: 0.006, rx: 1.2 }, { geo: B(0.06, 0.008, 0.03), color: 0x3f7d3a, x: 0.03, y: 0.22, rz: 0.4 }); }
    return shopMesh(P);
  },
  donut: (c = 0xc98d4a, a = 0xf2a6b6) => () => shopMesh([{ geo: new THREE.TorusGeometry(0.045, 0.022, 10, 18), color: c, y: 0.025, rx: HALF }, { geo: new THREE.TorusGeometry(0.045, 0.019, 10, 18), color: a, y: 0.034, rx: HALF, sz: 0.6 },
    { geo: B(0.14, 0.006, 0.14), color: 0xf2efe6, y: 0.003 }]),
  cupcake: (c = 0xf2a6b6, a = 0xc98d4a) => () => shopMesh([{ geo: CY(0.035, 0.026, 0.045, 14), color: a, y: 0.023 }, { geo: SPH(0.038, 10), color: c, y: 0.055, sy: 0.8 }, { geo: SPH(0.012, 6), color: 0xd4141e, y: 0.09 }]),
  lollipop: (c = 0xd4141e, a = WHT) => () => shopMesh([{ geo: CY(0.05, 0.05, 0.015, 20), color: c, y: 0.22, rx: HALF }, { geo: new THREE.TorusGeometry(0.03, 0.006, 6, 18), color: a, y: 0.22, z: 0.008 }, { geo: CY(0.004, 0.004, 0.18, 6), color: WHT, y: 0.1 },
    { geo: CY(0.03, 0.035, 0.02, 12), color: 0x2b2d31, y: 0.01 }]),
  jar: (c = 0xd4141e, a = 0xf2d23a) => () => {               // a jar of sweets
    const P = [{ geo: CY(0.06, 0.06, 0.16, 16), color: 0xdfe7ef, y: 0.08 }, { geo: CY(0.05, 0.05, 0.025, 16), color: 0xd4141e, y: 0.17 }];
    for (let i = 0; i < 10; i++) P.push({ geo: SPH(0.016, 6), color: [c, a, 0x2e9e4f, 0x1f78d1, 0xf28c1e][i % 5], x: Math.cos(i * 2.2) * 0.035, y: 0.025 + (i % 5) * 0.026, z: Math.sin(i * 2.2) * 0.035 });
    return shopMesh(P);
  },
  kite: (c = 0xd4141e, a = 0x1f78d1) => () => shopMesh([{ geo: B(0.3, 0.3, 0.006), color: c, y: 0.25, rz: Math.PI / 4 }, { geo: B(0.006, 0.42, 0.008), color: a, y: 0.25 }, { geo: B(0.42, 0.006, 0.008), color: a, y: 0.25 },
    { geo: B(0.12, 0.02, 0.06), color: 0x2b2d31, y: 0.01 }, { geo: B(0.01, 0.06, 0.01), color: 0x2b2d31, y: 0.05 }]),
  bat: (c = 0x2b2d31, a = 0xf2c12e) => () => shopMesh([     // a plush bat (the Congress Avenue Bridge bats), a friendly one
    { geo: SPH(0.06, 12), color: c, y: 0.07 }, { geo: SPH(0.045, 10), color: c, y: 0.15 }, ...[-1, 1].flatMap((s) => [{ geo: B(0.14, 0.08, 0.01), color: c, x: s * 0.11, y: 0.1, rz: s * 0.4 }, { geo: B(0.02, 0.04, 0.012), color: c, x: s * 0.025, y: 0.2, rz: s * 0.3 }, { geo: SPH(0.009, 6), color: a, x: s * 0.017, y: 0.16, z: 0.04 }]),
  ]),
  controller: (c = 0x17181b, a = 0xd4141e) => () => shopMesh([{ geo: B(0.15, 0.03, 0.08), color: c, y: 0.02 }, ...[-1, 1].map((s) => ({ geo: CY(0.03, 0.03, 0.032, 14), color: c, x: s * 0.07, y: 0.02, z: 0.02 })),
    { geo: CY(0.012, 0.012, 0.012, 10), color: 0x6e7177, x: -0.035, y: 0.04 }, { geo: CY(0.012, 0.012, 0.012, 10), color: 0x6e7177, x: 0.02, y: 0.04, z: 0.015 }, { geo: B(0.008, 0.006, 0.008), color: a, x: 0.05, y: 0.038 }, { geo: B(0.008, 0.006, 0.008), color: 0x2e9e4f, x: 0.06, y: 0.038, z: -0.01 }]),
  model: (c = 0x8a8f96, a = 0x17181b, o = {}) => () => {      // a little model train engine in a glass case (the hobby shop's)
    const P = [{ geo: B(0.3, 0.02, 0.1), color: 0x2b2d31, y: 0.01 }, { geo: B(0.008, 0.008, 0.3), color: 0x9aa1aa, x: -0.02, y: 0.025, rz: 0, ry: HALF }, { geo: B(0.008, 0.008, 0.3), color: 0x9aa1aa, x: 0.02, y: 0.025, ry: HALF }];
    P.push({ geo: B(0.24, 0.05, 0.05), color: c, y: 0.06 }, { geo: B(0.06, 0.06, 0.052), color: c, x: -0.08, y: 0.09 }, { geo: B(0.24, 0.012, 0.052), color: a, y: 0.035 });
    if (o.steam) P.push({ geo: CY(0.02, 0.02, 0.18, 12), color: c, x: 0.03, y: 0.07, rz: HALF }, { geo: CY(0.01, 0.012, 0.05, 8), color: BLK, x: 0.1, y: 0.11 });
    return shopMesh(P);
  },
};

// ------------------------------------------------------------------ the stores
const team = (n) => TEAMS.find((t) => t.name === n) || TEAMS[0];
const teamTee = (n) => { const t = team(n); const lum = ((t.c[0] >> 16) & 255) * 0.3 + ((t.c[0] >> 8) & 255) * 0.59 + (t.c[0] & 255) * 0.11; return printed(`${t.name} Team Tee`, '👕', 30, t.c[0], t.c[1], { title: t.name, sub: t.drivers.map((d) => d[1]).join(' · '), logo: true, logoColor: lum > 150 ? '#e10600' : '#ffffff' }, { sub: `${t.name} · 2026 team tee` }); };
const teamCap = (n) => { const t = team(n); return it(`${t.name} Team Cap`, '🧢', 22, 'f1cap', t.c[0], t.c[1], { sub: `${t.name} · 2026` }); };
const driverTee = (n, k) => { const t = team(n), d = t.drivers[k]; return printed(`${d[0]} No. ${d[2]} Tee`, '👕', 32, t.c[0], t.c[1], { title: String(d[2]), sub: d[0], logo: false }, { sub: `${t.name} · ${d[0]}` }); };

// the F1 art gallery's paintings and posters
const painting = (key, spec, price, emoji = '🖼️') => { PAINTINGS[key] = spec; return it(`${key} · Painting`, emoji, price, 'painting', spec.c ?? 0x6e4a2f, spec.a ?? 0xb08a3a, { o: { key, frame: spec.frame }, sub: spec.sub, hang: true }); };
const GALLERY_PAINTINGS = [
  ...['Papaya Racing', 'Rosso Racing', 'Blue Bull Racing', 'Silver Arrow', 'British Green', 'Blue Team', 'Luxury American', 'German Luxury'].map((n, i) => { const t = team(n); return painting(`${t.name} ${t.car} Flat Out`, { kind: 'car', c: t.c[0], a: t.c[1], helmet: t.helmet, num: t.drivers[0][2], sky: i % 2 ? ['#6aa6dc', '#dcebf6'] : ['#f6a35c', '#fbe0b0'], sub: `Oil on canvas · ${t.name} · ${t.drivers[0][0]}`, frame: i % 3 ? 0xb08a3a : 0x17181b }, 60 + (i % 3) * 20); }),
  painting('Senna in the Papaya Racing MP4/4', { kind: 'car', c: 0xf4f4f4, a: 0xe8351e, helmet: 0xf5d000, num: 12, sky: ['#7aa7d8', '#e6eef6'], sub: 'Oil on canvas · 1988 · Ayrton Senna' }, 120, '🏆'),
  painting('Champion Driver in the Rosso Racing F2004', { kind: 'car', c: 0xdc0000, a: 0xf4f4f4, helmet: 0xd40000, num: 1, sky: ['#f6a35c', '#fbe0b0'], sub: 'Oil on canvas · 2004 · Michael Champion Driver' }, 120, '🏆'),
  painting('Lauda in the Rosso Racing 312T', { kind: 'car', c: 0xdc0000, a: 0xf4f4f4, helmet: 0xd4141e, num: 12, sky: ['#8fb6d8', '#eef2f4'], sub: 'Oil on canvas · 1975 · Niki Lauda' }, 110, '🏆'),
  painting('TX Speedway Turn 1 at Sunset', { kind: 'scene', scene: 'cota', sky: ['#e8623c', '#fbd38a'], sub: 'Oil on canvas · Texas Speedway', frame: 0x17181b }, 90, '🌅'),
  painting('Austin from Lady Bird Lake', { kind: 'scene', scene: 'austin', sky: ['#5a4a8a', '#f6a35c'], sub: 'Oil on canvas · downtown Austin at dusk' }, 80, '🌆'),
];
const galleryPoster = (t) => {
  const key = `${t.name} ${t.car} · Austin Grand Prix`;
  POSTERS[key] = { kind: 'f1', c: [t.c[0], t.c[1], t.drivers[0][2], t.style ?? 0], helmet: t.helmet, bg: [hex(t.c[0] === 0xf4f4f4 || t.c[0] === 0xf2f2f2 ? t.c[1] : t.c[0]), '#1a1c22'], line: `UNITED STATES GRAND PRIX · AUSTIN · 2026`, foot: 'AUSTIN F1 ART GALLERY · 6TH STREET' };
  return it(key + ' Poster', '🏁', 15, 'poster', t.c[0], t.c[1], { sub: `Gallery poster · ${t.name} ${t.car}`, hang: true });
};
const GALLERY_POSTERS = TEAMS.map(galleryPoster);

export const AUSTIN_STORES = {
  racewear: { id: 'atx_racewear', name: 'FORMULA RACE WEAR', col: 0xe10600, fg: '#ffffff', clerk: 0x17181b,
    blurb: 'Team tees, driver tees and caps for every team on the 2026 grid.',
    items: [teamTee('Papaya Racing'), teamTee('Rosso Racing'), teamTee('Blue Bull Racing'), teamTee('Silver Arrow'), teamTee('British Green'), teamTee('Blue Team'), teamTee('Blue Pink Racing'), teamTee('German Luxury'), teamTee('Luxury American'),
      driverTee('Papaya Racing', 0), driverTee('Rosso Racing', 1), driverTee('Blue Bull Racing', 0), driverTee('Silver Arrow', 0),
      teamCap('Papaya Racing'), teamCap('Rosso Racing'), teamCap('Blue Bull Racing'), teamCap('Silver Arrow'), teamCap('Blue Team'), teamCap('American Racing'),
      it('Race Gloves', '🧤', 25, 'box', BLK, 0xe10600, { sub: 'Driver-style gloves' }), it('Lanyard & Pass Holder', '🪪', 6, 'card', 0xe10600, WHT)] },
  lemans: { id: 'atx_lemans', name: 'LE MANS DIECAST', col: 0x1c3d82, fg: '#ffffff', clerk: 0x1c3d82, blurb: SHOP_STREET.lemans.blurb, items: SHOP_STREET.lemans.items },
  arts: { id: 'atx_arts', name: 'ARTS & CRAFTS', col: 0x6a2f9e, fg: '#ffffff', clerk: 0xf28c1e,
    blurb: 'Paints, brushes, pencils, canvases, clay and yarn: everything to make your own art.',
    items: [it('Watercolour Paint Set', '🎨', 12, 'paintset', BLK, WHT), it('Paint Brushes (6)', '🖌️', 8, 'brushes'), it('Coloured Pencils (24)', '✏️', 9, 'pencils', 0x2e7d46, 0xf2d23a),
      it('Crayola Crayons (64)', '🖍️', 6, 'crayons', 0xf2d23a, 0x2e7d46), it('Blank Canvas', '🖼️', 10, 'canvas'), it('Table Easel', '🎨', 22, 'easel'), it('Sketchbook', '📓', 7, 'book', 0x17181b, 0xf2efe6),
      it('Modelling Clay (4 colours)', '🧱', 8, 'clay'), it('Yarn · Red', '🧶', 5, 'yarn', 0xd4141e), it('Yarn · Blue', '🧶', 5, 'yarn', 0x1f78d1), it('Glitter Glue', '✨', 4, 'bottle', 0xb06ad9, WHT),
      it('Bead Kit', '📿', 9, 'box', 0xf2a6b6, 0x6a2f9e), it('Acrylic Paints (12)', '🎨', 14, 'box', WHT, 0xd4141e), it('Origami Paper', '📄', 4, 'card', 0xf28c1e, 0x38bdf8)] },
  gallery: { id: 'atx_f1art', name: 'F1 ART GALLERY', col: 0x17181b, fg: '#f2c12e', clerk: 0x17181b,
    blurb: 'F1 paintings and posters for your walls at home. Put them on your display shelves.',
    items: [...GALLERY_PAINTINGS, ...GALLERY_POSTERS] },
  toys: { id: 'atx_toys', name: 'CONGRESS TOY CO.', col: 0xf2c12e, fg: '#17181b', clerk: 0x1f78d1, blurb: 'Plush animals, blocks, kites, RC cars and toy trains.',
    items: [it('Plush Longhorn', '🐂', 14, 'plush', 0xc98d4a, BLK), it('Plush Armadillo', '🧸', 12, 'plush', 0x9a8a7a, 0x3a3d42), it('Plush Bear', '🧸', 14, 'plush', 0x8a5a32, BLK), it('Building Blocks', '🧱', 18, 'toy', 0xd4141e, 0xf2c12e),
      it('RC Race Car', '🏎️', 35, 'car', 0xe10600, BLK), it('RC Monster Truck', '🚙', 40, 'car', 0x2e9e4f, BLK), it('Toy Jet', '✈️', 15, 'plane', WHT, 0x1f4d7a), it('Wind-Up Train', '🚂', 16, 'loco', 0xd4141e, BLK),
      it('Diamond Kite', '🪁', 12, 'kite', 0xd4141e, 0x1f78d1), it('Box Kite', '🪁', 15, 'kite', 0xf2c12e, 0x2e7d46), it('Board Game Night', '🎲', 20, 'box', 0x1f78d1, 0xf2c12e), it('Jigsaw · Texas Map (500)', '🧩', 12, 'box', 0xbf0a30, WHT)] },
  music: { id: 'atx_music', name: 'SIXTH STREET MUSIC', col: 0x2b2d31, fg: '#f2c12e', clerk: 0x6a2f5e, blurb: 'Austin is the live music capital: guitars, ukuleles, drumsticks and songbooks.',
    items: [it('Acoustic Guitar', '🎸', 120, 'guitar', 0xc98d4a, 0x3a2a1c), it('Electric Guitar · Red', '🎸', 180, 'guitar', 0xd4141e, 0xf2efe6), it('Electric Guitar · Sunburst', '🎸', 180, 'guitar', 0xd9811a, 0x3a2a1c),
      it('Ukulele', '🎶', 45, 'ukulele'), it('Harmonica', '🎵', 15, 'box', 0xc8ccd0, 0x2b2f36), it('Drumsticks', '🥁', 12, 'brushes', 0x2b2d31, 0xc98d4a), it('Guitar Picks (12)', '🎵', 4, 'card', 0xf28c1e, BLK),
      it('Beginner Songbook', '📖', 10, 'book', 0x6a2f5e, 0xf2c12e), it('Tambourine', '🪘', 18, 'bucket', 0xc98d4a, 0xd9b13b), it('Headphones', '🎧', 40, 'box', BLK, 0xd4141e)] },
  western: { id: 'atx_western', name: 'LONGHORN WESTERN WEAR', col: 0x6e4a2f, fg: '#f2e6c8', clerk: 0x8a5a32, blurb: 'Cowboy hats, boots, belts and bandanas.',
    items: [it('Cowboy Hat · Brown', '🤠', 30, 'cowboy', 0x8a5a32, BLK), it('Cowboy Hat · White', '🤠', 34, 'cowboy', 0xf2efe6, BLK), it('Cowboy Hat · Black', '🤠', 34, 'cowboy', 0x2b2d31, 0xd9b13b),
      it('Cowboy Boots · Tan', '👢', 90, 'boots', 0xc98d4a, 0x6e4a2f), it('Cowboy Boots · Black', '👢', 95, 'boots', 0x2b2d31, 0xd4141e), it('Kids\' Cowboy Boots', '👢', 60, 'boots', 0x8a5a32, 0xf2c12e),
      printed('Plaid Shirt', '👕', 28, 0xbf0a30, 0x17181b, {}), printed('Rodeo Tee', '👕', 22, 0xf2e6c8, 0x6e4a2f, { star: true, title: 'Rodeo', sub: 'Austin · Texas', ink: '#6e4a2f' }),
      it('Bandana · Red', '🧣', 6, 'flag', 0xd4141e, WHT), it('Belt Buckle · Texas Star', '⭐', 18, 'trophy', 0xc8ccd0, 0x6e4a2f)] },
  sports: { id: 'atx_sports', name: 'BURNT ORANGE SPORTS', col: 0xbf5700, fg: '#ffffff', clerk: 0xbf5700, blurb: 'Footballs, basketballs, soccer balls, jerseys and sneakers.',
    items: [it('Football', '🏈', 25, 'ball', 0x8a4a22, WHT, { o: { kind: 'football', r: 0.09 } }), it('Basketball', '🏀', 25, 'ball', 0xe0701e, 0x17181b, { o: { r: 0.12 } }), it('Soccer Ball', '⚽', 22, 'ball', WHT, 0x17181b, { o: { r: 0.11 } }),
      it('Baseball', '⚾', 8, 'ball', WHT, 0xd4141e, { o: { r: 0.037 } }), it('Volleyball', '🏐', 20, 'ball', 0xf2efe6, 0x1f78d1, { o: { r: 0.105 } }), printed('Burnt Orange Jersey', '👕', 40, 0xbf5700, WHT, { title: '1', sub: 'Austin' }),
      it('Burnt Orange Cap', '🧢', 18, 'cap', 0xbf5700, WHT), it('Running Sneakers · Orange', '👟', 55, 'sneakers', 0xbf5700, WHT), it('Sports Socks (2)', '🧦', 6, 'socks', WHT, 0xbf5700), it('Water Bottle', '🥤', 10, 'bottle', 0xbf5700, WHT)] },
  candy: { id: 'atx_candy', name: 'LONE STAR CANDY', col: 0xf2a6b6, fg: '#6a2f5e', clerk: 0xf2a6b6, blurb: 'Lollipops, gummy bears, jelly beans and chocolate.',
    items: [it('Giant Lollipop', '🍭', 3, 'lollipop', 0xd4141e, WHT), it('Rainbow Lollipop', '🍭', 3, 'lollipop', 0x6a2f9e, 0xf2c12e), it('Gummy Bears', '🐻', 4, 'bag', 0xf2c12e, 0xd4141e), it('Jelly Beans Jar', '🫙', 6, 'jar', 0xd4141e, 0xf2d23a),
      it('Sour Worms', '🍬', 4, 'bag', 0x2e9e4f, 0xf2c12e), it('Chocolate Bar', '🍫', 3, 'box', 0x5a3a1c, 0xc8102e), it('Pecan Pralines', '🍬', 5, 'box', 0xc98d4a, 0xf2efe6, { sub: 'A Texas treat' }), it('Cotton Candy', '🍡', 4, 'cone', 0xf2a6b6, 0x9fd8f2),
      it('Root Beer', '🥤', 2, 'can', 0x6e3a1c, 0xf2efe6), it('Candy Jar · Mixed', '🫙', 7, 'jar', 0x1f78d1, 0xf28c1e)] },
  bakery: { id: 'atx_bakery', name: 'CONGRESS AVE BAKERY', col: 0xc98d4a, fg: '#ffffff', clerk: 0xf2efe6, blurb: 'Donuts, kolaches, cupcakes, cookies and fresh bread.',
    items: [it('Glazed Donut', '🍩', 2, 'donut', 0xc98d4a, 0xf2e6c8), it('Pink Sprinkle Donut', '🍩', 3, 'donut', 0xc98d4a, 0xf2a6b6), it('Chocolate Donut', '🍩', 3, 'donut', 0xc98d4a, 0x5a3a1c), it('Kolache', '🥐', 3, 'donut', 0xd9a560, 0xd4141e, { sub: 'A Texas Czech pastry' }),
      it('Vanilla Cupcake', '🧁', 3, 'cupcake', 0xf2efe6, 0xc98d4a), it('Strawberry Cupcake', '🧁', 3, 'cupcake', 0xf2a6b6, 0xc98d4a), it('Chocolate Chip Cookies (6)', '🍪', 5, 'box', 0xc98d4a, 0xf2efe6), it('Fresh Bread Loaf', '🍞', 4, 'produce', 0xc98d4a, 0xf2d6a8, { o: { kind: 'bread' } }),
      it('Cinnamon Roll', '🥐', 4, 'donut', 0xd9a560, 0xf2efe6), it('Hot Chocolate', '☕', 3, 'mug', 0x5a3a1c, WHT)] },
  icecream: { id: 'atx_icecream', name: 'BARTON SPRINGS ICE CREAM', col: 0x38bdf8, fg: '#ffffff', clerk: 0xf2a6b6, blurb: 'Ice cream in a cone or a cup, the coldest thing in Austin.',
    items: [it('Vanilla Cone', '🍦', 4, 'cone', 0xf2e6c8), it('Chocolate Cone', '🍦', 4, 'cone', 0x5a3a1c), it('Strawberry Cone', '🍦', 4, 'cone', 0xf2a6b6), it('Mint Chip Cone', '🍦', 4, 'cone', 0xa8e6c8), it('Blue Bell Homemade Vanilla Cup', '🍨', 5, 'cup', 0xf2e6c8, WHT),
      it('Peach Cup', '🍨', 5, 'cup', 0xf6b38a, WHT), it('Banana Split', '🍨', 7, 'cup', 0xf2d23a, 0xd4141e), it('Milkshake', '🥤', 5, 'bottle', 0xf2a6b6, WHT)] },
  books: { id: 'atx_books', name: 'BOOKPEOPLE', col: 0x1f4d7a, fg: '#ffffff', clerk: 0x1f4d7a, blurb: 'Books about trains, racing, Texas, space and animals.',
    items: [it('Great Trains of America', '📘', 15, 'book', 0x7a1e18, 0xf2c12e), it('Formula 1: The 2026 Season', '📕', 18, 'book', 0xe10600, WHT), it('Texas: A Kid\'s Guide', '📗', 12, 'book', 0xbf0a30, WHT), it('Space: To the Moon and Back', '📘', 14, 'book', 0x1d2738, 0xf2932e),
      it('Big Book of Animals', '📙', 14, 'book', 0x2e7d46, 0xf2c12e), it('How Jets Fly', '📘', 12, 'book', 0x1f78d1, WHT), it('Le Mans: 24 Hours', '📕', 16, 'book', 0x1c3d82, WHT), it('Drawing Cars Step by Step', '📗', 10, 'book', 0x6a2f9e, 0xf2c12e),
      it('Bookmark · Austin', '🔖', 2, 'card', 0xbf5700, WHT), it('Reading Light', '💡', 9, 'box', WHT, 0xf2c12e)] },
  flowers: { id: 'atx_flowers', name: 'BLUEBONNET FLOWERS', col: 0x3a5bb8, fg: '#ffffff', clerk: 0x2e7d46, blurb: 'Bouquets, sunflowers, bluebonnets and little cactuses in pots.',
    items: [it('Red Roses', '🌹', 15, 'bouquet', 0xd4141e, 0x2e7d46), it('Sunflower Bouquet', '🌻', 12, 'bouquet', 0xf2c12e, 0x2e7d46, { o: { second: 0x5a3a1c } }), it('Bluebonnet Bunch', '💐', 10, 'bouquet', 0x3a5bb8, 0x2e7d46, { o: { second: WHT } }),
      it('Pink Tulips', '🌷', 12, 'bouquet', 0xf2a6b6, 0x2e7d46), it('Potted Cactus', '🌵', 8, 'pot', 0x3f7d3a, 0xc4683a, { o: { kind: 'cactus' } }), it('Potted Sunflower', '🌻', 10, 'pot', 0x3f7d3a, 0xc4683a, { o: { petal: 0xf2c12e } }),
      it('Potted Bluebonnet', '🪴', 10, 'pot', 0x3f7d3a, 0x8a5a32, { o: { petal: 0x3a5bb8 } }), it('Watering Can', '🚿', 9, 'bucket', 0x2e9e4f, 0xdfe2e6)] },
  souvenirs: { id: 'atx_souvenirs', name: 'KEEP AUSTIN WEIRD', col: 0xf28c1e, fg: '#17181b', clerk: 0x6a2f9e, blurb: 'Austin tees, mugs, flags and a plush Congress Avenue bat.',
    items: [printed('Keep Austin Weird Tee', '👕', 20, 0x6a2f9e, 0xf28c1e, { title: 'Keep Austin Weird', sub: 'Austin · Texas' }), printed('Austin Skyline Tee', '👕', 20, 0x1d2738, 0xf28c1e, { title: 'Austin', sub: 'Live music capital' }),
      it('Plush Congress Bat', '🦇', 12, 'bat'), it('Austin Mug', '☕', 10, 'mug', 0xbf5700, WHT), it('Texas Flag', '🚩', 8, 'flag', 0xbf0a30, WHT), it('Capitol Snow Globe', '🔮', 14, 'jar', 0xe9dcc5, 0x9fd8f2),
      it('Postcards (10)', '💌', 3, 'card', 0x38bdf8, 0xf28c1e), it('Guitar Magnet', '🎸', 3, 'card', 0xd4141e, WHT), it('Austin Cap', '🧢', 15, 'cap', 0x1d2738, 0xf28c1e)] },
  games: { id: 'atx_games', name: 'GAME ON AUSTIN', col: 0x2e9e4f, fg: '#ffffff', clerk: 0x17181b, blurb: 'Video games, controllers, board games and puzzles.',
    items: [it('Game Controller · Black', '🎮', 50, 'controller', BLK, 0xd4141e), it('Game Controller · White', '🎮', 50, 'controller', 0xf2efe6, 0x1f78d1), it('F1 Racing Game', '💿', 40, 'box', 0xe10600, BLK),
      it('Train Sim Game', '💿', 35, 'box', 0x1f4d7a, 0xf2c12e), it('Kart Racing Game', '💿', 40, 'box', 0xf2c12e, 0xd4141e), it('Chess Set', '♟️', 25, 'box', 0x6e4a2f, 0xf2efe6), it('Racing Board Game', '🎲', 22, 'box', 0x2e9e4f, WHT),
      it('Puzzle · F1 Grid (1000)', '🧩', 14, 'box', 0xe10600, 0x17181b), it('Rubik\'s Cube', '🟥', 10, 'toy', 0xd4141e, 0x1f78d1)] },
  hobby: { id: 'atx_hobby', name: 'AUSTIN MODEL TRAINS', col: 0x7a1e18, fg: '#f2c12e', clerk: 0x7a1e18, blurb: 'Model engines, track, little buildings and paint for your layout.',
    items: [it('HO Diesel · Santa Fe', '🚂', 45, 'model', 0xb22222, 0xc8ccd0), it('HO Diesel · Western Railroad', '🚂', 45, 'model', 0xf2c12e, 0xb22222), it('HO Steam Engine', '🚂', 55, 'model', 0x17181b, 0xb22222, { o: { steam: true } }),
      it('HO Track Pack', '🛤️', 18, 'box', 0x6e5236, 0x9aa1aa), it('Station Kit', '🏠', 20, 'box', 0xc98d4a, 0x2e7d46), it('Model Trees (12)', '🌳', 8, 'box', 0x2e7d46, 0x6e4a2f), it('Model Paint Set', '🎨', 10, 'paintset', 0x2b2d31, WHT),
      it('Model Railroading Book', '📘', 12, 'book', 0x7a1e18, 0xf2c12e)] },
  texas: { ...SHOP_STREET.texas, id: 'atx_texasdiecast' },
  animals: { ...SHOP_STREET.animals, id: 'atx_animaldiecast' },
  market: { ...SHOP_STREET.fresh, id: 'atx_market', name: 'SOUTH CONGRESS MARKET' },
};
// (a shared list keeps the Shop Street's ids, so the same model bought at either is the same thing in the backpack)
extendShop({ looks: LOOKS, stores: Object.values(AUSTIN_STORES) });

// Which store goes where: the four the owner asked for come first on 6th Street, then everything takes turns round town.
export const FIRST_ON_SIXTH = ['racewear', 'lemans', 'arts', 'gallery'];
export const ROTATION = ['toys', 'music', 'racewear', 'candy', 'western', 'gallery', 'books', 'bakery', 'lemans', 'sports', 'arts', 'icecream', 'souvenirs', 'flowers', 'games', 'hobby', 'texas', 'animals', 'market'];
