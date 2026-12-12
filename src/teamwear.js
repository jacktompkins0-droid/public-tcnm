// teamwear.js — the 2026 Formula 1 teams' jackets and hoodies: what they are, how they look folded, on a hanger and
// on you, the clothes rails they hang on in the stores, and the prints on their fronts and backs.
//
// Sold at (the same items everywhere, one price):
//   the F1 STORE on Shop Street (shopstreet.js)        two rails, TEAM JACKETS and TEAM HOODIES, all eleven teams
//   the TX Speedway OFFICIAL STORE in the fan zone (cotafans.js)   the same two rails
//   PADDOCK EXCLUSIVES inside the paddock (cotapaddock.js)  the same two rails
//   each team's own stall at the circuit (cota.js, COTA_TEAM_STORES)   that team's jacket and hoodie on the counter
//
// Worn as a layer over your shirt (main.js wearItem, look 'layer'): gfx/human.js dressRig spec.layer builds the shell and
// long sleeves, layerDecals() puts the team's print on the chest and its name across the back.
//
//   TEAMWEAR                      the 22 items (11 jackets, 11 hoodies), registered with shop.js (extendShop)
//   layerOf(item)                 the dressRig layer spec for an item, or null
//   layerDecals(chest, item)      the front and back prints, as meshes added to a rig's chest joint (returns them)
//   buildTeamRails(H, o)          two clothes rails in a store's frame; returns the hanger spots for amenities
import * as THREE from 'three';
import { extendShop, shopMesh, COTA_TEAM_STORES } from './shop.js';
import { TEAMS } from './cotarace.js';
import { sign } from './terminal.js';
import { makeRig, dressRig, animateHuman, layerDecalGeometry } from './gfx/human.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
const HALF = Math.PI / 2;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const shade = (c, k) => { const o = new THREE.Color(c); o.multiplyScalar(k); return o.getHex(); };

// ------------------------------------------------------------------ the teams' kit (2026 season, the teams' full names)
// body: the main colour, panel: shoulders, sides and sleeve bands, trim: piping, cuffs, zip pull; ink: the print's colour
export const TEAM_KIT = {
  Papaya Racing: { full: 'Papaya Racing Mastercard F1 Team', body: 0xff8000, panel: 0x2b2d31, trim: 0x17181b, ink: '#17181b', word: 'Papaya Racing' },
  Rosso Racing: { full: 'racing team Rosso Racing HP', body: 0xdc0000, panel: 0x17181b, trim: 0xf2d000, ink: '#ffffff', word: 'Rosso Racing' },
  'Blue Bull Racing': { full: 'Oracle Blue Bull Racing Racing', body: 0x1e2a5a, panel: 0xdb0a40, trim: 0xffc906, ink: '#ffffff', word: 'Blue Bull Racing Racing' },
  Silver Arrow: { full: 'Silver Arrow-AMG PETRONAS F1 Team', body: 0x101214, panel: 0x00a19b, trim: 0xc8ccd0, ink: '#ffffff', word: 'Silver Arrow-AMG' },
  'British Green': { full: 'British Green Aramco F1 Team', body: 0x00594f, panel: 0xcedc00, trim: 0xf4f4f4, ink: '#ffffff', word: 'British Green' },
  Blue Team: { full: 'Atlassian Blue Team Racing', body: 0x0a3fb5, panel: 0x041e42, trim: 0x37bef1, ink: '#ffffff', word: 'Blue Team' },
  Blue Pink Racing: { full: 'BWT Blue Pink Racing F1 Team', body: 0x0b1f45, panel: 0x0090ff, trim: 0xff87bc, ink: '#ffffff', word: 'Blue Pink Racing' },
  American Racing: { full: 'TGR American Racing F1 Team', body: 0xf2f2f2, panel: 0x17181b, trim: 0xe6002b, ink: '#17181b', word: 'HAAS' },
  'Junior Bull': { full: 'Blue Card Cash App Junior Bull', body: 0xf4f4f4, panel: 0x1634cb, trim: 0xdb0a40, ink: '#1634cb', word: 'Junior Bull' },
  German Luxury: { full: 'German Luxury Revolut F1 Team', body: 0x2a2d33, panel: 0xb9bfc7, trim: 0xf50537, ink: '#ffffff', word: 'AUDI' },
  Luxury American: { full: 'Luxury American F1 Team', body: 0x17181b, panel: 0xf2f2f2, trim: 0xc9a227, ink: '#ffffff', word: 'CADILLAC' },
};
export const JACKET_PRICE = 85, HOODIE_PRICE = 60;

