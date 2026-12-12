// gfx/stationkit.js — surfaces and fittings for modern underground and airport stations: real-size wall tiles, polished
// floors, the yellow tactile strip at the platform edge, ceiling slats, cladding panels; lit adverts, departure boards
// and clocks. Used by the Airport Subway (airisland.js) and meant for any metro station.
//
//   SURF.tile | terrazzo | tactile | slats | panel | concrete | granite   materials whose pictures repeat in metres
//   uvBoxes(list) -> BufferGeometry       list of { w, h, d, x, y, z, ry?, m: metres per repeat } boxes, merged,
//                                          with UVs laid on in metres (so a tile is the same size on every box)
//   addSurfaces(group, { tile: [...boxes], terrazzo: [...] })   one mesh per surface kind
//   lightbox(group, kind, w, h, x, y, z, ry)  a lit advert panel in a steel frame (kinds in ADS)
//   departureBoard(group, rows, w, x, y, z, ry, title)   a hanging lit board (rows: [[time, where, note]])
//   clock(group, r, x, y, z, ry)           a round station clock (one face)
// Everything here is family-friendly: the adverts are for places in the game.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/addons/utils/BufferGeometryUtils.js';

const cache = new Map();
function tex(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
const noise = (g, w, h, n, a, seed = 1) => {
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
};

// one picture = one repeat; `m` (metres per repeat) is given with each box list
const PICS = {
  // white glazed metro tiles, 300 x 150 mm, laid in a running bond: the picture is 1.2 m x 0.6 m
  tile: () => tex('tile', 512, 256, (g, w, h) => {
    g.fillStyle = '#b9bcbc'; g.fillRect(0, 0, w, h);
    const tw = w / 4, th = h / 4;
    for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) {
      const x = c * tw + (r % 2 ? tw / 2 : 0), y = r * th;
      const gr = g.createLinearGradient(x, y, x, y + th); gr.addColorStop(0, '#fbfbf9'); gr.addColorStop(0.5, '#f1f2ef'); gr.addColorStop(1, '#e2e4e1');
      g.fillStyle = gr; g.fillRect(x + 2, y + 2, tw - 4, th - 4);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 4, y + 4, tw - 8, 3);
    }
    noise(g, w, h, 900, 0.05, 3);
  }),
  // polished terrazzo in 600 mm squares: 1.2 m picture
  terrazzo: () => tex('terrazzo', 512, 512, (g, w, h) => {
    g.fillStyle = '#cfccc4'; g.fillRect(0, 0, w, h);
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2600; i++) { const c = ['#8f8b84', '#ece9e1', '#a9a49a', '#6f6c68', '#d9cdb4'][i % 5]; g.fillStyle = c; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 2.2, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(80,78,72,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w / 2 - 2, h / 2 - 2); g.strokeRect(w / 2 + 1, 1, w / 2 - 2, h / 2 - 2); g.strokeRect(1, h / 2 + 1, w / 2 - 2, h / 2 - 2); g.strokeRect(w / 2 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    const gl = g.createLinearGradient(0, 0, w, h); gl.addColorStop(0, 'rgba(255,255,255,0.10)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0.08)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
  }),
  // yellow tactile paving: domes on a 50 mm grid, 0.6 m picture
  tactile: () => tex('tactile', 256, 256, (g, w, h) => {
    g.fillStyle = '#e4b51c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const cx = (x + 0.5) * w / 12, cy = (y + 0.5) * h / 12, gr = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 8);
      gr.addColorStop(0, '#fbe27a'); gr.addColorStop(1, '#b98d0e'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
    }
  }),
  // a metal slat ceiling with a shadow gap every 0.1 m: 1.2 m picture
  slats: () => tex('slats', 256, 256, (g, w, h) => {
    g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { const x = i * w / 12; g.fillStyle = '#2c2d2f'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 5, 0, 2, h); }
  }),
  // white aluminium cladding panels, 1.5 m x 0.75 m: 3 m picture
  panel: () => tex('panel', 512, 256, (g, w, h) => {
    g.fillStyle = '#e6e6e2'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const x = c * w / 2, y = r * h / 2, gr = g.createLinearGradient(x, y, x + w / 2, y + h / 2);
      gr.addColorStop(0, '#f2f2ef'); gr.addColorStop(1, '#dcdcd7'); g.fillStyle = gr; g.fillRect(x + 3, y + 3, w / 2 - 6, h / 2 - 6);
    }
    noise(g, w, h, 500, 0.04, 5);
  }),
  // poured concrete with form-tie holes: 2.4 m picture
  concrete: () => tex('concrete', 512, 512, (g, w, h) => {
    g.fillStyle = '#8d8b86'; g.fillRect(0, 0, w, h);
    noise(g, w, h, 9000, 0.12, 9);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { g.fillStyle = '#5d5b57'; g.beginPath(); g.arc(x * w, y * h, 5, 0, 7); g.fill(); }
  }),
  // dark granite for platform edges and skirtings: 1 m picture
  granite: () => tex('granite', 256, 256, (g, w, h) => {
    g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, h);
    let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2400; i++) { g.fillStyle = ['#55585e', '#24262a', '#6b6e74', '#2f3034'][i % 4]; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  }),
};
const mats = new Map();
const ROUGH = { tile: 0.25, terrazzo: 0.3, tactile: 0.7, slats: 0.5, panel: 0.45, concrete: 0.95, granite: 0.35 };
export const SURF = new Proxy({}, {
  get(_, kind) {
    if (!mats.has(kind)) {
      const m = new THREE.MeshStandardMaterial({ map: PICS[kind](), roughness: ROUGH[kind], metalness: kind === 'slats' ? 0.3 : 0 });
      m.envMapIntensity = kind === 'terrazzo' || kind === 'tile' ? 0.9 : 0.5;
      mats.set(kind, m);
    }
    return mats.get(kind);
  },
});
const REPEAT = { tile: 1.2, terrazzo: 1.2, tactile: 0.6, slats: 1.2, panel: 3.0, concrete: 2.4, granite: 1.0 };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
// boxes with UVs in metres: each face takes the two axes it lies along (after the box's own turn)
export function uvBoxes(list, m = 1) {
  const geos = [];
  for (const b of list) {
    const g = new THREE.BoxGeometry(b.w, b.h, b.d).toNonIndexed();
    _e.set(b.rx || 0, b.ry || 0, b.rz || 0); _q.setFromEuler(_e); _v.set(b.x || 0, b.y || 0, b.z || 0);
    g.applyMatrix4(_m.compose(_v, _q, _s));
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, mm = b.m || m;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / mm, p.getZ(i) / mm);
      else if (ax >= az) uv.setXY(i, p.getZ(i) / mm, p.getY(i) / mm);
      else uv.setXY(i, p.getX(i) / mm, p.getY(i) / mm);
    }
    geos.push(g);
  }
  return geos.length ? mergeGeometries(geos) : null;
}
export function addSurfaces(group, lists, shadow = true) {
  for (const kind in lists) {
    if (!lists[kind].length) continue;
    const mesh = new THREE.Mesh(uvBoxes(lists[kind], REPEAT[kind]), SURF[kind]);
    mesh.receiveShadow = shadow; mesh.castShadow = shadow && kind !== 'tactile';
    group.add(mesh);
  }
}

