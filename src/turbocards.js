// turbocards.js — TURBO ATTACKS trading cards on screen: the card faces, the counter where you buy and open packs,
// sorting a pack ten cards at a time (check the ones to keep, the rest go to the archive), your binder, the archive,
// and the Collector's Wall texture that the card stores hang up (cotatrackside.js). The rules are in turboattacks.js.
//
//   getTurboCards()            the one card system for the whole game (made on first use):
//     .openCounter(ctx, store) the counter screen (buy packs through Phone Pay, open them, sort them, look at the binder)
//     .openBinder()            straight to the binder (the Collector's Wall's E)
//     .kept()                  ids of the cards you kept (one each, in set order)
//     .cardCanvas(id, w)       a canvas of one card's face, w px wide (cached)
//     .wallTexture(cols, rows) a CanvasTexture of the kept cards in a grid; redraws itself when the collection changes
//     .onChange(fn)            called whenever the collection changes
//     .collection              turboattacks.js createCollection (state, buy, open, toggle, nextSection, finish ...)
//
// Card pictures are drawn from the game's own models with storeplay.js snapshot(): each driver in their team's race
// suit and helmet (the gfx/human.js rig), each car with gfx/f1car.js buildF1Car. Pictures are made the first time a
// card is shown and kept (about 45 of them for the whole set), so a 1000-card case only ever draws ten at a time.
import * as THREE from 'three';
import { stockRefusal, stockBought } from './stockrule.js';
import { CARDS, CARD, TIERS, PACKS, packOf, rankOf, RARE_RANK, rareSummary, createCollection, SECTION, tierLabel, chaseCards } from './turboattacks.js';
import { snapshot } from './storeplay.js';
import { buildF1Car } from './gfx/f1car.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const lum = (c) => (((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114) / 255;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ the pictures
const pics = new Map();
function artKey(x) {
  if (x.kind === 'driver' || x.kind === 'stat' || x.kind === 'pit') return 'd_' + (x.code || x.team);
  if (x.kind === 'head') return 'h_' + x.team + '_' + x.name;
  if (x.kind === 'car' || x.kind === 'race') return 'c_' + x.team;
  return 'l_' + x.model;
}
function picture(x) {
  const key = artKey(x);
  if (pics.has(key)) return pics.get(key);
  let cv = null, obj = null;
  try {
    if (x.kind === 'driver' || x.kind === 'stat' || x.kind === 'pit' || x.kind === 'head') {
      // in the race suit, helmet on, gloves on: the team's colours from top to toe
      const rig = makeRig();
      dressRig(rig, { shirt: x.c, pants: x.c, skin: 0x17181b, hair: 0x17181b, shoes: x.a, shortSleeve: false, hatStyle: 'racing', hatColor: x.helmet });
      animateHuman(rig, { speed: 0 }, 0);
      obj = new THREE.Group(); obj.add(rig.root);
      cv = snapshot(obj, 300, 300, { yaw: 0.45, pitch: 0.08, fill: 0.92 });
    } else {
      obj = buildF1Car({ base: x.c, accent: x.a, style: x.style ?? 0, number: x.num, helmet: x.helmet, wheels: 'fixed', model: x.model || null });
      cv = snapshot(obj, 400, 260, { yaw: 0.9, pitch: 0.22, fill: 0.95 });
    }
  } catch (e) { cv = null; }
  if (obj) obj.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
  if (cv) pics.set(key, cv);                         // (no renderer yet: try again next time)
  return cv;
}

