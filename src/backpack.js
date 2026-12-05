// backpack.js — the backpack: a hundred numbered slots that keep what you buy (remembered between visits).
//
// Press 1, type a slot number from 1 to 100, and you see that slot:
//   • something is in it: its name and picture, and E (or Enter) takes it out into your hand
//   • it is empty: E (or Enter) puts what you are holding into it
// W puts on a shirt or hat straight from its slot. Esc closes, Backspace rubs out. Things bought in the shops go into the first empty slot.
//
//   initBackpack(api)   api: { held() -> item id in your hand or null, give(id) puts an item in your hand,
//                              drop(id) takes it out of your hand and off the item bar, toast(text, ms) }
import { toast as hudToast } from './hud.js';
import { ITEM_CATALOG } from './items.js';

const SLOTS = 100, KEY = 'tcnm_backpack';
let slots = new Array(SLOTS).fill(null);
try { const raw = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(raw)) for (let i = 0; i < SLOTS; i++) slots[i] = raw[i] && ITEM_CATALOG[raw[i]] ? raw[i] : null; } catch (e) { /* start empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(slots)); } catch (e) { /* this visit only */ } };
let api = null, open = false, typed = '', overlay = null, started = false;
const say = (t, ms) => (api && api.toast ? api.toast(t, ms) : hudToast && hudToast(t, ms));

// things already in the catalogue when the game starts are checked again once the shops have added theirs
export function reloadBackpack() {
  try { const raw = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(raw)) for (let i = 0; i < SLOTS; i++) slots[i] = raw[i] && ITEM_CATALOG[raw[i]] ? raw[i] : null; } catch (e) { /* keep */ }
}
export function addToBackpack(itemId, quiet = false) {
  const i = slots.indexOf(null);
  if (i < 0) { say('🎒 Your backpack is full (100 slots). Take something out first.', 3500); return -1; }
  slots[i] = itemId; save();
  if (!quiet) say(`🎒 In slot ${i + 1}.`, 2000);
  return i + 1;
}
// take out up to max things that pass keep(id), first slots first (the display rooms put them on show)
export function takeFromBackpack(keep, max = SLOTS) {
  const out = [];
  for (let i = 0; i < SLOTS && out.length < max; i++) if (slots[i] && keep(slots[i])) { out.push(slots[i]); slots[i] = null; }
  if (out.length) save();
  return out;
}
export const getSlot = (n) => (n >= 1 && n <= SLOTS ? slots[n - 1] : null);
export const backpackHas = (id) => slots.includes(id);
export const backpackCount = () => slots.filter(Boolean).length;
export const backpackItems = () => slots.filter(Boolean);

function draw() {
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'backpack-searcher';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(8,12,20,.78);z-index:250;display:none;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;color:#fff';
    overlay.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(overlay);
  }
  if (!open) { overlay.style.display = 'none'; return; }
  overlay.style.display = 'flex';
  const n = parseInt(typed, 10), valid = n >= 1 && n <= SLOTS, id = valid ? getSlot(n) : null, spec = id && ITEM_CATALOG[id];
  const held = api && api.held ? api.held() : null, heldSpec = held && ITEM_CATALOG[held];
  let body = '<div style="opacity:.6;font-size:15px;min-height:54px">Type a slot number, 1 to 100</div>';
  const pic = valid && spec && api && api.picture ? api.picture(id) : null;
  if (valid && spec) body = (pic ? `<img src="${pic}" width="140" height="140" style="display:block;margin:0 auto;border-radius:14px;background:radial-gradient(circle,#3a4250,#1c1c1e 70%)">` : `<div style="font-size:44px;line-height:1">${spec.emoji || '📦'}</div>`) + `${api && api.wearable && api.wearable(id) ? '<div style="font-size:13px;color:#9fe6ff;margin-top:4px">W to take it out and put it on</div>' : ''}<div style="font-size:18px;font-weight:700;margin:4px 0">${spec.name}</div><div style="font-size:13px;opacity:.7">${spec.desc || ''}</div><div style="margin-top:10px;font-size:15px;color:#ffd23b">Press E to take it out</div>`;
  else if (valid) body = `<div style="font-size:18px;opacity:.75;margin:8px 0">Slot ${n} is empty</div>` + (heldSpec ? `<div style="font-size:15px;color:#ffd23b">Press E to put your ${heldSpec.emoji || ''} ${heldSpec.name} in here</div>` : '<div style="font-size:13px;opacity:.6">Hold something (tap it on the bar at the bottom) and you can put it in here.</div>');
  let near = '';
  if (valid) for (let i = Math.max(1, n - 3); i <= Math.min(SLOTS, n + 3); i++) { const s = getSlot(i), sp = s && ITEM_CATALOG[s]; near += `<div style="opacity:${i === n ? 1 : 0.5};font-size:13px;text-align:left">${i === n ? '▸' : '&nbsp;'} ${i}: ${sp ? (sp.emoji || '') + ' ' + sp.name : '—'}</div>`; }
  overlay.innerHTML = `<div style="background:#1c1c1e;padding:26px 30px;border-radius:20px;min-width:360px;text-align:center;border:1px solid rgba(255,255,255,.08)">
    <div style="font-size:26px">🎒</div><div style="font-size:19px;font-weight:700">Backpack <span style="opacity:.5;font-size:13px">${backpackCount()} of ${SLOTS} used</span></div>
    <div style="font-size:42px;letter-spacing:6px;font-weight:700;min-height:52px;margin:8px 0">${typed || '—'}</div>${body}
    <div style="margin:12px auto 0;max-width:240px">${near}</div>
    <div style="font-size:12px;opacity:.5;margin-top:12px">E or Enter to use the slot · Backspace to rub out · Esc to close</div></div>`;
}
function useSlot() {
  const n = parseInt(typed, 10);
  if (!(n >= 1 && n <= SLOTS)) { say('🎒 Type a number from 1 to 100.', 2000); return; }
  const id = getSlot(n);
  if (id) {                                              // take it out
    slots[n - 1] = null; save();
    if (api && api.give) api.give(id);
    say(`🎒 You took the ${ITEM_CATALOG[id].name} out of slot ${n}.`, 2800);
  } else {                                               // put what you hold in
    const held = api && api.held ? api.held() : null;
    if (!held) { say(`🎒 Slot ${n} is empty, and your hands are empty too.`, 2600); return; }
    slots[n - 1] = held; save();
    if (api.drop) api.drop(held);
    say(`🎒 Your ${ITEM_CATALOG[held].name} is in slot ${n}.`, 2800);
  }
  open = false; draw();
}
export function initBackpack(a) {
  if (a) api = a;
  if (started) return;
  started = true;
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Digit1' && !e.repeat && !open) { open = true; typed = ''; draw(); e.preventDefault(); e.stopPropagation(); return; }
    if (!open) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { open = false; draw(); return; }
    if (e.code === 'Enter' || e.code === 'KeyE') { useSlot(); return; }
    if (e.code === 'Backspace') { typed = typed.slice(0, -1); draw(); return; }
    if (e.code === 'KeyW') { const n = parseInt(typed, 10), id = getSlot(n); if (id && api && api.wearable && api.wearable(id)) { useSlot(); if (api.wear) api.wear(id); } return; }
    if (e.key >= '0' && e.key <= '9') { const next = typed + e.key; if (next.length <= 3 && parseInt(next, 10) <= SLOTS && parseInt(next, 10) >= 1) { typed = next; draw(); } }
  }, true);
}
window.__tcnm_addToBackpack = addToBackpack;
