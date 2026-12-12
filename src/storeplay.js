// storeplay.js — what you do with the things you buy: look at them up close, wear them, see them in the backpack, and
// the posters with real pictures on them.
//
//   initSnapshot(renderer, scene)    once, at start: pictures of 3D things are drawn with the game's own renderer
//   snapshot(obj, w, h, view)        a picture of a 3D thing as a canvas (transparent background), framed to fit
//   itemPicture(id, make)            a 160 px picture of an item (cached) as a data URL, for the backpack
//   posterTexture(item)              the poster's picture (a CanvasTexture: a painted placeholder at once, the real
//                                    picture of the train / car / plane drawn in as soon as it can be)
//   pumpPictures()                   call once a frame: draws one waiting poster picture
//   createInspector(api)             X with something in your hand: hold it up in front of you and turn it round
//   WEAR                             which looks can be worn, and as what
//   shirtPrintCanvas(item)           the print on the front of a bought shirt
import * as THREE from 'three';
import { buildF1Car } from './gfx/f1car.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { mergeParts, PART_MAT } from './util.js';

let R = null, mainScene = null;
const snapScene = new THREE.Scene();
{
  snapScene.add(new THREE.HemisphereLight(0xf4f8ff, 0x5a5048, 1.2));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 5, 4); snapScene.add(d);
  const d2 = new THREE.DirectionalLight(0xbfd6ff, 0.8); d2.position.set(-4, 2, -3); snapScene.add(d2);
}
let trainMake = null;
export function initSnapshot(renderer, scene, opts = {}) { R = renderer; mainScene = scene; if (opts.trainMake) trainMake = opts.trainMake; }

// view: { yaw (around), pitch (down), fill (how much of the frame the thing fills) }
export function snapshot(obj, w, h, view = {}) {
  if (!R) return null;
  const yaw = view.yaw ?? 0.7, pitch = view.pitch ?? 0.28, fill = view.fill ?? 0.86;
  const holder = new THREE.Group(); holder.add(obj); snapScene.add(holder);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), sph = box.getBoundingSphere(new THREE.Sphere());
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.01, 1000);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  // fit: try the bounding box's corners so long things (a train, a jet) fill the frame instead of their bounding sphere
  cam.position.copy(c).addScaledVector(dir, 10); cam.lookAt(c); cam.updateMatrixWorld(true);
  const view2 = new THREE.Matrix4().copy(cam.matrixWorldInverse);
  let mx = 0, my = 0, mz = 1e9;
  for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(view2); mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); mz = Math.min(mz, -p.z); }
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), need = Math.max(my / (t * fill), mx / (t * cam.aspect * fill));
  cam.position.copy(c).addScaledVector(dir, Math.max(need + (10 - mz), sph.radius * 1.05)); cam.near = Math.max(0.005, sph.radius * 0.02); cam.far = sph.radius * 40 + 50; cam.lookAt(c); cam.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const prevT = R.getRenderTarget(), prevC = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha(), prevEnv = snapScene.environment, prevSh = R.shadowMap.enabled;
  snapScene.environment = mainScene ? mainScene.environment : null;
  R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(snapScene, cam);
  const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, px);
  R.setRenderTarget(prevT); R.setClearColor(prevC, prevA); snapScene.environment = prevEnv; R.shadowMap.enabled = prevSh;
  rt.dispose(); snapScene.remove(holder);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // (the picture comes out upside down)
  g.putImageData(img, 0, 0);
  return cv;
}
const disposeTree = (o) => o.traverse((m) => { if (m.geometry && m.geometry !== undefined) m.geometry.dispose(); });

const pics = new Map();
export function itemPicture(id, make) {
  if (pics.has(id)) return pics.get(id);
  if (!R || !make) return null;
  let url = null;
  try { const o = make(); if (o) { const cv = snapshot(o, 160, 160, { yaw: 0.8, pitch: 0.35 }); url = cv && cv.toDataURL('image/png'); disposeTree(o); } } catch (e) { url = null; }
  pics.set(id, url);
  return url;
}