// ------------------------------------------------------------------ the prints (drawn once, kept in one texture atlas)
// Each print is 512 x 320 (the size of a chest print), drawn on a clear background so only the letters show.
const PW = 512, PH = 320, COLS = 4;
function wordFont(g, text, max, size, italic = true) {
  let fs = size; const f = () => `${italic ? 'italic ' : ''}900 ${fs}px "Segoe UI", Verdana, sans-serif`;
  g.font = f(); while (g.measureText(text).width > max && fs > 20) { fs -= 4; g.font = f(); }
  return fs;
}
function drawFront(g, ox, oy, team, kind) {
  const k = TEAM_KIT[team.name];
  g.save(); g.translate(ox, oy); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'jacket') {
    // the team's name on the wearer's left chest (the right of the picture), a small "2026" badge on the other side
    g.fillStyle = k.ink; wordFont(g, k.word, 210, 54); g.fillText(k.word, 372, 120);
    g.fillStyle = hex(k.trim); g.fillRect(282, 158, 180, 8);
    g.fillStyle = k.ink; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText('F1 TEAM', 372, 192);
    g.fillStyle = hex(k.panel); g.beginPath(); g.arc(138, 140, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = k.ink === '#17181b' && k.panel === 0x2b2d31 ? '#ffffff' : (k.panel === 0xf2f2f2 || k.panel === 0xcedc00 || k.panel === 0xb9bfc7 ? '#17181b' : '#ffffff');
    g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('2026', 138, 142);
  } else {
    // a hoodie: the name big across the chest, the car under it
    g.fillStyle = k.ink; const fs = wordFont(g, k.word.toUpperCase(), 470, 92); g.fillText(k.word.toUpperCase(), 256, 132);
    g.fillStyle = hex(k.trim); g.fillRect(96, 132 + fs * 0.55, 320, 10);
    g.fillStyle = k.ink; g.font = 'bold 32px "Segoe UI", Verdana, sans-serif'; g.fillText(`${team.car} · 2026`, 256, 132 + fs * 0.55 + 44);
  }
  g.restore();
}
function drawBack(g, ox, oy, team) {
  const k = TEAM_KIT[team.name];
  g.save(); g.translate(ox, oy); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = k.ink; const fs = wordFont(g, k.word.toUpperCase(), 480, 104); g.fillText(k.word.toUpperCase(), 256, 120);
  g.fillStyle = hex(k.trim); g.fillRect(56, 120 + fs * 0.55, 400, 12);
  g.fillStyle = k.ink; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText(k.full.toUpperCase(), 256, 120 + fs * 0.55 + 46);
  g.restore();
}
// slot order: for each team, its jacket front, hoodie front, back
let _atlas = null;
function atlas() {
  if (_atlas) return _atlas;
  const n = TEAMS.length * 3, rows = Math.ceil(n / COLS), c = document.createElement('canvas');
  c.width = PW * COLS; c.height = PH * rows; const g = c.getContext('2d');
  TEAMS.forEach((t, i) => {
    const at = (s) => [((i * 3 + s) % COLS) * PW, Math.floor((i * 3 + s) / COLS) * PH];
    drawFront(g, ...at(0), t, 'jacket'); drawFront(g, ...at(1), t, 'hoodie'); drawBack(g, ...at(2), t);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  _atlas = { tex, mat, rows, slot: (teamIdx, s) => { const k = teamIdx * 3 + s; return { u0: (k % COLS) / COLS, v0: 1 - (Math.floor(k / COLS) + 1) / rows, du: 1 / COLS, dv: 1 / rows }; } };
  return _atlas;
}
// a geometry's uv (0..1) squeezed into one slot of the atlas
function toSlot(geo, sl) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, sl.u0 + uv.getX(i) * sl.du, sl.v0 + uv.getY(i) * sl.dv);
  return geo;
}