// ------------------------------------------------------------------ a card face (2.5 x 3.5 in, so 5:7)
const faces = new Map();
export function drawCard(g, x, W, H, pic) {
  const T = TIERS[x.tier], r = W * 0.05;
  const rr = (X, Y, w, h, rad) => { g.beginPath(); g.moveTo(X + rad, Y); g.arcTo(X + w, Y, X + w, Y + h, rad); g.arcTo(X + w, Y + h, X, Y + h, rad); g.arcTo(X, Y + h, X, Y, rad); g.arcTo(X, Y, X + w, Y, rad); g.closePath(); };
  // the border: silver for a common card, a rainbow holo for rare, gold for super rare and legends, fire for Golden Turbo
  let bd;
  if (x.tier === 'rare') { bd = g.createLinearGradient(0, 0, W, H); ['#7fe7ff', '#b88cff', '#ff9ad5', '#ffe38a', '#8affc1', '#7fe7ff'].forEach((c, i, a) => bd.addColorStop(i / (a.length - 1), c)); }
  else if (x.tier === 'super') { bd = g.createLinearGradient(0, 0, W, H); bd.addColorStop(0, '#8a6a12'); bd.addColorStop(0.35, '#ffe08a'); bd.addColorStop(0.6, '#c99a1e'); bd.addColorStop(1, '#fff2c0'); }
  else if (x.tier === 'ultra') { bd = g.createLinearGradient(0, H, W, 0); bd.addColorStop(0, '#7a1200'); bd.addColorStop(0.4, '#ff5a1f'); bd.addColorStop(0.7, '#ffd23b'); bd.addColorStop(1, '#fff6c8'); }
  else bd = '#c9ced6';
  g.fillStyle = bd; rr(0, 0, W, H, r); g.fill();
  const m = W * 0.045, iw = W - 2 * m, ih = H - 2 * m;
  // the inside: the team's colour fading to dark, speed lines
  const bg = g.createLinearGradient(0, m, 0, m + ih); bg.addColorStop(0, hex(x.c)); bg.addColorStop(0.62, hex(x.c)); bg.addColorStop(1, '#0b0c0f');
  g.save(); rr(m, m, iw, ih, r * 0.6); g.clip(); g.fillStyle = bg; g.fillRect(m, m, iw, ih);
  // layout-specific backgrounds inspired by Card Maker-style cards (portrait, helmet, rays, graphic)
  if (x.layout === 'rays') {
    g.strokeStyle = lum(x.c) > 0.6 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.15)'; g.lineWidth = W * 0.015;
    for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(W / 2, m + ih * 0.45); g.lineTo(m + Math.cos(i / 20 * Math.PI * 2) * iw * 0.8, m + Math.sin(i / 20 * Math.PI * 2) * ih * 0.5); g.stroke(); }
  } else if (x.layout === 'graphic') {
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 8; i++) g.fillRect(m + i * iw / 8, m, iw / 16, ih);
  } else {
    g.strokeStyle = lum(x.c) > 0.6 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.09)'; g.lineWidth = W * 0.02;
    for (let i = -6; i < 14; i++) { g.beginPath(); g.moveTo(m + i * W * 0.12, m + ih); g.lineTo(m + i * W * 0.12 + W * 0.5, m); g.stroke(); }
  }
  g.fillStyle = hex(x.a); g.fillRect(m, m + ih * 0.66, iw, ih * 0.018);
  // the picture — framed differently by layout
  let py = m + ih * 0.12, ph = ih * 0.54;
  if (x.layout === 'helmet') { py = m + ih * 0.08; ph = ih * 0.62; }
  else if (x.layout === 'portrait') { py = m + ih * 0.15; ph = ih * 0.48; }
  if (pic) { const k = Math.min(iw / pic.width, ph / pic.height), dw = pic.width * k, dh = pic.height * k; g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = W * 0.04; g.drawImage(pic, m + (iw - dw) / 2, py + (ph - dh) / 2, dw, dh); g.restore(); }
  else { g.fillStyle = 'rgba(255,255,255,.35)'; g.font = `${W * 0.32}px "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(x.kind === 'pit' ? '⏱️' : x.kind === 'head' ? '🎙️' : x.kind === 'driver' || x.kind === 'stat' ? '⛑️' : '🏎️', W / 2, py + ph / 2); }
  // holo shine over the whole card
  if (x.tier !== 'common') { const sh = g.createLinearGradient(m, m, m + iw, m + ih); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,.22)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(m, m, iw, ih); }
  // the top bar: TURBO ATTACKS, the number
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(m, m, iw, ih * 0.095);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ff5a1f'; g.font = `italic 900 ${W * 0.072}px "Segoe UI", Verdana, sans-serif`; g.fillText('TURBO ATTACKS', m + W * 0.03, m + ih * 0.05);
  g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = `800 ${W * 0.06}px "Segoe UI", Verdana, sans-serif`; g.fillText(x.kind === 'pit' ? x.name : x.kind === 'legend' ? `${x.year}` : x.num != null ? `${x.num}` : '', m + iw - W * 0.03, m + ih * 0.05);
  g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(m, m + ih * 0.60, iw, ih * 0.40);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  const title = (x.kind === 'legend' ? x.driver : x.name).toUpperCase(); let fs = W * 0.072; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(title).width > iw * 0.92 && fs > 8) { fs -= 1; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; }
  g.fillText(title, W / 2, m + ih * 0.68);
  g.fillStyle = 'rgba(255,255,255,.88)'; g.font = `600 ${W * 0.038}px "Segoe UI", Verdana, sans-serif`;
  const line2 = x.kind === 'pit' ? `${x.driver} · ${x.race}` : x.kind === 'head' ? `${x.team} · ${x.role}` : x.kind === 'race' ? `Round ${x.round} · 2026` : x.kind === 'stat' ? (x.sheet === 'career' ? x.career.line : `2026 · ${x.wins} wins · ${x.pods} podiums`) : x.kind === 'driver' ? `${x.team} · ${x.car}` : x.kind === 'legend' ? x.name : `${x.team} · 2026 car`;
  g.fillText(line2, W / 2, m + ih * 0.755);
  let line3 = '';
  if (x.kind === 'driver') line3 = `2026   ${x.wins} WINS   ·   ${x.pods} PODIUMS`;
  else if (x.kind === 'stat' && x.sheet === 'career') line3 = x.career.poles != null ? `${x.career.wins} WINS · ${x.career.poles} POLES` : (x.career.fromPole ? `${x.career.fromPole} WINS FROM POLE` : x.career.line);
  else if (x.kind === 'pit') line3 = (x.note || 'FASTEST PIT STOP').toUpperCase();
  else if (x.kind === 'race') line3 = 'CALENDAR CARD';
  if (line3) { g.fillStyle = '#ffd23b'; g.font = `800 ${W * 0.036}px "Segoe UI", Verdana, sans-serif`; g.fillText(line3, W / 2, m + ih * 0.83); }
  g.fillStyle = T.col; g.font = `800 ${W * 0.04}px "Segoe UI", Verdana, sans-serif`; g.fillText((tierLabel(x) || x.ver || T.name).toUpperCase(), W / 2, m + ih * 0.90);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `600 ${W * 0.032}px "Segoe UI", Verdana, sans-serif`; g.fillText(`${x.no} / ${CARDS.length} · 2026 SERIES`, W / 2, m + ih * 0.96);
  g.restore();
}
export function cardCanvas(id, w = 200) {
  const key = id + '|' + w;
  if (faces.has(key)) return faces.get(key);
  const x = CARD[id]; if (!x) return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(w * 1.4);
  const pic = picture(x);
  drawCard(cv.getContext('2d'), x, cv.width, cv.height, pic);
  if (pic) faces.set(key, cv);
  return cv;
}
const urls = new Map();
function cardURL(id, w) { const k = id + '|' + w; if (urls.has(k)) return urls.get(k); const cv = cardCanvas(id, w); const u = cv ? cv.toDataURL('image/png') : ''; if (faces.has(k)) urls.set(k, u); return u; }

// ------------------------------------------------------------------ the one card system
let SYS = null;
export function getTurboCards() {
  if (SYS) return SYS;
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* this visit only */ } } };
  const col = createCollection(store);
  const walls = [];
  const kept = () => col.keptIds();
  function drawWall(w) {
    const g = w.cv.getContext('2d'), { cols, rows } = w, cw = w.cv.width / cols, ch = w.cv.height / rows;
    g.fillStyle = '#101216'; g.fillRect(0, 0, w.cv.width, w.cv.height);
    const ids = kept().sort((p, q) => rankOf(q) - rankOf(p) || CARD[p].no - CARD[q].no).slice(0, cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const X = (i % cols) * cw + cw * 0.08, Y = Math.floor(i / cols) * ch + ch * 0.05, W = cw * 0.84, H = ch * 0.9;
      if (i < ids.length) { const c = cardCanvas(ids[i], 160); if (c) g.drawImage(c, X, Y, W, H); }
      else { g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(X, Y, W, H); g.setLineDash([]); }
    }
    w.tex.needsUpdate = true;
  }
  let pending = false;
  col.onChange(() => { if (pending) return; pending = true; setTimeout(() => { pending = false; for (const w of walls) drawWall(w); for (const f of SYS.listeners) try { f(); } catch (e) { /* theirs */ } }, 0); });

  // ---------------------------------------------------------------- the screen
  let ui = null;
  function close() { if (!ui) return; window.removeEventListener('keydown', ui.kd, true); window.removeEventListener('keyup', ui.ku, true); ui.el.remove(); ui = null; }
  function open(view, ctx, storeName) {
    close();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* none */ }
    const el = document.createElement('div');
    el.id = 'turbo-cards';
    el.style.cssText = 'position:fixed;inset:0;z-index:10003;background:radial-gradient(circle at 50% 0,#2a1208,#07080b 70%);color:#fff;font-family:"Segoe UI",Verdana,sans-serif;display:flex;flex-direction:column;align-items:center;overflow:auto';
    for (const ev of ['pointerdown', 'mousedown', 'wheel', 'touchstart', 'click']) el.addEventListener(ev, (e) => e.stopPropagation());
    const kd = (e) => { if (window.__tcnmApplePayOpen || document.getElementById('applepay-sheet')) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };
    const ku = (e) => { if (document.getElementById('applepay-sheet')) return; e.stopImmediatePropagation(); };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    document.body.appendChild(el);
    ui = { el, kd, ku, view, ctx, storeName, page: 0, reveal: null };
    paint();
  }
  const btn = (act, label, style = '') => `<button data-act="${act}" style="background:#ff5a1f;color:#fff;border:0;border-radius:10px;padding:9px 14px;font:700 14px "Segoe UI",Verdana,sans-serif;cursor:pointer;margin:3px;${style}">${label}</button>`;
  const ghost = (act, label) => btn(act, label, 'background:#2a2d34');
  function paint() {
    if (!ui) return;
    const s = col.state, v = ui.view;
    const tabs = [['shop', '🛒 Packs'], ['open', s.sorting ? '🃏 Sorting…' : '🃏 Open'], ['need', '🎯 Still need'], ['binder', `📒 My cards (${col.keptIds().length})`], ['archive', `🗄️ Archive (${col.archiveIds().length})`]]
      .map(([k, l]) => `<button data-tab="${k}" style="background:${v === k ? '#ff5a1f' : '#1c1e24'};color:#fff;border:0;border-radius:18px;padding:7px 14px;font:700 13px "Segoe UI",Verdana,sans-serif;cursor:pointer;margin:0 3px">${l}</button>`).join('');
    let body = '';
    if (v === 'shop') {
      const sealed = {}; for (const p of s.unopened) sealed[p.size] = (sealed[p.size] || 0) + 1;
      const chase = chaseCards(), have = chase.filter((c) => col.owned(c.id) > 0).length;
      body = `<div style="max-width:880px;text-align:center"><p style="color:#c9ced6;margin:4px 0 14px">${CARDS.length} cards. A rare is about 1 in 1,000: holos, 2026 stat sheets, career cards, team heads, and pit stops. The 1.80s pit record and Golden Turbos are rarer still. You have ${have} of ${chase.length} chase cards.</p>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px">${PACKS.map((p) => `<div style="background:#16181d;border:2px solid #2c2f37;border-radius:14px;padding:12px;width:150px">
          <div style="height:110px;border-radius:10px;background:linear-gradient(160deg,#ff5a1f,#7a1200 60%,#17181b);display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:inset 0 0 0 3px #ffd23b55">
            <div style="font:italic 900 15px "Segoe UI",Verdana,sans-serif;letter-spacing:.5px">TURBO ATTACKS</div><div style="font:900 34px "Segoe UI",Verdana,sans-serif">${p.size}</div><div style="font:700 11px "Segoe UI",Verdana,sans-serif;opacity:.8">CARDS</div></div>
          <div style="font:700 13px "Segoe UI",Verdana,sans-serif;margin:8px 0 2px">${esc(p.name)}</div><div style="color:#ffd23b;font:800 15px "Segoe UI",Verdana,sans-serif">${p.price} 🪙</div>
          ${btn('buy:' + p.size, 'Buy')}${sealed[p.size] ? `<div style="font-size:12px;color:#8affc1">${sealed[p.size]} sealed</div>${btn('open:' + p.size, 'Open one', 'background:#1f9a4a')}` : ''}</div>`).join('')}</div>
        <p style="color:#8e939c;font-size:12px;margin-top:14px">${s.opened} packs opened · ${s.total} cards pulled · ${col.setDone()} of ${CARDS.length} different cards in your collection</p></div>`;
    } else if (v === 'open') {
      if (!s.sorting) {
        body = s.unopened.length ? `<p>You have ${s.unopened.length} sealed pack${s.unopened.length > 1 ? 's' : ''}.</p>${[...new Set(s.unopened.map((p) => p.size))].map((n) => btn('open:' + n, `Open a ${n}-card pack`)).join('')}` : `<p>No sealed packs. Buy one on the Packs tab.</p>${btn('tab:shop', 'Buy a pack')}`;
      } else {
        const sec = col.section(), so = s.sorting, nSec = Math.ceil(so.cards.length / SECTION);
        const rev = ui.reveal ? `<div style="background:linear-gradient(90deg,#7a1200,#ff5a1f,#7a1200);border-radius:12px;padding:10px 18px;margin-bottom:10px;font:800 16px "Segoe UI",Verdana,sans-serif;text-align:center">${ui.reveal}</div>` : '';
        body = `${rev}<div style="text-align:center;color:#c9ced6;margin-bottom:6px">Section ${so.at / SECTION + 1} of ${nSec} · ${so.size}-card pack · tap a card to check it. Checked cards are kept and put on show; the others go to your archive.</div>
          <div style="display:grid;grid-template-columns:repeat(5,150px);gap:12px;justify-content:center">${sec.cards.map((id, k) => {
            const on = sec.checked.includes(k), x = CARD[id];
            if (!x) return '';
            return `<div data-card="${k}" style="cursor:pointer;position:relative;border-radius:10px;outline:${on ? '4px solid #26d07c' : '2px solid transparent'};outline-offset:2px">
              <img src="${cardURL(id, 200)}" style="width:150px;height:210px;display:block;border-radius:8px">
              <div style="position:absolute;top:6px;right:6px;width:26px;height:26px;border-radius:50%;background:${on ? '#26d07c' : 'rgba(0,0,0,.55)'};border:2px solid #fff;font:900 16px/22px "Segoe UI",Verdana,sans-serif;text-align:center">${on ? '✓' : ''}</div>
              ${rankOf(id) >= RARE_RANK ? `<div style="position:absolute;left:6px;top:6px;background:${TIERS[x.tier].col};color:#111;border-radius:6px;padding:1px 5px;font:800 9px "Segoe UI",Verdana,sans-serif;max-width:110px;white-space:nowrap;overflow:hidden">${tierLabel(x)}</div>` : ''}</div>`; }).join('')}</div>
          <div style="text-align:center;margin-top:12px">${ghost('checkall', 'Check all ten')}${ghost('uncheck', 'Uncheck all')}${btn('next', so.at + SECTION >= so.cards.length ? `Done: keep ${sec.checked.length}, archive the rest` : `Keep ${sec.checked.length} ✓ · next ten ›`)}</div>
          <div style="text-align:center;margin-top:6px">${ghost('finish:1', 'Quick sort: keep every rare card left, archive the rest')}${ghost('finish:99', 'Archive everything left')}</div>`;
      }
    } else if (v === 'need') {
      const missing = chaseCards().filter((c) => col.owned(c.id) === 0);
      const per = 18, pages = Math.max(1, Math.ceil(missing.length / per)); ui.page = Math.min(ui.page, pages - 1);
      const slice = missing.slice(ui.page * per, ui.page * per + per);
      body = missing.length ? `<div style="text-align:center;color:#c9ced6;margin-bottom:8px">${missing.length} chase cards still missing. A pack almost never has one. These are the ones worth opening for.</div>
        <div style="max-width:760px;margin:0 auto">${slice.map((c) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:7px 10px;margin:4px 0;background:#16181d;border-radius:10px;border-left:4px solid ${TIERS[c.tier].col}"><span><b>${esc(c.name)}</b> <span style="color:#9aa0aa">${esc(c.sub)}</span></span><span style="color:${TIERS[c.tier].col};font:800 12px sans-serif;white-space:nowrap">${tierLabel(c)}</span></div>`).join('')}</div>
        <div style="text-align:center;margin-top:10px">${pages > 1 ? `${ghost('page:-1', '‹')} page ${ui.page + 1} of ${pages} ${ghost('page:1', '›')}` : ''}</div>` : `<p>You have every chase card.</p>`;
    } else {
      const ids = v === 'binder' ? col.keptIds() : col.archiveIds(), per = 24, pages = Math.max(1, Math.ceil(ids.length / per)); ui.page = Math.min(ui.page, pages - 1);
      const bag = v === 'binder' ? s.kept : s.archive;
      body = ids.length ? `<div style="text-align:center;color:#c9ced6;margin-bottom:6px">${v === 'binder' ? 'The cards you kept: they are on the Collector\'s Wall in the card stores. Tap one to move it to the archive.' : 'Cards you did not keep. Tap one to keep it after all.'}</div>
        <div style="display:grid;grid-template-columns:repeat(8,104px);gap:10px;justify-content:center">${ids.slice(ui.page * per, ui.page * per + per).map((id) => `<div data-move="${id}" title="${esc(CARD[id].name + ' · ' + CARD[id].sub)}" style="cursor:pointer;position:relative"><img src="${cardURL(id, 200)}" style="width:104px;height:146px;display:block;border-radius:6px">${bag[id] > 1 ? `<div style="position:absolute;right:4px;bottom:4px;background:#000c;border-radius:8px;padding:0 6px;font:800 12px "Segoe UI",Verdana,sans-serif">×${bag[id]}</div>` : ''}</div>`).join('')}</div>
        <div style="text-align:center;margin-top:10px">${pages > 1 ? `${ghost('page:-1', '‹')} page ${ui.page + 1} of ${pages} ${ghost('page:1', '›')}` : ''}</div>` : `<p>${v === 'binder' ? 'No cards kept yet. Open a pack and check the ones you want.' : 'The archive is empty.'}</p>`;
    }
    ui.el.innerHTML = `<div style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:12px 18px;box-sizing:border-box">
        <div><span style="font:italic 900 26px "Segoe UI",Verdana,sans-serif;color:#ff5a1f">TURBO ATTACKS</span> <span style="color:#c9ced6;font-size:13px">${esc(ui.storeName || 'Trading Cards')}</span></div>
        <div>${tabs}</div><button data-act="close" style="background:#2a2d34;color:#fff;border:0;border-radius:50%;width:34px;height:34px;font:700 16px "Segoe UI",Verdana,sans-serif;cursor:pointer">✕</button></div>
      <div style="padding:6px 18px 24px">${body}</div>`;
    ui.el.onclick = (e) => {
      const t = e.target.closest('[data-tab],[data-act],[data-card],[data-move]'); if (!t) return;
      if (t.dataset.tab) { ui.view = t.dataset.tab; ui.page = 0; ui.reveal = null; return paint(); }
      if (t.dataset.card != null) { col.toggle(+t.dataset.card); return paint(); }
      if (t.dataset.move) { if (ui.view === 'binder') col.archive(t.dataset.move); else col.unarchive(t.dataset.move); return paint(); }
      const [a, arg] = t.dataset.act.split(':');
      if (a === 'close') return close();
      if (a === 'tab') { ui.view = arg; return paint(); }
      if (a === 'buy') return buy(+arg);
      if (a === 'open') return openOne(+arg);
      if (a === 'checkall') { col.checkAll(true); return paint(); }
      if (a === 'uncheck') { col.checkAll(false); return paint(); }
      if (a === 'next') { ui.reveal = null; col.nextSection(); if (!col.state.sorting) { ui.view = 'binder'; toast(`🃏 Pack sorted: ${col.count('kept')} cards kept, ${col.count('archive')} in the archive.`); } return paint(); }
      if (a === 'finish') { col.finish(+arg); ui.reveal = null; ui.view = 'binder'; toast('🃏 Pack sorted. Your kept cards are on the Collector\'s Wall.'); return paint(); }
      if (a === 'page') { ui.page = Math.max(0, ui.page + +arg); return paint(); }
    };
  }
  const toast = (m, ms = 4500) => { const c = ui && ui.ctx; if (c && c.toast) c.toast(m, ms); };
  function buy(size) {
    const p = packOf(size); if (!p) return;
    const pay = window.TCNM && window.TCNM.applePay, c = ui && ui.ctx;
    const thing = { id: 'turbo_pack_' + size, name: `Turbo Attacks ${p.name}`, emoji: '🃏', look: 'card', price: p.price }, no = stockRefusal(thing);
    if (no) { toast(no, 9000); return; }
    const paid = () => { stockBought(thing); col.buy(size); toast(`🃏 ${p.name}: bought. Open it on the Open tab.`); if (ui) { ui.view = 'shop'; paint(); } };
    if (pay && pay.charge) pay.charge(ui.storeName || 'Turbo Attacks', p.price, paid, `Turbo Attacks ${p.name}`);
    else if (c && c.addCoins && c.coins) { if (c.coins() < p.price) { toast(`🪙 A ${p.size}-card pack is ${p.price} coins. You have ${c.coins()}.`); return; } c.addCoins(-p.price); paid(); }
    else paid();
  }
  function openOne(size) {
    if (col.state.sorting) { ui.view = 'open'; return paint(); }
    const r = col.open(size); if (!r) return;
    ui.view = 'open';
    ui.reveal = r.rares.length ? `✨ RARE CARDS! ${rareSummary(r.rares)} — best: ${esc(CARD[r.best].name)} (${tierLabel(CARD[r.best])})` : 'No rare cards. About 1 card in 1,000 is rare.';
    toast(r.rares.length ? `✨ ${r.size}-card pack opened: ${rareSummary(r.rares)}!` : `🃏 ${r.size}-card pack opened.`, 6000);
    paint();
  }
  SYS = {
    collection: col, listeners: [],
    openCounter(ctx, storeName) { open(col.state.sorting ? 'open' : 'shop', ctx, storeName); },
    openBinder(ctx, storeName) { open('binder', ctx, storeName); },
    close, get isOpen() { return !!ui; },
    kept, cardCanvas, onChange(f) { SYS.listeners.push(f); },
    pictureReady(id) { const x = CARD[id]; return !!(x && pics.has(artKey(x))) || !!(x && picture(x)); },
    wallTexture(cols, rows, px = 2048) {
      const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * (rows * 1.4 / cols) * 0.98);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const w = { cv, tex, cols, rows }; walls.push(w); drawWall(w);
      w.redraw = () => drawWall(w);
      // (the card pictures need the game's renderer, which may not be ready yet: draw again until they are all in)
      let tries = 0; const again = () => { const before = pics.size; drawWall(w); if (++tries < 12 && (pics.size === 0 || pics.size !== before)) setTimeout(again, 5000); };
      setTimeout(again, 5000);
      return tex;
    },
    redrawWalls() { for (const w of walls) drawWall(w); },
  };
  // other parts of the game (the display rooms in the player's homes) find it as TCNM.turboCards
  const hook = (k = 0) => { if (typeof window === 'undefined') return; if (window.TCNM) { if (!window.TCNM.turboCards) window.TCNM.turboCards = SYS; } else if (k < 600) setTimeout(() => hook(k + 1), 500); };
  hook();
  return SYS;
}