// ---- lit adverts: posters for places in the game (drawn, no photographs) ----
const ADS = {
  cota: { bg: ['#0b1f3a', '#1d4f91'], title: 'RACE WEEKEND AT TX Speedway', sub: 'Ride the Observation Tower · Fan Zone · Sim Centre', art: 'car' },
  ds: { bg: ['#2b3a2a', '#6c8b57'], title: 'DURANGO & SILVERTON', sub: 'All aboard the steam train through the canyon', art: 'steam' },
  ferry: { bg: ['#0a4f7a', '#58b9e6'], title: 'THE ISLAND PELICAN', sub: 'The ferry to the airport · every few minutes', art: 'boat' },
  gabico: { bg: ['#6b6f75', '#c8cdd2'], title: 'GABICO ICE CREAM', sub: 'Two scoops for the road · TX Speedway paddock', art: 'cone' },
  fly: { bg: ['#0e2e4f', '#7fd0f5'], title: 'GALVESTON ISLAND INTERNATIONAL', sub: 'Fly anywhere · book on your phone', art: 'plane' },
  metro: { bg: ['#14202c', '#3d6c8f'], title: 'AUSTIN METRO', sub: 'Seven stations under the city · fully automatic', art: 'train' },
};
function drawArt(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round';
  if (kind === 'car') {          // a race car from the side
    g.fillStyle = '#e8eef4'; g.beginPath(); g.moveTo(-90, 10); g.lineTo(-60, -6); g.lineTo(-10, -10); g.lineTo(10, -24); g.lineTo(30, -24); g.lineTo(40, -10); g.lineTo(95, -4); g.lineTo(95, 10); g.closePath(); g.fill();
    g.fillStyle = '#c8102e'; g.fillRect(-92, -20, 14, 26); g.fillRect(84, -10, 14, 18);
    g.fillStyle = '#111'; for (const wx of [-55, 62]) { g.beginPath(); g.arc(wx, 12, 15, 0, 7); g.fill(); }
  } else if (kind === 'steam') { // a steam engine and a puff
    g.fillStyle = '#111'; g.fillRect(-70, -26, 90, 34); g.fillRect(20, -46, 40, 54); g.fillRect(-60, -48, 14, 22);
    g.fillStyle = '#c9a227'; g.fillRect(-70, -8, 90, 4);
    for (const wx of [-45, -15, 15, 45]) { g.fillStyle = '#7a1414'; g.beginPath(); g.arc(wx, 16, 13, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.8)'; for (const [cx, cy, r] of [[-53, -60, 12], [-40, -78, 16], [-20, -92, 20]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
  } else if (kind === 'boat') {
    g.fillStyle = '#f2f1ec'; g.beginPath(); g.moveTo(-90, 0); g.lineTo(90, 0); g.lineTo(76, 22); g.lineTo(-76, 22); g.closePath(); g.fill();
    g.fillRect(-50, -24, 100, 24); g.fillStyle = '#16324f'; for (let i = 0; i < 6; i++) g.fillRect(-44 + i * 16, -18, 10, 10);
    g.fillStyle = '#c8102e'; g.fillRect(-90, 14, 180, 5);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * 40, 40, 18, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  } else if (kind === 'cone') {
    g.fillStyle = '#d9a35b'; g.beginPath(); g.moveTo(-26, -6); g.lineTo(26, -6); g.lineTo(0, 60); g.closePath(); g.fill();
    g.fillStyle = '#f3e7c9'; g.beginPath(); g.arc(-13, -18, 22, 0, 7); g.fill(); g.fillStyle = '#c8102e'; g.beginPath(); g.arc(13, -30, 22, 0, 7); g.fill();
  } else if (kind === 'plane') {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, 92, 12, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-10, 0); g.lineTo(-40, 48); g.lineTo(-22, 48); g.lineTo(26, 2); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-70, -4); g.lineTo(-90, -40); g.lineTo(-78, -40); g.lineTo(-52, -6); g.closePath(); g.fill();
    g.fillStyle = '#7fd0f5'; g.fillRect(-60, -3, 120, 4);
  } else if (kind === 'train') {
    g.fillStyle = '#eef1f4'; g.beginPath(); g.moveTo(-90, 18); g.lineTo(-90, -22); g.lineTo(70, -22); g.quadraticCurveTo(94, -18, 96, 18); g.closePath(); g.fill();
    g.fillStyle = '#7fd4ff'; g.fillRect(-90, 4, 186, 6); g.fillStyle = '#1b2733'; for (let i = 0; i < 6; i++) g.fillRect(-80 + i * 26, -14, 18, 12); g.fillRect(74, -14, 14, 12);
  }
  g.restore();
}
const adMats = new Map();
function adMaterial(kind) {
  if (adMats.has(kind)) return adMats.get(kind);
  const a = ADS[kind], W = 512, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a.bg[0]); gr.addColorStop(1, a.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(W * 0.5, H * 0.42, 210, 0, 7); g.fill();
  drawArt(g, a.art, W / 2, H * 0.42, 2.1);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = a.title.split(' '), lines = []; let cur = '';
  g.font = 'bold 54px Helvetica, Arial, sans-serif';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > W - 60 && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  lines.forEach((l, i) => g.fillText(l, W / 2, 90 + i * 60));
  g.font = '26px Helvetica, Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.92)';
  const sw = a.sub.split(' · '); sw.forEach((l, i) => g.fillText(l, W / 2, H - 120 + i * 34));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe8e8e8 });
  adMats.set(kind, m);
  return m;
}
const FRAME_MAT = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.75, roughness: 0.3 });
const BACK_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 });
// a lit poster in a slim steel case; (x, y, z) is the middle of its face, ry turns it (face looks along +z before turning)
export function lightbox(group, kind, w, h, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.1), FRAME_MAT); box.position.z = -0.05;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), adMaterial(kind)); face.position.z = 0.002;
  g.add(box, face); group.add(g);
  return g;
}
export const AD_KINDS = Object.keys(ADS);