// ------------------------------------------------------------------ posters
// What each poster in the Poster Gallery shows. kind: train (a roster id), f1 [base, accent, number], jet [type, livery],
// car [type, colour], skyline (drawn, no model). bg: the poster's colours.
const LIV = (body, cheat) => ({ body, belly: 0xc9ccd2, cheat, tail: cheat, label: '', emblem: '', fg: '#ffffff' });
export const POSTERS = {
  'Big Boy': { kind: 'train', id: 'bigboy', cars: 2, bg: ['#2a2f36', '#c96a2b'], line: 'UNION PACIFIC 4000 CLASS · 1941' },
  'Super Chief': { kind: 'train', id: 'chief', cars: 1, bg: ['#7a1e18', '#f2c12e'], line: 'SANTA FE · CHICAGO TO LOS ANGELES' },
  'Daylight': { kind: 'train', id: 'daylight', cars: 1, bg: ['#c4471f', '#f6c46a'], line: 'THE MOST BEAUTIFUL TRAIN IN THE WORLD' },
  'Texas Eagle': { kind: 'train', id: 'eagle', cars: 1, bg: ['#14315e', '#8fb6e0'], line: 'CHICAGO · ST. LOUIS · SAN ANTONIO' },
  'Durango & Silverton': { kind: 'train', id: 'durango', cars: 2, bg: ['#3b2a1c', '#d9a520'], line: 'NARROW GAUGE THROUGH THE SAN JUANS' },
  'Lone Star Bullet': { kind: 'train', id: 'bullet', cars: 1, bg: ['#1d2738', '#c9ced4'], line: 'HOUSTON TO DALLAS IN NINETY MINUTES' },
  'Rosso Racing F1 Car': { kind: 'f1', c: [0xdc0000, 0xfff200, 16, 0], bg: ['#5c0000', '#ff3b30'], line: 'racing team · home base' },
  'Papaya Racing F1 Car': { kind: 'f1', c: [0xff8000, 0x17181b, 4, 1], bg: ['#4a2400', '#ff9a3c'], line: 'PAPAYA · WOKING' },
  'T Racing F1 Car': { kind: 'f1', c: [0xc4c9cf, 0xd4141e, 16, 2], bg: ['#2a2d31', '#d4141e'], line: 'HOUSTON\'S OWN TEAM' },
  'Silver Arrow F1 Car': { kind: 'f1', c: [0xc8ccd0, 0x00a19b, 63, 1], bg: ['#0b2b2a', '#00a19b'], line: 'SILVER ARROWS · BRACKLEY' },
  'Blue Bull Racing F1 Car': { kind: 'f1', c: [0x1e2a5a, 0xdb0a40, 1, 2], bg: ['#0c1430', '#db0a40'], line: 'MILTON KEYNES' },
  'Jumbo Jet': { kind: 'jet', type: 'Jumbo', liv: LIV(0xf6f7f9, 0x1f78d1), bg: ['#0e3a66', '#9fd0f4'], line: 'QUEEN OF THE SKIES' },
  'Widebody Jet': { kind: 'jet', type: 'Widebody', liv: LIV(0xf2efe6, 0x1f4d7a), bg: ['#13263c', '#f2932e'], line: 'TCNM AIRWAYS · NONSTOP' },
  'Volt Motors Roadster': { kind: 'car', type: 'roadster', color: 0xc8161c, bg: ['#1a1a1d', '#c8161c'], line: '0 TO 60 IN UNDER 2 SECONDS' },
  'Volt Motors Cybertruck': { kind: 'car', type: 'angular', color: 0xb9bdc3, bg: ['#22262c', '#9aa1aa'], line: 'STAINLESS STEEL' },
  'Volt Motors Model S': { kind: 'car', type: 'electric', color: 0x17181b, bg: ['#30343a', '#e8e8e8'], line: 'ELECTRIC SEDAN' },
  'Driverless Taxi': { kind: 'car', type: 'electric', color: 0xe9e9e6, lidar: true, bg: ['#0b3b38', '#20a090'], line: 'NOBODY AT THE WHEEL · AUSTIN' },
  'Driverless Shuttle': { kind: 'car', type: 'van', color: 0xf4f4f4, lidar: true, bg: ['#123247', '#5ec8e8'], line: 'ROBOTAXI FOR SIX' },
  'Austin Skyline': { kind: 'skyline', bg: ['#2a1645', '#f2932e'], line: 'THE CAPITAL OF TEXAS' },
};
const posterCache = new Map(), waiting = [];
function posterModel(p) {
  if (p.kind === 'train' && trainMake) {
    const cars = trainMake(p.id); if (!cars || !cars.length) return null;
    const g = new THREE.Group(); let z = 0;
    for (const car of cars.slice(0, p.cars || 2)) { car.group.position.z = z - car.length / 2; g.add(car.group); z -= car.length + 0.6; }
    return g;
  }
  if (p.kind === 'f1') return buildF1Car({ base: p.c[0], accent: p.c[1], number: p.c[2], style: p.c[3], wheels: 'fixed', helmet: p.helmet ?? 0xf2c12e, model: p.model || null });
  if (p.kind === 'wing') return frontWingOf(buildF1Car({ base: p.c[0], accent: p.c[1], number: p.c[2], style: p.c[3], wheels: false, helmet: p.helmet ?? 0xf2c12e, model: p.model || null }));
  if (p.kind === 'jet') { const t = JET_TYPES.find((j) => j.typeName === p.type) || JET_TYPES[0]; return buildJetliner(t.spec, p.liv); }
  if (p.kind === 'car') {
    const car = buildRoadCar({ type: p.type, color: p.color, static: true });
    if (p.lidar) { const g = new THREE.Group(); g.add(car); const box = new THREE.Box3().setFromObject(car); g.add(new THREE.Mesh(mergeParts([{ geo: new THREE.CylinderGeometry(0.16, 0.18, 0.2, 20), color: 0x1b1d21, y: box.max.y + 0.1 }, { geo: new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), color: 0x3a3f46, y: box.max.y + 0.24 }, { geo: new THREE.BoxGeometry(0.06, 0.08, 0.06), color: 0x1b1d21, x: 0.85, y: box.max.y - 0.3, z: 1.2 }, { geo: new THREE.BoxGeometry(0.06, 0.08, 0.06), color: 0x1b1d21, x: -0.85, y: box.max.y - 0.3, z: 1.2 }]), PART_MAT)); return g; }
    return car;
  }
  return null;
}
// the front wing and nose tip of a car, cut out of the car itself (every triangle ahead of the front wheels), for the
// front-wing replica posters: the wing is the car's own wing, in its own paint
function frontWingOf(car) {
  car.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(car), zCut = box.max.z - (box.max.z - box.min.z) * 0.2, out = new THREE.Group();
  car.traverse((m) => {
    if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
    const pos = g.attributes.position, keep = [];
    for (let t = 0; t < pos.count; t += 3) if (Math.min(pos.getZ(t), pos.getZ(t + 1), pos.getZ(t + 2)) > zCut) keep.push(t);
    if (!keep.length) { g.dispose(); return; }
    const ng = new THREE.BufferGeometry();
    for (const [nm, at] of Object.entries(g.attributes)) {
      const arr = new at.array.constructor(keep.length * 3 * at.itemSize); let o = 0;
      for (const t of keep) for (let v = 0; v < 3; v++) for (let c = 0; c < at.itemSize; c++) arr[o++] = at.array[(t + v) * at.itemSize + c];
      ng.setAttribute(nm, new THREE.BufferAttribute(arr, at.itemSize));
    }
    g.dispose(); out.add(new THREE.Mesh(ng, m.material));
  });
  car.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
  return out;
}
function paintPoster(g, w, h, name, p, pic) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, p.bg[0]); bg.addColorStop(1, p.bg[1]);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(w / 2, h * 0.42, 60 + i * 38, 0, Math.PI * 2); g.lineWidth = 14; g.strokeStyle = 'rgba(255,255,255,.04)'; g.stroke(); }
  if (p.kind === 'skyline') {
    g.fillStyle = 'rgba(255,230,180,.9)'; g.beginPath(); g.arc(w * 0.68, h * 0.3, 70, 0, Math.PI * 2); g.fill();
    const r = (i) => (Math.sin(i * 12.9898) * 43758.5453) % 1;
    g.fillStyle = '#1c1230';
    for (let i = 0; i < 26; i++) { const x = i * w / 26, bw = w / 26 + 2, bh = 80 + Math.abs(r(i)) * 260 + (i === 12 ? 150 : 0); g.fillRect(x, h * 0.72 - bh, bw, bh); }
    g.beginPath(); g.moveTo(w * 0.44, h * 0.72 - 240); g.lineTo(w * 0.47, h * 0.72 - 340); g.lineTo(w * 0.5, h * 0.72 - 240); g.fill();           // the capitol dome and a spire
    g.beginPath(); g.arc(w * 0.3, h * 0.72 - 120, 46, Math.PI, 0); g.fill(); g.fillRect(w * 0.3 - 4, h * 0.72 - 200, 8, 50);
    g.fillStyle = 'rgba(255,220,120,.85)'; for (let i = 0; i < 260; i++) { const x = Math.abs(r(i + 99)) * w, y = h * 0.72 - Math.abs(r(i + 7)) * 280; g.fillRect(x, y, 3, 4); }
    g.fillStyle = '#120a20'; g.fillRect(0, h * 0.72, w, h * 0.28);
  } else if (pic) {
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30; g.shadowOffsetY = 16; g.drawImage(pic, 0, h * 0.1, w, w * 0.82); g.restore();
  } else {
    g.fillStyle = 'rgba(255,255,255,.18)'; g.font = `${w * 0.4}px "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText({ train: '🚂', f1: '🏎️', wing: '🏎️', jet: '✈️', car: '🚗' }[p.kind] || '★', w / 2, h * 0.42);
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h * 0.74, w, h * 0.26);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const title = name.toUpperCase(); let fs = 64; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(title).width > w * 0.88 && fs > 24) { fs -= 2; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; }
  g.fillText(title, w / 2, h * 0.84);
  g.font = '600 22px "Segoe UI", Verdana, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(p.line, w / 2, h * 0.9);
  g.font = '700 15px "Segoe UI", Verdana, sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(p.foot || 'TCNM RAILWAY · POSTER GALLERY', w / 2, h * 0.96);
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
}
// item: a shop item whose name is "<subject> Poster"
export function posterTexture(name) {
  const key = name.replace(/ Poster$/, '');
  if (posterCache.has(key)) return posterCache.get(key);
  const p = POSTERS[key] || { kind: 'skyline', bg: ['#333', '#777'], line: '' };
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 768;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  posterCache.set(key, t);
  if (p.kind === 'photo' && p.url) {
    const img = new Image();
    img.onload = () => {
      const g = cv.getContext('2d');
      g.fillStyle = p.bg ? p.bg[0] : '#111'; g.fillRect(0, 0, 512, 768);
      // draw image covering most of the canvas, preserving aspect
      const iw = img.width, ih = img.height;
      const scale = Math.min(512 / iw, 560 / ih);
      const dw = iw * scale, dh = ih * scale;
      g.drawImage(img, (512 - dw) / 2, 40, dw, dh);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 600, 512, 168);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 36px "Segoe UI", Verdana, sans-serif';
      g.fillText(key.toUpperCase(), 256, 650);
      g.font = '600 20px "Segoe UI", Verdana, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillText(p.line || '', 256, 690);
      g.font = '700 14px "Segoe UI", Verdana, sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillText(p.foot || 'TX Speedway · ARTWORK', 256, 730);
      t.needsUpdate = true;
    };
    img.src = p.url;
  } else {
    paintPoster(cv.getContext('2d'), 512, 768, key, p, null);
    if (p.kind !== 'skyline') waiting.push({ key, p, t, cv });
  }
  return t;
}
// Drawing a picture builds a whole model, renders it and reads the pixels back: a stutter of its own. Posters, Brick Blocks
// box art and airport ads share this slot, so at most one picture is drawn every PIC_GAP ms, not one every frame.
const PIC_GAP = 250;
let picLast = -1e9;
export function pictureSlot() {
  const n = performance.now();
  if (n - picLast < PIC_GAP) return false;
  picLast = n; return true;
}
export function pumpPictures() {
  if (!R || !waiting.length || !pictureSlot()) return;
  const job = waiting.shift();
  try {
    const m = posterModel(job.p); if (!m) return;
    const pic = snapshot(m, 512, 420, job.p.view || { yaw: job.p.kind === 'jet' ? 2.3 : job.p.kind === 'train' ? 2.5 : job.p.kind === 'wing' ? 0.55 : 0.75, pitch: job.p.kind === 'jet' ? 0.12 : job.p.kind === 'wing' ? 0.32 : 0.2, fill: 0.92 });
    disposeTree(m);
    if (pic) { paintPoster(job.cv.getContext('2d'), 512, 768, job.key, job.p, pic); job.t.needsUpdate = true; }
  } catch (e) { /* the painted poster stays */ }
}
// a poster as you hold it up: unrolled in a thin black frame
export function makePosterFlat(name, scale = 1) {
  const g = new THREE.Group();
  const fw = 0.44 * scale, fh = 0.64 * scale, pw = 0.4 * scale, ph = 0.6 * scale;
  g.add(new THREE.Mesh(mergeParts([{ geo: new THREE.BoxGeometry(fw, fh, 0.012), color: 0x17181b }]), PART_MAT));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: posterTexture(name.replace(/ \(.*\)$/, '')), roughness: 0.55 }));
  pic.position.z = 0.0065; g.add(pic); g.userData.poster = true;
  g.scale.setScalar(1); // already sized
  return g;
}

// ------------------------------------------------------------------ wearing things
// look → what it becomes on you
export const WEAR = { shirt: 'shirt', cap: 'cap', f1cap: 'cap', helmet: 'racing', cowboy: 'cowboy', batterycowboy: 'batterycowboy', bucket: 'sunhat', teamjacket: 'layer', teamhoodie: 'layer' };   // (layer: a jacket or hoodie over the shirt, teamwear.js)
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const lum = (c) => (((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114) / 255;
// The print on a bought shirt: the team or the words, on the shirt's own colour, with its accent band.
export function shirtPrintCanvas(item) {
  if (item.printCanvas) return item.printCanvas();                 // a shirt that draws its own print (shopmore.js)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  const base = item.c, acc = item.a ?? 0xffffff, ink = lum(base) > 0.6 ? '#17181b' : '#ffffff';
  g.fillStyle = hex(base); g.fillRect(0, 0, 512, 320);
  g.fillStyle = hex(acc); g.fillRect(0, 214, 512, 26);
  let words = item.name.replace(/ (Team Shirt|Tee|Race Day Shirt.*)$/, '').replace(/^I Love F1$/, 'I ♥ F1');
  const num = words.match(/^Number (\d+)$/);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  if (num) { g.font = 'italic 900 190px "Segoe UI", Verdana, sans-serif'; g.fillText(num[1], 256, 118); g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText('NUMBER', 256, 280); }
  else {
    words = words.toUpperCase(); let fs = 92; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`;
    const lines = words.length > 12 && words.includes(' ') ? [words.slice(0, words.lastIndexOf(' ', Math.ceil(words.length / 2) + 3)), words.slice(words.lastIndexOf(' ', Math.ceil(words.length / 2) + 3) + 1)] : [words];
    while (lines.some((l) => g.measureText(l).width > 470) && fs > 30) { fs -= 4; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; }
    lines.forEach((l, i) => g.fillText(l, 256, 110 + (i - (lines.length - 1) / 2) * fs * 1.05));
    g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText(/TX Speedway|Austin|Box|F1/.test(item.name) ? 'AUSTIN · TEXAS' : 'OFFICIAL TEAM SHIRT', 256, 282);
  }
  return cv;
}

