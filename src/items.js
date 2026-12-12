// items.js — holdable inventory items (Block World-event pickaxe, ores, etc.).
// Items show in a bottom bar; equip one to hold it in your right hand while walking.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { LOUNGE_ITEMS } from './loungeitems.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Catalog: id → display + mesh builder (local space: held upright, tip +Y)
const CY = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
// little wheels along both sides of a toy (z positions), axle across x
const toyWheels = (zs, r, y, x, color = 0x17181b) => zs.flatMap((z) => [-1, 1].map((s) => ({ geo: CY(r, r, 0.03, 12), color, x: s * x, y, z, rz: HALF })));
// a toy jet: body along z, nose +z
export const toyJet = (body, tail, engines = 2) => () => bodyMesh([
  { geo: CY(0.07, 0.07, 0.62, 14), color: body, y: 0.3, rx: HALF },
  { geo: new THREE.SphereGeometry(0.07, 14, 10), color: body, y: 0.3, z: 0.31, sz: 1.9 },
  { geo: new THREE.ConeGeometry(0.07, 0.22, 14), color: body, y: 0.315, z: -0.42, rx: -HALF },
  { geo: B(0.1, 0.012, 0.05), color: 0x1d2738, y: 0.345, z: 0.36 },                               // cockpit glass
  { geo: B(1.0, 0.018, 0.17), color: 0xdfe2e6, y: 0.27, z: -0.02 },                                // wing
  { geo: B(0.36, 0.014, 0.1), color: 0xdfe2e6, y: 0.32, z: -0.42 },                                // tailplane
  { geo: B(0.016, 0.2, 0.14), color: tail, y: 0.44, z: -0.42 },                                    // fin
  { geo: B(0.145, 0.02, 0.5), color: tail, y: 0.3, z: 0.0 },                                       // stripe down the side
  ...(engines === 2 ? [-1, 1].map((s) => ({ geo: CY(0.035, 0.03, 0.14, 12), color: 0x9aa1aa, x: s * 0.22, y: 0.235, z: 0.04, rx: HALF }))
    : [-0.34, -0.18, 0.18, 0.34].map((x) => ({ geo: CY(0.03, 0.026, 0.12, 12), color: 0x9aa1aa, x, y: 0.24, z: 0.04, rx: HALF }))),
  { geo: B(0.3, 0.015, 0.12), color: 0x6e5236, y: 0.06 }, { geo: CY(0.012, 0.012, 0.2, 8), color: 0xc9ced4, y: 0.16 },   // display stand
]);