// ------------------------------------------------------------------ a garment with its own prints (not a team's atlas slot)
// registerLayerPrint(key, { front(g, W, H), back(g, W, H) }): each draws on a clear 512 x 320 canvas. An item with
// `print: key` (and o.print = key for its folded look) wears those prints instead of its team's. (ferrarilounge.js)
const PRINTS = new Map();
export function registerLayerPrint(key, draw) { PRINTS.set(key, { draw, mats: null }); }
function printMats(key) {
  const P = PRINTS.get(key); if (!P) return null;
  if (!P.mats) {
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; fn(c.getContext('2d'), PW, PH); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }); };
    P.mats = { front: mk(P.draw.front), back: mk(P.draw.back) };
  }
  return P.mats;
}
const FULL = { u0: 0, v0: 0, du: 1, dv: 1 };

// ------------------------------------------------------------------ the items
const it = (team, kind) => {
  const k = TEAM_KIT[team.name], jacket = kind === 'jacket';
  return {
    name: `${team.name} 2026 Team ${jacket ? 'Jacket' : 'Hoodie'}`, emoji: jacket ? '🧥' : '👕', price: jacket ? JACKET_PRICE : HOODIE_PRICE,
    look: jacket ? 'teamjacket' : 'teamhoodie', c: k.body, a: k.panel, o: { team: team.name },
    id: `teamwear_${slug(team.name)}_${kind}`, team: team.name, layer: { kind, body: k.body, panel: k.panel, trim: k.trim },
    sub: `${k.full} · ${jacket ? 'softshell team jacket' : 'team hoodie'} · wear it over any shirt`,
  };
};
export const TEAMWEAR = TEAMS.flatMap((t) => [it(t, 'jacket'), it(t, 'hoodie')]);
export const TEAM_JACKETS = TEAMWEAR.filter((x) => x.layer.kind === 'jacket');
export const TEAM_HOODIES = TEAMWEAR.filter((x) => x.layer.kind === 'hoodie');
export const layerOf = (x) => (x && x.layer ? { ...x.layer } : null);
const teamIdx = (name) => Math.max(0, TEAMS.findIndex((t) => t.name === name));

