// backpack.js — press 1 to open the backpack searcher.
// Type a number 1–100 to grab the item from that slot.
// Bought items go into the next available slot.
import { toast } from './hud.js';
import { ITEM_CATALOG } from './items.js';

const SLOTS = 100;
let slots = new Array(SLOTS).fill(null); // item id or null
let searcherOpen = false;
let inputBuffer = '';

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

function renderSearcher() {
  let el = document.getElementById('backpack-searcher');
  if (!el) {
    el = document.createElement('div');
    el.id = 'backpack-searcher';
    el.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:200;
      display:flex;align-items:center;justify-content:center;font-family:sans-serif;color:#fff;`;
    document.body.appendChild(el);
  }
  const preview = inputBuffer ? (getSlot(parseInt(inputBuffer, 10)) || 'empty') : '';
  const name = preview && ITEM_CATALOG[preview] ? ITEM_CATALOG[preview].name : preview;
  el.innerHTML = `
    <div style="background:#1c1c1e;padding:24px;border-radius:16px;min-width:320px;text-align:center;">
      <h2>🎒 Backpack</h2>
      <p>Type a slot number (1–100)</p>
      <div style="font-size:32px;margin:12px 0;letter-spacing:4px;">${inputBuffer || '—'}</div>
      <div style="opacity:0.8;min-height:24px;">${name ? 'Slot ' + inputBuffer + ': ' + name : ''}</div>
      <p style="font-size:13px;margin-top:16px;">Enter to grab · Esc to close</p>
    </div>`;
  el.style.display = searcherOpen ? 'flex' : 'none';
}

export function initBackpack() {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1' && !e.repeat && !searcherOpen) {
      searcherOpen = true;
      inputBuffer = '';
      renderSearcher();
      e.preventDefault();
      return;
    }
    if (!searcherOpen) return;
    if (e.code === 'Escape') {
      searcherOpen = false;
      renderSearcher();
      return;
    }
    if (e.code === 'Enter') {
      const n = parseInt(inputBuffer, 10);
      const id = getSlot(n);
      if (id) {
        toast?.(`Grabbed ${ITEM_CATALOG[id]?.name || id} from slot ${n}.`, 2500);
        // equip hook can be added here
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
    if (e.key >= '0' && e.key <= '9' && inputBuffer.length < 3) {
      inputBuffer += e.key;
      renderSearcher();
    }
  });
}

// expose for purchases
window.__tcnm_addToBackpack = addToBackpack;
