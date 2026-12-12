// gingerbread.js — gingerbread kits you buy at Red Store (bigboxgoods.js) and build at home (the owner, 5 Dec 2026:
// "gingerbread houses and trains that you can go home and make by pressing E for each step, and there are 6 options
// for decoration and you choose 1 to make it your own").
//
// At any of your homes with display shelves (displayroom.js rooms: Jack's Collection, the Sky Mansion, the Aspen
// lodge, Apartment 44 at the Four Seasons), with a kit in your backpack or hand: E opens the build panel. Each E is
// one step (8 for the house, 8 for the train), shown as a picture of the model so far; then you pick one of six
// decorations (1 to 6 or a click). The finished house or train goes into your backpack, a thing of its own that you
// can put on the display shelves. Stopping halfway (Esc) keeps your place; the kit is used up when you start.
//
//   createGingerbread(api) -> { action(px, py, pz) -> { d, label, go } | null, open, state }
//   api = { toast, owns(id), take(id), give(id), rooms: () => display rooms }
import * as THREE from 'three';
import { extendShop, shopMesh } from './shop.js';
import { lowBall } from './gfx/animals.js';
import { snapshot } from './storeplay.js';
import { mulberry32 } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const GB = 0xa8612a, GB_D = 0x8a4d20, ICING = 0xfbf8f2, BOARD = 0xd9dde2;
export const KIT_IDS = { house: 'shop_target_austin_gingerbread_house_kit', train: 'shop_target_austin_gingerbread_train_kit' };
export const DECOS = [
  { key: 'canes', name: 'Candy Canes', emoji: '🍭' }, { key: 'gumdrops', name: 'Gumdrops', emoji: '🍬' }, { key: 'snow', name: 'Snowy Icing', emoji: '❄️' },
  { key: 'mints', name: 'Peppermints', emoji: '🍥' }, { key: 'sprinkles', name: 'Rainbow Sprinkles', emoji: '🌈' }, { key: 'lights', name: 'Fairy Lights', emoji: '✨' },
];
const STEPS = {
  house: ['Lay out the silver cake board', 'Stand up the front and back walls, glued with icing', 'Add the two side walls', 'Put on the first roof panel', 'Put on the second roof panel', 'Pipe white icing along every edge', 'Add the door and the windows', 'Put the chimney on the roof'],
  train: ['Lay the gingerbread track on the board', "Build the engine's round boiler", "Add the engine's cab", 'Put on the wheels', 'Build the tender', 'Build the coach', "Put the coach's roof on", 'Pipe the icing trim and the headlamp'],
};
const CANDY = [0xe6002b, 0x2e9e4f, 0xf2c400, 0x1f78d1, 0xff6fb5, 0xf28c28, 0x7a3fb0];

