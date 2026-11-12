// nycity.js — fills New York in: before this the city was an empty slab with towers only round the rim.
// Called from newyork.js with the pocket's own measure (local x / z, metres from its centre).
//   Times Square   buildings on all four sides of the plaza, carrying big lit screens (the game's own made-up ads)
//   Midtown east   towers between the inner avenue and the ring road, either side of Grand Central
//   North row      a row of mid-rise blocks along the north edge
//   Park South     a row of low brick houses facing the park
//   Trees          real trees in the park and along the sidewalks
// Every lot was checked from above against the streets, the elevated lines and the landmarks.
import * as THREE from 'three';
import { buildTower, buildBlock } from './gfx/city.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { mulberry32 } from './util.js';

// [x, z, w, d, h, kind, style, crown]  kind: 't' tower, 'b' block
const LOTS = [
  // --- Times Square: west side (kept clear of Broadway, which runs at x = -42) ---
  [-62, 27, 16, 24, 62, 't', 'office', 'step'], [-62, 56, 16, 26, 88, 't', 'glass', 'slab'],
  // east side
  [54, 27, 26, 24, 78, 't', 'glass', 'flat'], [54, 57, 26, 26, 112, 't', 'office', 'step'], [54, 86, 26, 22, 58, 't', 'brick', 'flat'],
  // north and south ends: lower, so the plaza gets the sky
  [-16, 19, 30, 13, 26, 'b', 'brick'], [17, 19, 30, 13, 34, 'b', 'office'],
  [-16, 100, 30, 10, 30, 'b', 'office'], [17, 100, 30, 10, 24, 'b', 'brick'],
  // --- Midtown east ---
  [111, -62, 30, 30, 150, 't', 'glass', 'spire'], [111, -25, 30, 28, 96, 't', 'office', 'step'], [111, 5, 30, 20, 58, 't', 'brick', 'flat'],
  [100, 94, 26, 20, 74, 't', 'glass', 'slab'], [132, 94, 26, 20, 50, 't', 'office', 'flat'],
  // --- the north row ---
  ...[-160, -120, -80, -40, 0, 40, 80, 120, 160].map((x, i) => [x, -158, 30, 15, [38, 54, 30, 46, 62, 34, 50, 42, 58][i], i % 3 === 1 ? 't' : 'b', ['brick', 'office', 'brick'][i % 3], 'flat']),
  // --- Park South: brick houses facing the park ---
  ...[-66, -22, -2, 18, 38, 58].map((x, i) => [x, -11, 18, 13, [17, 20, 15, 22, 18, 16][i], 'b', 'brick']),
];