// ------------------------------------------------------------------ how one looks folded (in the hand, on a counter, on a shelf)
function foldedParts(c, a, o, kind) {
  const k = TEAM_KIT[o.team] || TEAM_KIT.Papaya Racing, hood = kind === 'hoodie';
  const P = [
    { geo: B(0.36, 0.44, 0.07), color: c, y: 0.25 },                                                    // the folded body
    { geo: B(0.15, 0.14, 0.072), color: hood ? (o.sleeve ?? c) : a, x: -0.2, y: 0.4, rz: 0.5 }, { geo: B(0.15, 0.14, 0.072), color: hood ? (o.sleeve ?? c) : a, x: 0.2, y: 0.4, rz: -0.5 },   // sleeves folded in
    { geo: B(0.362, 0.035, 0.074), color: hood ? (o.rib ?? shade(c, 0.8)) : k.trim, y: 0.045 },          // hem band
  ];
  if (hood) P.push({ geo: CY(0.11, 0.12, 0.05, 18), color: o.hoodIn ?? shade(c, 0.9), y: 0.45, z: 0.0, rx: HALF, sy: 0.6 }, { geo: B(0.24, 0.1, 0.006), color: shade(c, 0.88), y: 0.12, z: 0.037 });
  else P.push({ geo: CY(0.06, 0.065, 0.06, 16), color: c, y: 0.47, z: 0.01 }, { geo: B(0.012, 0.42, 0.006), color: shade(c, 0.45), y: 0.25, z: 0.037 }, ...[-1, 1].map((s) => ({ geo: B(0.04, 0.42, 0.074), color: a, x: s * 0.165, y: 0.25 })));
  return P;
}
function folded(kind) {
  return (c, a, o = {}) => () => {
    const g = new THREE.Group(); g.add(shopMesh(foldedParts(c, a, o, kind)));
    const pm = o.print && printMats(o.print), A = pm ? null : atlas();
    const pl = pm ? new THREE.PlaneGeometry(0.3, 0.1875) : toSlot(new THREE.PlaneGeometry(0.3, 0.1875), A.slot(teamIdx(o.team), kind === 'jacket' ? 0 : 1));
    const m = new THREE.Mesh(pl, pm ? pm.front : A.mat); m.position.set(0, 0.27, 0.0375); g.add(m);
    return g;
  };
}
const LOOKS = { teamjacket: folded('jacket'), teamhoodie: folded('hoodie') };

extendShop({ looks: LOOKS, stores: [{ id: 'f1_teamwear', name: 'F1 TEAM WEAR', col: 0x15151e, fg: '#ffffff', items: TEAMWEAR }] });
// each team's stall at the circuit also sells its own jacket and hoodie
for (const st of COTA_TEAM_STORES) {
  const mine = TEAMWEAR.filter((x) => x.team === st.team);
  for (const x of mine) if (!st.items.includes(x)) st.items.splice(3, 0, x);    // (after the shirt, cap and flag)
}

// ------------------------------------------------------------------ on a person: the prints
// The shell itself is dressRig's (spec.layer); this adds the team's print on the chest and its name across the back.
export function layerDecals(chest, item) {
  if (!chest || !item || !item.layer) return [];
  const pm = item.print && printMats(item.print);
  if (pm) {
    const out = [];
    for (const [g, mt] of [[toSlot(layerDecalGeometry(0.4, 0.25, 1.8, false), FULL), pm.front], [toSlot(layerDecalGeometry(0.44, 0.275, 1.74, true), FULL), pm.back]]) { const m = new THREE.Mesh(g, mt); m.userData.layerPrint = true; chest.add(m); out.push(m); }
    return out;
  }
  const A = atlas(), ti = teamIdx(item.team), out = [];
  const front = toSlot(layerDecalGeometry(0.4, 0.25, 1.8, false), A.slot(ti, item.layer.kind === 'jacket' ? 0 : 1));
  const back = toSlot(layerDecalGeometry(0.44, 0.275, 1.74, true), A.slot(ti, 2));
  for (const g of [front, back]) { const m = new THREE.Mesh(g, A.mat); m.userData.layerPrint = true; chest.add(m); out.push(m); }
  return out;
}
export function clearLayerDecals(chest) {
  if (!chest) return;
  for (const m of [...chest.children]) if (m.userData.layerPrint) { chest.remove(m); m.geometry.dispose(); }
}