// ------------------------------------------------------------------ the models (about real size: a house 28 x 24 cm board)
function gable(w, h, top, d, color) {                     // a wall with a pointed top, w wide, h to the eaves, top to the ridge, d thick (along z)
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, top); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return { geo: g, color };
}
function houseParts(step, deco) {
  const P = [], W = 0.18, Dp = 0.15, H = 0.12, TOP = 0.2, T = 0.012, pitch = Math.atan2(TOP - H, W / 2), rl = Math.hypot(W / 2, TOP - H) + 0.02;
  if (step >= 1) P.push({ geo: B(0.28, 0.012, 0.24), color: BOARD, y: 0.006 });
  const y0 = 0.012;
  if (step >= 2) for (const z of [-Dp / 2, Dp / 2]) { const g = gable(W, H, TOP, T, GB); P.push({ ...g, y: y0, z }); }
  if (step >= 3) for (const x of [-W / 2 + T / 2, W / 2 - T / 2]) P.push({ geo: B(T, H, Dp - T), color: GB, x, y: y0 + H / 2 });
  for (const [k, s] of [[4, -1], [5, 1]]) if (step >= k) P.push({ geo: B(rl, 0.012, Dp + 0.04), color: GB_D, x: s * (W / 4 + 0.004), y: y0 + (H + TOP) / 2 + 0.008, rz: -s * pitch });
  if (step >= 6) {
    for (const z of [-Dp / 2 - 0.007, Dp / 2 + 0.007]) for (const s of [-1, 1]) P.push({ geo: B(rl, 0.008, 0.008), color: ICING, x: s * (W / 4 + 0.004), y: y0 + (H + TOP) / 2 + 0.016, z, rz: -s * pitch });
    for (const x of [-W / 2, W / 2]) for (const z of [-Dp / 2, Dp / 2]) P.push({ geo: B(0.008, H, 0.008), color: ICING, x, y: y0 + H / 2, z });
    P.push({ geo: B(0.008, 0.008, Dp + 0.04), color: ICING, y: y0 + TOP + 0.014 });
  }
  if (step >= 7) {
    P.push({ geo: B(0.045, 0.07, 0.006), color: 0x6e3a1a, y: y0 + 0.035, z: Dp / 2 + 0.008 }, { geo: B(0.051, 0.006, 0.007), color: ICING, y: y0 + 0.072, z: Dp / 2 + 0.009 });
    for (const x of [-0.055, 0.055]) P.push({ geo: B(0.035, 0.035, 0.006), color: 0xf2c400, x, y: y0 + 0.07, z: Dp / 2 + 0.008 }, { geo: B(0.04, 0.005, 0.007), color: ICING, x, y: y0 + 0.05, z: Dp / 2 + 0.009 }, { geo: B(0.005, 0.035, 0.007), color: ICING, x, y: y0 + 0.07, z: Dp / 2 + 0.009 });
    for (const z of [-0.03, 0.03]) P.push({ geo: B(0.006, 0.035, 0.03), color: 0xf2c400, x: W / 2 + 0.002, y: y0 + 0.07, z });
  }
  if (step >= 8) P.push({ geo: B(0.03, 0.06, 0.03), color: GB_D, x: 0.045, y: y0 + TOP - 0.005, z: -0.03 }, { geo: B(0.036, 0.008, 0.036), color: ICING, x: 0.045, y: y0 + TOP + 0.026, z: -0.03 });
  if (deco >= 0) decorate(P, deco, { roof: (u, v) => { const s = u < 0.5 ? -1 : 1, t = s < 0 ? u * 2 : (u - 0.5) * 2; const x = s * (W / 2 + 0.01) * (1 - t * 0.95); return [x, y0 + H + (TOP - H) * t + 0.02, (v - 0.5) * (Dp + 0.02)]; }, eaves: (u, side) => [side * (W / 2 + 0.012), y0 + H + 0.004, (u - 0.5) * (Dp + 0.03)], base: (u) => { const a = u * Math.PI * 2; return [Math.cos(a) * 0.125, y0 + 0.004, Math.sin(a) * 0.105]; }, ridge: (u) => [0, y0 + TOP + 0.02, (u - 0.5) * (Dp + 0.02)], corners: [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]], y0 });
  return P;
}
function trainParts(step, deco) {
  const P = [], y0 = 0.012, r = 0.035, ey = y0 + 0.02 + 0.016;
  if (step >= 1) { P.push({ geo: B(0.1, 0.012, 0.44), color: BOARD, y: 0.006 }); for (let i = 0; i < 14; i++) P.push({ geo: B(0.07, 0.008, 0.012), color: GB_D, y: y0 + 0.004, z: -0.2 + i * 0.031 }); for (const x of [-0.022, 0.022]) P.push({ geo: B(0.006, 0.008, 0.42), color: ICING, x, y: y0 + 0.012 }); }
  if (step >= 2) { P.push({ geo: CY(r, r, 0.12, 20), color: GB, y: ey + 0.02 + r, z: 0.1, rx: HALF }, { geo: CY(0.012, 0.016, 0.04, 12), color: GB_D, y: ey + 0.02 + 2 * r + 0.015, z: 0.14 }); }
  if (step >= 3) P.push({ geo: B(0.075, 0.09, 0.06), color: GB, y: ey + 0.02 + 0.045, z: 0.01 }, { geo: B(0.085, 0.01, 0.07), color: GB_D, y: ey + 0.02 + 0.095, z: 0.01 });
  if (step >= 4) for (const z of [0.13, 0.08, 0.03, -0.09, -0.12, -0.2, -0.15]) for (const x of [-0.034, 0.034]) P.push({ geo: CY(0.016, 0.016, 0.008, 16), color: 0x2b1a10, x, y: ey, z, rz: HALF }, { geo: CY(0.006, 0.006, 0.01, 8), color: 0xe6002b, x, y: ey, z, rz: HALF });
  if (step >= 5) P.push({ geo: B(0.07, 0.05, 0.08), color: GB, y: ey + 0.02 + 0.025, z: -0.07 }, { geo: B(0.06, 0.012, 0.07), color: 0x3a2418, y: ey + 0.02 + 0.055, z: -0.07 });
  if (step >= 6) P.push({ geo: B(0.075, 0.075, 0.12), color: GB, y: ey + 0.02 + 0.0375, z: -0.18 + 0.01 });
  if (step >= 7) P.push({ geo: B(0.09, 0.012, 0.135), color: GB_D, y: ey + 0.02 + 0.08, z: -0.17 });
  if (step >= 8) {
    P.push({ geo: CY(0.012, 0.012, 0.01, 14), color: 0xf2c400, y: ey + 0.02 + r, z: 0.162, rx: HALF });
    for (const s of [-1, 1]) { P.push({ geo: B(0.004, 0.006, 0.12), color: ICING, x: s * 0.039, y: ey + 0.02 + 0.07, z: -0.17 }); for (const z of [-0.2, -0.165, -0.13]) P.push({ geo: B(0.004, 0.025, 0.022), color: 0xf2c400, x: s * 0.0385, y: ey + 0.02 + 0.045, z }); }
    for (const z of [0.07, 0.13]) P.push({ geo: new THREE.TorusGeometry(r + 0.001, 0.003, 4, 20), color: ICING, y: ey + 0.02 + r, z });
  }
  if (deco >= 0) decorate(P, deco, { roof: (u, v) => [(v - 0.5) * 0.08, ey + 0.02 + 0.09, -0.235 + u * 0.13], eaves: (u, side) => [side * 0.046, ey + 0.02 + 0.08, -0.235 + u * 0.13], base: (u) => [u < 0.5 ? -0.042 : 0.042, y0 + 0.004, -0.2 + (u % 0.5) * 0.8], ridge: (u) => [0, ey + 0.02 + 2 * r + 0.004, 0.06 + u * 0.08], corners: [[-0.04, 0.2], [0.04, 0.2], [-0.04, -0.2], [0.04, -0.2]], y0 });
  return P;
}
// the six decorations, laid on the model's own places: roof (u, v), eaves (u, side), base ring (u), ridge (u), corners
function decorate(P, deco, at) {
  const rng = mulberry32(31 + deco * 7), key = DECOS[deco].key;
  if (key === 'canes') for (const [x, z] of at.corners) { for (let k = 0; k < 6; k++) P.push({ geo: CY(0.005, 0.005, 0.012, 8), color: k % 2 ? ICING : 0xe6002b, x, y: at.y0 + 0.006 + k * 0.012, z }); P.push({ geo: new THREE.TorusGeometry(0.01, 0.005, 6, 12, Math.PI), color: 0xe6002b, x: x + 0.01, y: at.y0 + 0.078, z }); }
  if (key === 'gumdrops') { for (let i = 0; i < 9; i++) { const [x, y, z] = at.ridge(i / 8); P.push({ geo: lowBall(0.008, 10), color: CANDY[i % CANDY.length], x, y, z, sy: 0.8 }); } for (let i = 0; i < 16; i++) { const [x, y, z] = at.base(i / 16); P.push({ geo: lowBall(0.009, 10), color: CANDY[(i + 3) % CANDY.length], x, y: y + 0.007, z, sy: 0.8 }); } }
  if (key === 'snow') { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const [x, y, z] = at.roof(i / 5 + 0.1, j / 3); P.push({ geo: lowBall(0.016, 8), color: ICING, x, y: y - 0.006, z, sy: 0.35 }); } for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const [x, y, z] = at.eaves(i / 11, s); P.push({ geo: CY(0.003, 0.0005, 0.012 + rng() * 0.01, 6), color: ICING, x, y: y - 0.01, z }); } }
  if (key === 'mints') for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const [x, y, z] = at.roof(i / 4 + 0.12, (j + 0.5) / 3); P.push({ geo: CY(0.012, 0.012, 0.004, 16), color: ICING, x, y, z }); for (let k = 0; k < 3; k++) P.push({ geo: B(0.022, 0.0045, 0.004), color: 0xe6002b, x, y, z, ry: k * Math.PI / 3 }); }
  if (key === 'sprinkles') for (let i = 0; i < 70; i++) { const [x, y, z] = at.roof(rng(), rng()); P.push({ geo: B(0.006, 0.003, 0.002), color: CANDY[Math.floor(rng() * CANDY.length)], x, y: y - 0.004, z, ry: rng() * 3 }); }
  if (key === 'lights') for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const [x, y, z] = at.eaves(i / 13, s); P.push({ geo: lowBall(0.0045, 8), color: CANDY[(i + (s > 0 ? 2 : 0)) % 5], x, y: y - 0.005, z }); P.push({ geo: B(0.002, 0.002, 0.012), color: 0x2e7d46, x, y: y - 0.001, z }); }
}
export function gingerModel(kind, step = 8, deco = -1) { return shopMesh(kind === 'train' ? trainParts(step, deco) : houseParts(step, deco)); }