// ---- a hanging departure board ----
export function departureBoard(group, rows, w, x, y, z, ry = 0, title = 'DEPARTURES') {
  const h = 0.28 + rows.length * 0.24, W = 1024, H = Math.round(W * h / w);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#06080b'; g.fillRect(0, 0, W, H);
  const k = H / h;
  g.fillStyle = '#16324f'; g.fillRect(0, 0, W, 0.24 * k);
  g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(0.12 * k)}px Helvetica, Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(title, 0.2 * k, 0.12 * k, W - 0.4 * k);
  rows.forEach(([t, where, note], i) => {
    const yy = 0.28 * k + (i + 0.5) * 0.24 * k;
    g.font = `bold ${Math.round(0.115 * k)}px "Courier New", monospace`; g.fillStyle = '#ffb21e'; g.textAlign = 'left';
    g.fillText(t, 0.2 * k, yy); g.fillText(where, 0.92 * k, yy);
    g.textAlign = 'right'; g.fillStyle = note === 'BOARDING' ? '#7cf29a' : '#ffb21e'; g.fillText(note, W - 0.2 * k, yy);
  });
  g.fillStyle = 'rgba(0,0,0,0.35)'; for (let xx = 0; xx < W; xx += 3) g.fillRect(xx, 0.24 * k, 1, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.y = ry;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.14), BACK_MAT);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  const back = face.clone(); face.position.z = 0.072; back.position.z = -0.072; back.rotation.y = Math.PI;
  b.add(box, face, back);
  for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), FRAME_MAT); rod.position.set(s * w * 0.4, h / 2 + 0.35, 0); b.add(rod); }
  group.add(b);
  return b;
}