// ------------------------------------------------------------------ on a hanger (the rails)
// One garment hanging from a rail at y = 0 (the hook), facing +z, about 0.55 m across and 0.72 m long.
function hangingParts(x, kind) {
  const k = TEAM_KIT[x.team], c = k.body, a = k.panel, hood = kind === 'hoodie', zf = 0.245 * 0.24;
  const P = [
    { geo: new THREE.TorusGeometry(0.028, 0.004, 6, 12, Math.PI * 1.4), color: 0xc9ced4, y: 0.012, rz: -0.2 },   // hook
    { geo: CY(0.004, 0.004, 0.05, 6), color: 0xc9ced4, y: -0.03 },
    ...[-1, 1].map((s) => ({ geo: B(0.23, 0.014, 0.014), color: 0x6e4a2f, x: s * 0.105, y: -0.085, rz: s * -0.36 })),   // wooden hanger
    { geo: CY(0.26, 0.245, 0.62, 18), color: c, y: -0.43, sz: 0.24 },                                     // body
    { geo: new THREE.SphereGeometry(0.265, 18, 8, 0, Math.PI * 2, 0, HALF), color: hood ? c : a, y: -0.13, sy: 0.32, sz: 0.24 },   // shoulders
    { geo: CY(0.247, 0.247, 0.04, 18), color: hood ? shade(c, 0.8) : k.trim, y: -0.72, sz: 0.25 },        // hem band
  ];
  for (const s of [-1, 1]) {
    P.push({ geo: CAP(0.058, 0.48), color: c, x: s * 0.285, y: -0.42, rz: s * 0.05 });                   // sleeves hanging down
    P.push({ geo: CY(0.06, 0.06, 0.05, 12), color: hood ? shade(c, 0.8) : k.trim, x: s * 0.296, y: -0.7, rz: s * 0.05 });   // cuffs
    if (!hood) P.push({ geo: CY(0.061, 0.061, 0.1, 12), color: a, x: s * 0.275, y: -0.24, rz: s * 0.05 });  // sleeve band
  }
  if (hood) {
    P.push({ geo: new THREE.SphereGeometry(0.15, 16, 10), color: c, y: -0.15, z: -0.05, sx: 1.25, sy: 0.7, sz: 0.45 });   // hood, behind
    P.push({ geo: B(0.3, 0.15, 0.008), color: shade(c, 0.88), y: -0.62, z: zf + 0.004 });                // pouch pocket
    for (const s of [-1, 1]) P.push({ geo: CY(0.005, 0.005, 0.2, 5), color: k.trim, x: s * 0.05, y: -0.24, z: zf + 0.006 });   // drawstrings
  } else {
    P.push({ geo: CY(0.085, 0.095, 0.07, 16), color: c, y: -0.1, sz: 0.55 });                            // collar
    P.push({ geo: B(0.012, 0.6, 0.006), color: shade(c, 0.45), y: -0.43, z: zf + 0.002 });               // zip
    for (const s of [-1, 1]) P.push({ geo: B(0.05, 0.6, 0.006), color: a, x: s * 0.215, y: -0.43, z: zf - 0.004 });   // side panels
  }
  return P;
}