// the finished ones are things of their own (not sold anywhere): one per kind and decoration
const MADE = [];
for (const kind of ['house', 'train']) DECOS.forEach((d, i) => MADE.push({ id: `ginger_${kind}_${d.key}`, name: `Gingerbread ${kind === 'house' ? 'House' : 'Train'} · ${d.name}`, emoji: kind === 'house' ? '🏠' : '🚂', price: 0, look: 'ginger', c: GB, a: ICING, o: { kind, deco: i }, sub: 'Made by you at home from a Red Store kit' }));
export const GINGER_MADE = { id: 'gingerbread_made', name: 'Made at home', col: GB, fg: '#ffffff', clerk: GB, blurb: '', items: MADE };
extendShop({ looks: { ginger: (c, a, o = {}) => () => gingerModel(o.kind, o.step ?? 8, o.deco ?? -1) }, stores: [GINGER_MADE] });

// ------------------------------------------------------------------ building at home
const KEY = 'tcnm_ginger';
export function createGingerbread(api) {
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { st = null; }   // { kind, step } of a build begun
  const save = () => { try { if (st) localStorage.setItem(KEY, JSON.stringify(st)); else localStorage.removeItem(KEY); } catch (e) { /* this visit only */ } };
  let panel = null, onKey = null;
  const kitHere = () => (api.owns(KIT_IDS.house) ? 'house' : api.owns(KIT_IDS.train) ? 'train' : null);
  function close() { if (panel) { panel.remove(); panel = null; } if (onKey) { window.removeEventListener('keydown', onKey, true); onKey = null; } }
  function render() {
    if (!panel) return;
    const steps = STEPS[st.kind], n = steps.length, picking = st.step >= n, what = st.kind === 'house' ? 'Gingerbread House' : 'Gingerbread Train';
    const pic = snapshot(gingerModel(st.kind, Math.max(1, st.step), -1), 360, 240, { yaw: 0.7, pitch: 0.42, fill: 0.8 });
    panel.innerHTML = `<div style="background:#2a1a10;border:3px solid #e8c48a;border-radius:18px;padding:16px 18px;color:#fff6e8;font:15px 'Segoe UI',Verdana,sans-serif;width:420px;box-shadow:0 10px 40px #000a">
      <div style="font:800 20px 'Segoe UI',sans-serif;color:#ffd38a">🍪 ${what}</div>
      <div style="opacity:.75;font-size:13px;margin:2px 0 10px">${picking ? 'Last step: make it your own!' : `Step ${st.step + 1} of ${n}`}</div>
      <div data-pic style="height:240px;border-radius:10px;background:linear-gradient(#fdf3e3,#e9d2b0);display:flex;align-items:center;justify-content:center;overflow:hidden">${st.step === 0 ? '<div style="color:#6e3a1a;font-weight:700">Open the box… let&#39;s bake!</div>' : ''}</div>
      ${picking ? `<div style="margin:10px 0 6px;font-weight:700">Pick a decoration (1–6):</div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">${DECOS.map((d, i) => `<button data-deco="${i}" style="padding:10px 6px;border-radius:10px;border:2px solid #e8c48a;background:#4a2c18;color:#fff6e8;font:700 13px inherit;cursor:pointer">${i + 1} ${d.emoji}<br>${d.name}</button>`).join('')}</div>`
        : `<div style="margin:10px 0 4px;font-size:16px;font-weight:700">${steps[st.step]}</div><div style="opacity:.75;font-size:13px">Press E for this step · Esc to stop (your place is kept)</div>`}
    </div>`;
    if (pic && st.step > 0) { pic.style.maxWidth = '100%'; panel.querySelector('[data-pic]').appendChild(pic); }
    panel.querySelectorAll('[data-deco]').forEach((b) => b.addEventListener('click', () => finish(+b.dataset.deco)));
  }
  function step() {
    if (!st) return;
    if (st.step < STEPS[st.kind].length) { st.step++; save(); render(); }
  }
  function finish(deco) {
    const id = `ginger_${st.kind}_${DECOS[deco].key}`, what = st.kind === 'house' ? 'Gingerbread House' : 'Gingerbread Train';
    st = null; save(); close();
    api.give(id);
    api.toast(`🍪 Your ${what} with ${DECOS[deco].emoji} ${DECOS[deco].name} is finished! It is in your backpack: put it on your display shelves (E at the shelves' stand).`, 8000);
  }
  function open() {
    if (!st) { const kind = kitHere(); if (!kind) { api.toast('🍪 You need a gingerbread kit. Red Store in Austin sells them.', 4500); return; } api.take(KIT_IDS[kind]); st = { kind, step: 0 }; save(); }
    close();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:260;display:flex;align-items:center;justify-content:center;background:rgba(10,6,4,.45)';
    for (const ev of ['pointerdown', 'mousedown', 'wheel']) panel.addEventListener(ev, (e) => e.stopPropagation());
    onKey = (e) => {
      if (!panel) return;
      if (e.code === 'KeyE') { step(); } else if (e.code === 'Escape') { close(); api.toast('🍪 Stopped for now. Come back to your shelves and press E to carry on.', 4500); }
      else if (/^Digit[1-6]$/.test(e.code) && st && st.step >= STEPS[st.kind].length) finish(+e.code.slice(5) - 1);
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(panel);
    render();
  }
  // at home, near the display shelves: start or carry on a build
  function action(px, py, pz) {
    if (panel) return null;
    const kind = st ? st.kind : kitHere(); if (!kind) return null;
    for (const r of api.rooms()) {
      if (!r.group || !r.group.visible) continue;
      const c = r.center || r.kiosk, k = r.kiosk || c;
      if (Math.hypot(c.x - px, c.z - pz) < Math.min(r.radius || 8, 12) && Math.abs((k.y || 0) - py) < 3) {
        const what = kind === 'house' ? 'Gingerbread House' : 'Gingerbread Train';
        return { d: 2.7, label: st ? `🍪 Press E — carry on building your ${what} (step ${st.step + 1})` : `🍪 Press E — build your ${what} kit here at home`, go: open };
      }
    }
    return null;
  }
  return { action, open, close, step, finish, get state() { return st ? { ...st } : null; }, get isOpen() { return !!panel; } };
}