// ---- a round station clock (shows 10:10, the way clocks are photographed) ----
let clockMat = null;
export function clock(group, r, x, y, z, ry = 0) {
  if (!clockMat) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#fbfbf8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.fillStyle = '#16191d'; for (let i = 0; i < 60; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 30); g.fillRect(-(i % 5 ? 1.5 : 4), -118, i % 5 ? 3 : 8, i % 5 ? 10 : 26); g.restore(); }
    const hand = (a, l, w, col) => { g.save(); g.translate(128, 128); g.rotate(a); g.fillStyle = col; g.fillRect(-w / 2, -l, w, l + 14); g.restore(); };
    hand((10 + 10 / 60) / 12 * Math.PI * 2, 66, 9, '#16191d'); hand(10 / 60 * Math.PI * 2, 100, 6, '#16191d'); hand(0.6, 104, 2.5, '#c8102e');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    clockMat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xeeeeee });
  }
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.08, 32), FRAME_MAT); rim.rotation.x = Math.PI / 2;
  const f = new THREE.Mesh(new THREE.CircleGeometry(r, 32), clockMat); f.position.z = 0.041;
  const f2 = f.clone(); f2.position.z = -0.041; f2.rotation.y = Math.PI;
  g.add(rim, f, f2); group.add(g);
  return g;
}
