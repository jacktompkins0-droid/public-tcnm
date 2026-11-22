// backpack.js — press 1 to open the backpack searcher.
// Type a number 1–100 to grab the item from that slot.
// Bought items go into the next available slot.
import { toast } from './hud.js';
import { ITEM_CATALOG } from './items.js';

const SLOTS = 100;
let slots = new Array(SLOTS).fill(null);
let searcherOpen = false;
let inputBuffer = '';
let overlay = null;

function nextSlot() {
  for (let i = 0; i < SLOTS; i++) if (!slots[i]) return i;
  return -1;
}

export function addToBackpack(itemId) {
  const idx = nextSlot();
  if (idx < 0) {
    toast?.('Backpack full (100 slots).', 3000);
    return false;
  }
  slots[idx] = itemId;
  toast?.(`Added to slot ${idx + 1}.`, 2000);
  return true;
}

export function getSlot(n) {
  if (n < 1 || n > SLOTS) return null;
  return slots[n - 1];
}

function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'backpack-searcher';
  overlay.style.cssText = `
    position:fixed; inset:0; background:rgba(8,12,20,0.78); z-index:250;
    display:none; align-items:center; justify-content:center;
    font-family:'Segoe UI',Verdana,sans-serif; color:#fff;
    backdrop-filter:blur(4px);
  `;
  overlay.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(overlay);
  return overlay;
}

function renderSearcher() {
  const el = ensureOverlay();
  if (!searcherOpen) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'flex';
  const n = parseInt(inputBuffer, 10);
  const id = inputBuffer ? getSlot(n) : null;
  const spec = id && ITEM_CATALOG[id];
  const name = spec ? spec.name : (id ? id : (inputBuffer ? 'empty' : ''));
  const emoji = spec?.emoji || (id ? '📦' : '');
  // show a few nearby slots for context
  let nearby = '';
  if (n >= 1 && n <= SLOTS) {
    for (let i = Math.max(1, n - 2); i <= Math.min(SLOTS, n + 2); i++) {
      const sid = getSlot(i);
      const sn = sid && ITEM_CATALOG[sid] ? ITEM_CATALOG[sid].name : (sid || '—');
      const mark = i === n ? '▸ ' : '  ';
      nearby += `<div style="opacity:${i===n?1:0.55};font-size:13px;">${mark}${i}: ${sn}</div>`;
    }
  }
  el.innerHTML = `
    <div style="background:#1c1c1e;padding:28px 32px;border-radius:20px;min-width:340px;
      box-shadow:0 12px 40px rgba(0,0,0,0.5);text-align:center;border:1px solid rgba(255,255,255,0.08);">
      <div style="font-size:28px;margin-bottom:4px;">🎒</div>
      <h2 style="margin:0 0 6px;font-size:20px;">Backpack</h2>
      <p style="margin:0 0 14px;opacity:0.7;font-size:14px;">Type a slot (1–100)</p>
      <div style="font-size:40px;letter-spacing:6px;font-weight:700;min-height:48px;">${inputBuffer || '—'}</div>
      <div style="margin:10px 0;font-size:18px;min-height:28px;">${emoji} ${name}</div>
      <div style="text-align:left;margin:12px auto;max-width:220px;">${nearby}</div>
      <p style="font-size:12px;opacity:0.55;margin-top:14px;">Enter to grab · Esc to close · Backspace to edit</p>
    </div>`;
}

export function initBackpack() {
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Digit1' && !e.repeat && !searcherOpen) {
      searcherOpen = true;
      inputBuffer = '';
      renderSearcher();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!searcherOpen) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape') {
      searcherOpen = false;
      renderSearcher();
      return;
    }
    if (e.code === 'Enter') {
      const n = parseInt(inputBuffer, 10);
      if (!n || n < 1 || n > SLOTS) {
        toast?.('Enter a number from 1 to 100.', 2000);
        return;
      }
      const id = getSlot(n);
      if (id) {
        const spec = ITEM_CATALOG[id];
        toast?.(`Grabbed ${spec?.name || id} from slot ${n}.`, 2500);
        window.__tcnm_equip = id;
      } else {
        toast?.(`Slot ${n} is empty.`, 2000);
      }
      searcherOpen = false;
      renderSearcher();
      return;
    }
    if (e.code === 'Backspace') {
      inputBuffer = inputBuffer.slice(0, -1);
      renderSearcher();
      return;
    }
    if (e.key >= '0' && e.key <= '9') {
      if (inputBuffer.length >= 3) return;
      const next = inputBuffer + e.key;
      const val = parseInt(next, 10);
      if (val > SLOTS) return; // don't allow over 100
      inputBuffer = next;
      renderSearcher();
    }
  }, true); // capture so it feels immediate
}

window.__tcnm_addToBackpack = addToBackpack;