// big lit screens: [x, z, w, h, y (centre), facing (radians: the way the screen looks), ad index]
const SCREENS = [
  [-52.2, 27, 14, 9, 14, Math.PI / 2, 0], [-52.2, 27, 8, 16, 34, Math.PI / 2, 5], [-52.2, 56, 18, 12, 16, Math.PI / 2, 1], [-52.2, 56, 10, 20, 42, Math.PI / 2, 6],
  [39.2, 27, 16, 10, 15, -Math.PI / 2, 2], [39.2, 57, 20, 13, 17, -Math.PI / 2, 3], [39.2, 57, 9, 24, 46, -Math.PI / 2, 7], [39.2, 86, 16, 9, 13, -Math.PI / 2, 4],
  [-16, 25.8, 22, 9, 17, 0, 8], [17, 25.8, 22, 12, 22, 0, 9],
  [-16, 94.7, 20, 10, 18, Math.PI, 10], [17, 94.7, 22, 8, 15, Math.PI, 11],
];
const ADS = [
  ['BROADWAY', 'TONIGHT 8 PM', '#ff2d95', '#2a0a3a'], ['RIDE THE RAILS', 'TCNM RAILWAY', '#ffd23b', '#10224a'], ['LIVE!', 'THE BIG SHOW', '#3de0ff', '#06202c'],
  ['FLY SUNLINER', 'TEXAS  ·  NEW YORK', '#ffffff', '#e8731a'], ['HOT PIZZA', 'BY THE SLICE', '#fff2c0', '#b8121c'], ['★', 'STARLIGHT', '#ffffff', '#7c3aed'],
  ['NYC', 'THE CITY', '#ffee44', '#14161a'], ['JACK AIR', 'UP WE GO', '#ffffff', '#d93b2f'], ['TIMES SQ', 'CROSSROADS', '#ff6319', '#0b1020'],
  ['GRAND PRIX', 'SUNDAY · LIGHTS OUT', '#ffffff', '#0b5e45'], ['ICE CREAM', '31 KINDS', '#ff6fb5', '#fff4e4'], ['TOY TRAINS', 'ALL ABOARD', '#1d3f8f', '#f2c12e'],
];
const adTex = new Map();
function adTexture(i, w, h) {
  const key = i + '|' + (w > h ? 'w' : 't');
  if (adTex.has(key)) return adTex.get(key);
  const [big, small, fg, bg] = ADS[i % ADS.length], tall = h > w * 1.2;
  const c = document.createElement('canvas'); c.width = tall ? 256 : 512; c.height = tall ? 512 : 300;
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, bg); gr.addColorStop(1, '#000000'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t, size, y, weight = '900') => { g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(t).width > W - 44 && size > 14) { size -= 4; g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; } g.fillText(t, W / 2, y); };
  if (tall) { const words = big.split(' '); words.forEach((wd, k) => fit(wd, 96, H * 0.3 + (k - (words.length - 1) / 2) * 100)); fit(small, 30, H * 0.82, '700'); }
  else { fit(big, 120, H * 0.42); fit(small, 40, H * 0.8, '700'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  adTex.set(key, t);
  return t;
}

export function buildNyFill(root, { wx, wz, GY, addBlocker }) {
  const rng = mulberry32(8821);
  const tints = [0xd4e4f0, 0xf2e8d8, 0xe6eaee, 0xa9c2d6, 0xfff4e4, 0xcfdccf, 0xe9d2c4];
  LOTS.forEach(([lx, lz, w, d, h, kind, style, crown], i) => {
    const b = kind === 't'
      ? buildTower({ w, d, h, style, tint: tints[i % tints.length], variant: i % 3, crown: crown || 'flat', seed: 9100 + i })
      : buildBlock({ w, d, h, style, tint: tints[(i * 3) % tints.length], variant: i % 3, seed: 9100 + i });
    b.position.set(wx(lx), GY + 0.17, wz(lz));
    root.add(b);
    const pad = kind === 't' && h > 30 ? 1.6 : 0.3;                    // (towers stand on a wider base)
    addBlocker(wx(lx), wz(lz), 0, w / 2 + pad, d / 2 + pad, GY + h);
  });

  // the screens: lit all day and night, each on a dark frame
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6, metalness: 0.4 });
  for (const [lx, lz, w, h, y, face, ad] of SCREENS) {
    const g = new THREE.Group();
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.5), frameMat); g.add(fr);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: adTexture(ad, w, h), toneMapped: false })); sc.position.z = 0.27; g.add(sc);
    g.position.set(wx(lx), GY + y, wz(lz)); g.rotation.y = face;
    g.traverse((o) => { if (o.isMesh) o.userData.noCull = true; });
    root.add(g);
  }

  // trees: the park, and along the sidewalks
  const spots = [];
  const T = (lx, lz, sc) => spots.push([wx(lx), GY + 0.15, wz(lz), sc]);
  for (const [tx, tz] of [[-35, -15], [-28, 10], [-40, 5], [30, -18], [38, 8], [25, 18], [-10, -28], [-22, 22], [18, -28], [42, -5], [-42, -20], [-48, 24], [48, 22], [-5, 8], [12, -2], [-30, -30], [46, -30], [-50, -4]]) T(tx, -48 + tz, 1.1 + rng() * 0.6);   // (kept under the elevated line's deck)
  for (let x = -180; x <= 180; x += 20) T(x + 10, -145, 1.0 + rng() * 0.3);                 // in front of the north row
  for (let z = 14; z <= 104; z += 15) { T(-74, z, 0.95 + rng() * 0.3); T(71, z, 0.95 + rng() * 0.3); }   // the Times Square block
  for (let z = -78; z <= 14; z += 15.5) { T(92, z, 1.0 + rng() * 0.3); T(131, z, 1.0 + rng() * 0.3); }
  for (let x = -70; x <= 62; x += 20) if (Math.abs(x + 42) > 12) T(x + 10, -2.5, 0.9 + rng() * 0.25);
  const o = { height: 3.4, spread: 3.6, dark: 0x1f4a1c, light: 0x6da04a };
  root.add(treeField(spots, broadleafGeometry(77, o), broadleafGeometryLow(77, o), { chunk: 200, rng }));
  for (const [x, , z] of spots) addBlocker(x, z, 0, 0.35, 0.35, GY + 4);
}