// ------------------------------------------------------------------ holding something up to look at it
// api: { camera, scene, make(id) -> Object3D, name(id), wearable(id) -> bool, wear(id), toast, onOpen(), onClose() }
export function createInspector(api) {
  let open = false, item = null, id = null, yaw = 0.5, pitch = 0.2, drag = null, dist = 0.62, tip = null, spin = true;
  const holder = new THREE.Group(); holder.renderOrder = 1000;
  // clears the depth just before the thing is drawn, so a wall or the player behind it never cuts into it
  const clearer = new THREE.Mesh(new THREE.PlaneGeometry(0.0001, 0.0001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
  clearer.renderOrder = 999; clearer.frustumCulled = false; clearer.onBeforeRender = (r) => r.clearDepth();
  const showTip = () => {
    if (!tip) { tip = document.createElement('div'); tip.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:60;background:rgba(12,20,30,.86);color:#fff;font:600 14px "Segoe UI",Verdana,sans-serif;padding:10px 16px;border-radius:12px;text-align:center;pointer-events:none'; document.body.appendChild(tip); }
    tip.style.display = open ? 'block' : 'none';
    if (open) tip.innerHTML = `<div style="font-size:16px;font-weight:700">${api.name(id)}</div><div style="opacity:.8;margin-top:3px">Drag or A/D to turn it · scroll to bring it closer${api.wearable(id) ? ' · <b style="color:#ffd23b">E to put it on</b>' : ''} · X or Esc to put it down</div>`;
  };
  function close() {
    if (!open) return; open = false;
    if (item) { holder.remove(item); item.traverse((m) => { if (m.isMesh && m.userData.inspectMat) m.material.dispose(); }); item = null; }
    api.scene.remove(holder); api.scene.remove(clearer); showTip(); if (api.onClose) api.onClose();
  }
  function openIt(itemId) {
    if (open) close();
    const o = api.make(itemId); if (!o) return false;
    id = itemId; item = o; yaw = o.userData.poster ? 0 : 0.5; pitch = o.userData.poster ? 0 : 0.2; dist = 0.6; spin = !o.userData.poster;
    // fit it: about 26 cm across at arm's length, whatever its real size
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), r = box.getBoundingSphere(new THREE.Sphere()).radius || 0.1;
    const fit = new THREE.Group(); fit.add(o); o.position.sub(c); fit.scale.setScalar((o.userData.poster ? 0.25 : 0.21) / r);
    o.traverse((m) => {
      if (!m.isMesh) return; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 1000;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const cl = mats.map((mt) => { const k = mt.clone(); k.transparent = true; k.depthWrite = true; k.depthTest = true; if (k.opacity == null) k.opacity = 1; return k; });
      m.material = Array.isArray(m.material) ? cl : cl[0]; m.userData.inspectMat = true;
    });
    item = fit; holder.add(fit); api.scene.add(holder); api.scene.add(clearer);
    open = true; showTip(); if (api.onOpen) api.onOpen();
    return true;
  }
  const keys = new Set();
  const onKey = (e) => {
    if (!open) return;
    if (e.type === 'keyup') { keys.delete(e.code); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyX') { close(); return; }
    if (e.code === 'KeyE' && api.wearable(id)) { const w = id; close(); api.wear(w); return; }
    keys.add(e.code); spin = false;
  };
  const onDown = (e) => { if (!open) return; drag = { x: e.clientX, y: e.clientY }; spin = false; e.stopImmediatePropagation(); };
  const onMove = (e) => { if (!open || !drag) return; yaw += (e.clientX - drag.x) * 0.012; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag.y) * 0.01)); drag = { x: e.clientX, y: e.clientY }; e.stopImmediatePropagation(); };
  const onUp = () => { drag = null; };
  const onWheel = (e) => { if (!open) return; dist = Math.max(0.42, Math.min(1.0, dist + Math.sign(e.deltaY) * 0.05)); e.stopImmediatePropagation(); e.preventDefault(); };
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
  window.addEventListener('pointerdown', onDown, true); window.addEventListener('pointermove', onMove, true); window.addEventListener('pointerup', onUp, true);
  window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    get open() { return open; }, close, show: openIt,
    update(dt) {
      if (!open) return;
      if (spin) yaw += dt * 0.5;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) yaw -= dt * 2; if (keys.has('KeyD') || keys.has('ArrowRight')) yaw += dt * 2;
      if (keys.has('KeyW') || keys.has('ArrowUp')) pitch = Math.max(-1.2, pitch - dt * 1.5); if (keys.has('KeyS') || keys.has('ArrowDown')) pitch = Math.min(1.2, pitch + dt * 1.5);
      const cam = api.camera; cam.getWorldDirection(_f); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
      holder.position.copy(cam.position).addScaledVector(_f, dist).addScaledVector(_u, -0.03);
      _e.set(pitch, yaw, 0); _q.setFromEuler(_e); holder.quaternion.copy(cam.quaternion).multiply(_q);
      clearer.position.copy(holder.position);
    },
  };
}

// The badge on the front of a bought cap: the team's name or F1, in the accent colour, on nothing (the cap shows round it).
export function capLogoCanvas(item) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  let words = item.name.replace(/ (Cap|Pit Crew Cap)$/, '').replace(/ · .*$/, '').replace(/^Signed Winner's$/, 'P1').toUpperCase();
  if (item.look === 'f1cap') words = 'F1';
  if (/AUSTIN GRAND PRIX/.test(words)) words = 'AUSTIN GP';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hex(item.a ?? 0xffffff);
  let fs = words.length <= 3 ? 96 : 64; g.font = `italic 900 ${fs}px "Segoe UI", Verdana, sans-serif`;
  while (g.measureText(words).width > 236 && fs > 20) { fs -= 3; g.font = `italic 900 ${fs}px "Segoe UI", Verdana, sans-serif`; }
  g.lineWidth = Math.max(3, fs * 0.08); g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(words, 128, 68); g.fillText(words, 128, 68);
  return cv;
}