// Catalog: id → display + mesh builder (local space: held upright, tip +Y)
export const ITEM_CATALOG = {
  // ---- from the concession car on the old trains (F at the counter) ----
  snack_popcorn: {
    name: 'Popcorn', emoji: '🍿', desc: 'A striped box of popcorn from the concession car.',
    make: () => bodyMesh([
      { geo: CY(0.085, 0.06, 0.2, 4), color: 0xf2efe6, y: 0.12, ry: Math.PI / 4 },
      ...[0, 1, 2, 3].map((i) => ({ geo: B(0.03, 0.19, 0.004), color: 0xc8281e, x: Math.sin(i * HALF) * 0.052, z: Math.cos(i * HALF) * 0.052, y: 0.12, ry: i * HALF })),
      ...[[0, 0], [0.035, 0.02], [-0.03, 0.03], [0.01, -0.035], [-0.035, -0.02], [0.03, -0.03]].map(([x, z], i) => ({ geo: new THREE.SphereGeometry(0.028, 8, 6), color: i % 2 ? 0xfff4c2 : 0xf7e08a, x, z, y: 0.235 + (i % 3) * 0.012 })),
    ]),
  },
  // ---- toys from the airport Toy Shop and Gift Shop (they live in your backpack) ----
  toy_steam: {
    name: 'Mini Steam Engine', emoji: '🚂', toy: true, desc: 'A little black steam engine from the airport toy shop.',
    make: () => bodyMesh([
      { geo: CY(0.075, 0.075, 0.36, 16), color: 0x1d1e22, y: 0.2, z: 0.08, rx: HALF },            // boiler
      { geo: CY(0.078, 0.078, 0.03, 16), color: 0xc9a23a, y: 0.2, z: 0.2, rx: HALF },             // brass band
      { geo: CY(0.03, 0.022, 0.1, 12), color: 0x1d1e22, y: 0.31, z: 0.2 },                        // chimney
      { geo: new THREE.SphereGeometry(0.035, 12, 8), color: 0xc9a23a, y: 0.285, z: 0.06 },       // dome
      { geo: B(0.18, 0.2, 0.16), color: 0xb8121c, y: 0.24, z: -0.18 },                            // cab
      { geo: B(0.2, 0.02, 0.19), color: 0x1d1e22, y: 0.35, z: -0.18 },
      { geo: B(0.17, 0.03, 0.56), color: 0xb8121c, y: 0.105, z: 0 },                              // running board
      { geo: B(0.16, 0.05, 0.08), color: 0x8a8f96, y: 0.08, z: 0.31, rx: 0.5 },                   // pilot
      ...toyWheels([-0.16, -0.02, 0.12], 0.06, 0.06, 0.095, 0xb8121c), ...toyWheels([0.24], 0.035, 0.035, 0.095),
    ]),
  },
  toy_diesel: {
    name: 'Mini Diesel Engine', emoji: '🚆', toy: true, desc: 'A little blue and yellow diesel.',
    make: () => bodyMesh([
      { geo: B(0.15, 0.15, 0.4), color: 0x1d3f8f, y: 0.19, z: 0.05 },                             // hood
      { geo: B(0.17, 0.2, 0.14), color: 0x1d3f8f, y: 0.215, z: -0.2 },                            // cab
      { geo: B(0.172, 0.06, 0.1), color: 0x9fd8f0, y: 0.27, z: -0.2 },
      { geo: B(0.152, 0.03, 0.62), color: 0xf2c12e, y: 0.14, z: 0 },                              // stripe
      { geo: B(0.17, 0.03, 0.66), color: 0x2b2f36, y: 0.105, z: 0 },
      { geo: CY(0.03, 0.03, 0.02, 12), color: 0x4a4f57, y: 0.27, z: 0.1 }, { geo: CY(0.03, 0.03, 0.02, 12), color: 0x4a4f57, y: 0.27, z: 0.2 },
      ...toyWheels([-0.22, -0.12, 0.12, 0.22], 0.042, 0.042, 0.09),
    ]),
  },
  toy_bullet: {
    name: 'Mini Speed Train', emoji: '🚄', toy: true, desc: 'A little white high-speed train.',
    make: () => bodyMesh([
      { geo: CY(0.075, 0.075, 0.44, 16), color: 0xf2f2f2, y: 0.14, z: -0.06, rx: HALF, sx: 1, sz: 1 },
      { geo: new THREE.SphereGeometry(0.075, 16, 10), color: 0xf2f2f2, y: 0.14, z: 0.16, sz: 2.6 },
      { geo: B(0.153, 0.03, 0.5), color: 0x1f78d1, y: 0.13, z: -0.02 },
      { geo: B(0.09, 0.01, 0.1), color: 0x1d2738, y: 0.19, z: 0.2, rx: 0.5 },
      ...toyWheels([-0.2, -0.1, 0.06, 0.16], 0.03, 0.045, 0.07),
    ]),
  },
  toy_jet: { name: 'Mini Jet', emoji: '✈️', toy: true, desc: 'A little airliner on a stand.', make: toyJet(0xf4f4f4, 0x1f4d7a, 2) },
  toy_jumbo: { name: 'Mini Jumbo Jet', emoji: '🛫', toy: true, desc: 'A little four-engine jumbo on a stand.', make: toyJet(0xf4f4f4, 0xc0392b, 4) },
  toy_prop: {
    name: 'Mini Propeller Plane', emoji: '🛩', toy: true, desc: 'A little yellow propeller plane.',
    make: () => bodyMesh([
      { geo: CY(0.06, 0.035, 0.5, 14), color: 0xf2c12e, y: 0.3, z: -0.05, rx: -HALF },
      { geo: new THREE.SphereGeometry(0.06, 14, 10), color: 0xc0392b, y: 0.3, z: 0.2, sz: 1.2 },
      { geo: B(0.8, 0.02, 0.16), color: 0xf2c12e, y: 0.37, z: 0.08 },                              // high wing
      { geo: B(0.28, 0.014, 0.09), color: 0xf2c12e, y: 0.31, z: -0.28 }, { geo: B(0.014, 0.14, 0.1), color: 0xc0392b, y: 0.38, z: -0.28 },
      { geo: B(0.3, 0.012, 0.03), color: 0x17181b, y: 0.3, z: 0.28, rz: 0.5 },                      // propeller
      { geo: B(0.09, 0.05, 0.12), color: 0x9fd8f0, y: 0.345, z: 0.1 },
      ...toyWheels([0.1], 0.03, 0.2, 0.09),
      { geo: B(0.3, 0.015, 0.12), color: 0x6e5236, y: 0.06 }, { geo: CY(0.012, 0.012, 0.2, 8), color: 0xc9ced4, y: 0.16 },
    ]),
  },
  pickaxe: {
    name: 'Iron Pickaxe', emoji: '⛏',
    desc: 'Mine ore blocks at the caves!',
    make() {
      return bodyMesh([
        { geo: B(0.12, 1.1, 0.12), color: 0x6e5236, y: 0.55 },           // handle
        { geo: B(0.7, 0.22, 0.18), color: 0x9aa0a8, y: 1.15 },            // head
        { geo: B(0.18, 0.28, 0.18), color: 0x7a8088, y: 1.2, x: 0.28 },
        { geo: B(0.18, 0.18, 0.18), color: 0x7a8088, y: 1.05, x: -0.28 },
      ]);
    },
  },
  diamond_pick: {
    name: 'Diamond Pickaxe', emoji: '💎',
    desc: 'Mines faster! Event grand prize tool.',
    make() {
      return bodyMesh([
        { geo: B(0.12, 1.1, 0.12), color: 0x6e5236, y: 0.55 },
        { geo: B(0.72, 0.24, 0.2), color: 0x3de0ff, y: 1.15 },
        { geo: B(0.2, 0.3, 0.2), color: 0x7ee8ff, y: 1.22, x: 0.3 },
        { geo: B(0.18, 0.18, 0.18), color: 0x7ee8ff, y: 1.05, x: -0.28 },
      ]);
    },
  },
  torch: {
    name: 'Torch', emoji: '🕯',
    desc: 'A warm mining torch.',
    make() {
      return bodyMesh([
        { geo: B(0.1, 0.7, 0.1), color: 0x6e5236, y: 0.35 },
        { geo: B(0.18, 0.28, 0.18), color: 0xf2c12e, y: 0.85 },
        { geo: B(0.12, 0.12, 0.12), color: 0xff8c42, y: 1.02 },
      ]);
    },
  },
  coal: {
    name: 'Coal', emoji: '⬛',
    desc: 'Mined coal ore.',
    make() {
      return bodyMesh([
        { geo: B(0.35, 0.35, 0.35), color: 0x2a2a2e, y: 0.2 },
        { geo: B(0.2, 0.2, 0.2), color: 0x1a1a1c, y: 0.35, x: 0.1 },
      ]);
    },
  },
  iron: {
    name: 'Iron Ingot', emoji: '⬜',
    desc: 'Mined iron ore.',
    make() {
      return bodyMesh([
        { geo: B(0.4, 0.18, 0.28), color: 0xc9cdd4, y: 0.15 },
        { geo: B(0.38, 0.12, 0.26), color: 0xa8acb4, y: 0.28 },
      ]);
    },
  },
  gold: {
    name: 'Gold Ingot', emoji: '🟨',
    desc: 'Mined gold ore.',
    make() {
      return bodyMesh([
        { geo: B(0.4, 0.18, 0.28), color: 0xf2c12e, y: 0.15 },
        { geo: B(0.38, 0.12, 0.26), color: 0xd4af37, y: 0.28 },
      ]);
    },
  },
  diamond: {
    name: 'Diamond', emoji: '💎',
    desc: 'Rare mined diamond!',
    make() {
      return bodyMesh([
        { geo: new THREE.OctahedronGeometry(0.28, 0), color: 0x3de0ff, y: 0.3 },
      ]);
    },
  },
  emerald: {
    name: 'Emerald', emoji: '💚',
    desc: 'A shiny emerald.',
    make() {
      return bodyMesh([
        { geo: new THREE.OctahedronGeometry(0.26, 0), color: 0x2ecc71, y: 0.28 },
      ]);
    },
  },
  craft_table: {
    name: 'Crafting Table', emoji: '🧰',
    desc: 'A blocky crafting bench (souvenir).',
    make() {
      return bodyMesh([
        { geo: B(0.55, 0.55, 0.55), color: 0x8b5a2b, y: 0.3 },
        { geo: B(0.5, 0.08, 0.5), color: 0x6e4220, y: 0.58 },
      ]);
    },
  },
  spy_badge: {
    name: 'Official Spy Badge', emoji: '🕵',
    desc: 'Opens the ultra-secret subway door under Austin!',
    make() {
      return bodyMesh([
        { geo: B(0.55, 0.7, 0.08), color: 0x1a1c28, y: 0.4 },
        { geo: B(0.48, 0.48, 0.1), color: 0x3de0ff, y: 0.42 },
        { geo: B(0.28, 0.28, 0.12), color: 0xf2c12e, y: 0.42 },
        { geo: B(0.12, 0.18, 0.06), color: 0x9aa0a8, y: 0.78 }, // clip
      ]);
    },
  },
};
// the airport lounges' free drinks and grand prix merchandise (loungeitems.js)
Object.assign(ITEM_CATALOG, LOUNGE_ITEMS);

function bodyMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

/** Build a hand-held mesh for an item id (or null). */
export function makeHeldItem(itemId) {
  const spec = ITEM_CATALOG[itemId];
  if (!spec || !spec.make) return null;
  const mesh = spec.make();
  mesh.scale.setScalar(0.85);
  return mesh;
}

// --- inventory HUD (bottom bar) ----------------------------------------------
let barEl = null;
let onEquip = null;

export function initItemBar(handlers = {}) {
  onEquip = handlers.onEquip || null;
  if (barEl) return;
  barEl = document.createElement('div');
  barEl.id = 'item-bar';
  barEl.style.cssText = `position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:36;
    display:none;gap:8px;padding:8px 12px;background:rgba(12,20,30,0.82);border:2px solid rgba(90,200,120,0.55);
    border-radius:14px;font:700 13px 'Segoe UI',Verdana,sans-serif;color:#eaf6ff;
    box-shadow:0 3px 14px rgba(0,0,0,0.4);align-items:center;max-width:96vw;flex-wrap:wrap;justify-content:center;`;
  document.body.appendChild(barEl);
}

/**
 * @param {string[]} inv — owned item ids
 * @param {string|null} equipped — currently held id
 */
export function setItemBar(inv, equipped) {
  if (!barEl) initItemBar();
  if (!inv || !inv.length) {
    barEl.style.display = 'none';
    barEl.innerHTML = '';
    return;
  }
  barEl.style.display = 'flex';
  barEl.innerHTML = `<div title="Your backpack" style="font-size:22px;padding:0 4px;">🎒</div>` + inv.map((id, i) => {
    const spec = ITEM_CATALOG[id] || { name: id, emoji: '📦' };
    const on = equipped === id;
    return `<button data-id="${id}" type="button" style="
      min-width:52px;padding:8px 10px;border-radius:12px;cursor:pointer;
      border:2px solid ${on ? '#5ee0a0' : 'rgba(255,255,255,0.25)'};
      background:${on ? 'rgba(46,160,90,0.85)' : 'rgba(255,255,255,0.08)'};
      color:#fff;font:700 14px inherit;">
      <div style="font-size:20px;line-height:1;">${spec.emoji || '📦'}</div>
      <div style="font-size:10px;opacity:.9;margin-top:2px;">${i + 1}</div>
    </button>`;
  }).join('') +
  `<button data-id="" type="button" style="padding:8px 12px;border-radius:12px;border:2px solid rgba(255,255,255,0.2);
    background:rgba(0,0,0,0.25);color:#ccc;font:700 12px inherit;cursor:pointer;">Hands empty</button>`;

  barEl.querySelectorAll('button').forEach((b) => {
    const go = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = b.dataset.id || null;
      if (onEquip) onEquip(id || null);
    };
    b.addEventListener('click', go);
    b.addEventListener('touchstart', go, { passive: false });
  });
}

export function hideItemBar() {
  if (barEl) barEl.style.display = 'none';
}
