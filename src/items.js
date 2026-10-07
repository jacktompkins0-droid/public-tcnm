// items.js — holdable inventory items (Minecraft-event pickaxe, ores, etc.).
// Items show in a bottom bar; equip one to hold it in your right hand while walking.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Catalog: id → display + mesh builder (local space: held upright, tip +Y)
export const ITEM_CATALOG = {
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
  barEl.innerHTML = inv.map((id, i) => {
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