// ------------------------------------------------------------------ the rails in a store
// H: a builder frame with P, box, block, detail and group (shopstreet's makeFrame, cotafans' site). The rails stand at
// frame x = o.x, running along z either side of a gap in the middle (|z| from o.gap/2 to o.gap/2 + length), the clothes
// facing o.face (+1: +x, -1: -x). Returns { spots: [{ item, x, z }] } where a shopper stands to pick each one.
export function buildTeamRails(H, { x, face = 1, gap = 2.6, floor = 0.3, pitch = 0.5, mannequins = true } = {}) {
  const RAIL_Y = 1.72, spots = [], len = TEAM_JACKETS.length * pitch + 0.3;
  const parts = [], decals = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  const ryFace = face > 0 ? HALF : -HALF;
  const A = atlas();
  [[TEAM_JACKETS, 'jacket', -1], [TEAM_HOODIES, 'hoodie', 1]].forEach(([list, kind, side]) => {
    const z0 = side * gap / 2, z1 = side * (gap / 2 + len), zc = (z0 + z1) / 2;
    // the rail: two chrome uprights on feet, the bar along the top
    for (const z of [z0, z1]) {
      H.P(CY(0.022, 0.022, RAIL_Y, 14), 0xc9ced4, x, floor + RAIL_Y / 2, z);
      H.box(0.62, 0.03, 0.06, 0x8a8f96, x, floor + 0.015, z);
    }
    H.P(CY(0.016, 0.016, len, 14), 0xc9ced4, x, floor + RAIL_Y, zc, 0, HALF);
    H.block(x, zc, 0.32, len / 2 + 0.05, floor + 1.9);
    // the sign on top, both ways
    const words = kind === 'jacket' ? '2026 TEAM JACKETS' : '2026 TEAM HOODIES';
    for (const f of [1, -1]) sign(H.group, words, '#15151e', '#ffffff', Math.min(len - 0.4, 3.4), 0.34, x + f * 0.03, floor + RAIL_Y + 0.3, zc, f > 0 ? HALF : -HALF, { lit: true, px: 1024, sub: `${kind === 'jacket' ? JACKET_PRICE : HOODIE_PRICE} coins each · all eleven teams` });
    H.box(0.04, 0.08, 0.04, 0xc9ced4, x, floor + RAIL_Y + 0.07, zc - len * 0.3); H.box(0.04, 0.08, 0.04, 0xc9ced4, x, floor + RAIL_Y + 0.07, zc + len * 0.3);
    // the clothes: one per team, from the gap outwards, each turned a little toward the gap so they fan out like a shop's
    // rail and overlap without touching
    list.forEach((item, i) => {
      const z = side * (gap / 2 + 0.3 + (i + 0.5) * pitch - 0.15);
      _e.set(0, ryFace + side * face * 0.55, 0); _q.setFromEuler(_e); const gm = new THREE.Matrix4().compose(_v.set(x, floor + RAIL_Y + 0.02, z), _q, _s.set(1, 1, 1));
      for (const p of hangingParts(item, kind)) {
        const g = p.geo.clone(); _e.set(p.rx || 0, p.ry || 0, p.rz || 0); _q.setFromEuler(_e);
        g.applyMatrix4(_m.compose(_v.set(p.x || 0, p.y || 0, p.z || 0), _q, _s.set(p.sx || 1, p.sy || 1, p.sz || 1))); g.applyMatrix4(gm);
        parts.push({ geo: g, color: p.color });
      }
      const pl = toSlot(new THREE.PlaneGeometry(0.34, 0.2125), A.slot(teamIdx(item.team), kind === 'jacket' ? 0 : 1));
      pl.applyMatrix4(new THREE.Matrix4().makeTranslation(0, -0.37, 0.245 * 0.24 + 0.006)); pl.applyMatrix4(gm); decals.push(pl);
      spots.push({ item, x: x + face * 0.85, z });
    });
    // a mannequin past the end of each rail, wearing one
    if (mannequins) {
      const show = list[side < 0 ? 1 : 0], zm = side * (gap / 2 + len + 0.55);
      const rig = makeRig(); dressRig(rig, { shirt: 0xf4f4f4, pants: 0x2b2f36, skin: 0xdedad2, hair: 0xdedad2, shoes: 0x1c1c20, hatStyle: 'none', layer: layerOf(show) });
      layerDecals(rig.chest, show); rig.root.scale.setScalar(0.63); animateHuman(rig, { speed: 0 }, 0);
      const g = new THREE.Group(); g.add(rig.root); g.position.set(x, floor + 0.06, zm); g.rotation.y = ryFace; H.detail.add(g);
      H.P(CY(0.25, 0.27, 0.06, 24), 0xc9ced4, x, floor + 0.03, zm); H.block(x, zm, 0.3, 0.3, floor + 1.9);
    }
  });
  if (parts.length) { const m = shopMesh(parts); m.receiveShadow = true; H.detail.add(m); }
  if (decals.length) {
    let n = 0; for (const g of decals) n += g.index ? g.index.count : g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0, ou = 0;
    for (const g0 of decals) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); uv.set(g.attributes.uv.array, ou); o += g.attributes.position.array.length; ou += g.attributes.uv.array.length; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    H.detail.add(new THREE.Mesh(geo, A.mat));
  }
  return { spots, length: len };
}
