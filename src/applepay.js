// applepay.js — Phone Pay on the player's phone: a Wallet with your cards, the pay sheet that slides up at a till,
// and the little "Done ✓" tick when you tap your phone on a café or vending reader.
//
//   const ap = createApplePay({ toast, getCoins, addCoins, cards, promoOn })
//   ap.checkout(def, shopping, cards)   at a store's PAY HERE counter: the pay sheet for the cart (false if the cart is
//                                       empty, so the caller shows the store's own welcome). "Other ways to pay" opens
//                                       the store's own checkout (coins, a credit card, a promo code).
//   ap.charge(merchant, amount, onPaid) one thing at a set price, through the sheet
//   ap.begin(label) / ap.end()          around a kiosk's E: any coins it takes in between are paid by tapping the phone
//   ap.noteSpend(n)                     (main.js addCoins calls this for every spend)
//   ap.paintApp(el, repaint)            the phone's Phone Pay app (phone.js)
//   ap.open                             true while the sheet is up (it takes the keys: E / Enter pays, Esc cancels)
//
// Every payment comes out of your coins: the cards in the Wallet are ways of paying, not more money. With the BONO
// promo on, everything is free. Payments are listed in the app (the last 25, kept in localStorage).

const LOG_KEY = 'tcnm_ap_log', CARD_KEY = 'tcnm_ap_card';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');

// an apple, drawn (the glyph Apple uses only shows on Apple devices)
export const APPLE_SVG = (h = 18, fill = 'currentColor') => `<svg viewBox="0 -12 172 216" height="${h}" style="vertical-align:-2px" aria-hidden="true"><path fill="${fill}" d="M140 106c0-26 21-38 22-39-12-18-31-20-38-20-16-2-31 9-39 9s-21-9-34-9c-18 0-34 10-43 26-18 32-5 78 13 103 9 12 19 26 32 26 13-1 18-8 33-8s20 8 34 8 22-13 31-25c10-14 14-28 14-29 0 0-25-10-25-42zM115 30c7-9 12-21 11-33-10 0-23 7-30 16-7 8-13 20-11 32 11 1 23-6 30-15z"/></svg>`;
const PAY_MARK = (h = 20, fill = '#fff') => `<span style="display:inline-flex;align-items:center;gap:2px;font:600 ${h}px -apple-system,'Segoe UI',sans-serif;color:${fill}">${APPLE_SVG(h * 0.95, fill)}Pay</span>`;

export function createApplePay({ toast, getCoins, addCoins, cards = () => [], promoOn = () => false }) {
  let log = []; try { log = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { log = []; }
  let pick = null; try { pick = localStorage.getItem(CARD_KEY); } catch (e) { /* none */ }
  let sheet = null, sheetKeys = null, kiosk = null, kioskSpent = 0;

  // the Wallet: the coin card everyone has, and any credit cards from the Card Desk (shop.js items with card: true)
  function wallet() {
    return [{ id: 'coins', name: 'TCNM Coin Card', c: 0xf2c12e, a: 0x17181b, coins: true }, ...cards().map((x) => ({ id: x.id, name: x.name, c: x.c, a: x.a || 0xffffff }))];
  }
  function card() { const w = wallet(); return w.find((c) => c.id === pick) || w[0]; }
  function setCard(id) { pick = id; try { localStorage.setItem(CARD_KEY, id); } catch (e) { /* this visit only */ } }
  function record(merchant, amount, how = card().name) {
    log.unshift({ m: String(merchant).slice(0, 60), n: amount, c: how, t: Date.now() });
    log = log.slice(0, 25);
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) { /* this visit only */ }
  }
  const cardArt = (c, w = 260) => w < 120 ? `<div style="width:${w}px;height:${Math.round(w * 0.63)}px;border-radius:${w / 12}px;background:linear-gradient(135deg,${hex(c.c)},${hex(c.c)}cc 60%,#0003);display:flex;align-items:center;justify-content:center;font-size:${w / 3}px;box-shadow:0 3px 8px #0008;flex:none">${c.coins ? '🪙' : '💳'}</div>` : `<div style="width:${w}px;height:${Math.round(w * 0.63)}px;border-radius:${w / 18}px;background:linear-gradient(135deg,${hex(c.c)},${hex(c.c)}cc 60%,#0003);color:${c.coins ? '#17181b' : '#fff'};position:relative;box-shadow:0 6px 18px #0008;font-family:-apple-system,'Segoe UI',sans-serif;flex:none">
      <div style="position:absolute;left:${w / 16}px;top:${w / 18}px;font:700 ${w / 16}px inherit;${c.coins ? '' : 'text-shadow:0 1px 2px #000a'}">${esc(c.name)}</div>
      <div style="position:absolute;right:${w / 16}px;top:${w / 20}px;font-size:${w / 11}px">${c.coins ? '🪙' : '💳'}</div>
      <div style="position:absolute;left:${w / 16}px;bottom:${w / 16}px;font:600 ${w / 20}px monospace;letter-spacing:2px;opacity:.85">•••• ${c.coins ? '0016' : String(c.name.length * 97 % 9000 + 1000)}</div>
      ${c.coins ? `<div style="position:absolute;right:${w / 16}px;bottom:${w / 18}px;font:800 ${w / 14}px inherit">${promoOn() ? 'FREE' : getCoins() + '🪙'}</div>` : ''}</div>`;

  // ---------------------------------------------------------------- the pay sheet
  // o = { merchant, lines: [{ label, amount }], total, onPaid(how), other: fn | null }
  function show(o) {
    close();
    const total = promoOn() ? 0 : o.total;
    const short = total > getCoins();
    sheet = document.createElement('div');
    sheet.id = 'applepay-sheet';
    sheet.style.cssText = 'position:fixed;inset:0;z-index:10005;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,"Segoe UI",sans-serif;color:#fff';
    const c = card();
    sheet.innerHTML = `<div id="ap-panel" style="width:min(430px,96vw);background:#1c1c1e;border-radius:22px 22px 0 0;padding:16px 18px 22px;box-shadow:0 -10px 40px #000;transform:translateY(100%);transition:transform .28s ease-out">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">${PAY_MARK(22)}<button data-x style="background:#3a3a3c;color:#fff;border:0;border-radius:50%;width:30px;height:30px;font:700 15px inherit;cursor:pointer">✕</button></div>
      <div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #333;border-bottom:1px solid #333">${cardArt(c, 70)}<div><div style="font:600 15px inherit">${esc(c.name)}</div><div style="font-size:12px;color:#8e8e93">${c.coins ? 'pays from your coins' : 'pays from your coins · rewards card'}</div></div>
        ${wallet().length > 1 ? '<button data-next style="margin-left:auto;background:#2c2c2e;color:#0a84ff;border:0;border-radius:8px;padding:6px 10px;font:600 13px inherit;cursor:pointer">Change ›</button>' : ''}</div>
      <div style="max-height:30vh;overflow:auto;padding:8px 0">${o.lines.map((l) => `<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:14px;color:#c7c7cc"><span>${esc(l.label)}</span><span>${promoOn() || !l.amount ? 'FREE' : l.amount + '🪙'}</span></div>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid #333;padding-top:10px"><span style="font-size:13px;color:#8e8e93">PAY ${esc(String(o.merchant).toUpperCase())}</span><span style="font:700 24px inherit">${total ? total + '🪙' : 'FREE'}</span></div>
      ${short ? `<div style="color:#ff6961;font-size:13px;margin-top:8px">You need ${total - getCoins()} more coins. ${esc(o.shortMsg || 'Take something out of your cart, or put a promo code in at the checkout.')}</div>` : ''}
      <div id="ap-face" style="text-align:center;margin:16px 0 6px;min-height:76px">
        <button data-pay style="background:${short ? '#3a3a3c' : '#fff'};color:${short ? '#8e8e93' : '#000'};border:0;border-radius:12px;padding:14px 0;width:100%;font:700 17px inherit;cursor:${short ? 'default' : 'pointer'}" ${short ? 'disabled' : ''}>Pay with ${APPLE_SVG(17, short ? '#8e8e93' : '#000')}Pay · press E</button>
        <div style="font-size:12px;color:#8e8e93;margin-top:8px">Hold your phone near the reader · Esc to cancel</div></div>
      ${o.other ? '<div style="text-align:center"><button data-other style="background:none;border:0;color:#0a84ff;font:600 14px inherit;cursor:pointer;padding:6px">Other ways to pay (coins, card, promo code)</button></div>' : ''}
    </div>`;
    document.body.appendChild(sheet);
    requestAnimationFrame(() => { const p = sheet && sheet.querySelector('#ap-panel'); if (p) p.style.transform = 'translateY(0)'; });
    const stop = (e) => e.stopPropagation();
    for (const ev of ['pointerdown', 'mousedown', 'wheel']) sheet.addEventListener(ev, stop);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
    sheet.querySelector('[data-x]').onclick = close;
    const nx = sheet.querySelector('[data-next]');
    if (nx) nx.onclick = () => { const w = wallet(), i = w.indexOf(card()); setCard(w[(i + 1) % w.length].id); show(o); };
    const ot = sheet.querySelector('[data-other]');
    if (ot) ot.onclick = () => { close(); o.other(); };
    let busy = false;
    const go = () => {
      if (busy || short) return;
      busy = true;
      const face = sheet.querySelector('#ap-face');
      // Face ID: the ring, then the tick
      face.innerHTML = `<div style="width:64px;height:64px;margin:0 auto;border-radius:50%;border:4px solid #0a84ff;border-top-color:transparent;animation:apspin .7s linear infinite"></div><div style="font-size:13px;color:#8e8e93;margin-top:8px">Face ID</div>`;
      setTimeout(() => {
        if (!sheet) return;
        face.innerHTML = `<div style="width:64px;height:64px;margin:0 auto;border-radius:50%;border:4px solid #30d158;color:#30d158;font:800 36px/56px inherit">✓</div><div style="font:600 15px inherit;margin-top:8px">Done</div>`;
        setTimeout(() => { const how = `Phone Pay (${card().name})`; close(); record(o.merchant, total, card().name); o.onPaid(how); }, 650);
      }, 800);
    };
    sheet.querySelector('[data-pay]').onclick = go;
    sheetKeys = (e) => {
      if (!sheet) return;
      if (e.code === 'Escape') close();
      else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') go();
      e.stopPropagation(); e.preventDefault();          // the sheet has the keys: E here pays, it does not also press the till again
    };
    window.addEventListener('keydown', sheetKeys, true);
    return true;
  }
  function close() {
    if (sheetKeys) window.removeEventListener('keydown', sheetKeys, true);
    sheetKeys = null;
    if (sheet) { sheet.remove(); sheet = null; }
  }

  // a store's PAY HERE counter
  function checkout(def, shopping, cardList) {
    if (!shopping || !shopping.cart.length || !shopping.pay) return false;
    if (shopping.store && shopping.store.id !== def.id) return false;      // (shop.js tells you where to pay)
    const lines = shopping.cart.map((x) => ({ label: `${x.emoji} ${x.name}`, amount: shopping.price(x) }));
    return show({
      merchant: def.name, lines, total: lines.reduce((s, l) => s + l.amount, 0),
      onPaid: (how) => shopping.pay(how),
      other: () => shopping.openCheckout(def, cardList || cards()),
    });
  }
  // a cart of things in one payment (the River Shop app): lines [{ label, amount }]
  function chargeLines(merchant, lines, onPaid) {
    const total = lines.reduce((a, l) => a + (l.amount || 0), 0);
    return show({ merchant, lines, total, shortMsg: 'Take something out of your cart, earn some on a freight job or a work shift, or turn on the promo code.', onPaid: () => { if (!promoOn() && total) addCoins(-total); if (onPaid) onPaid(); } });
  }
  function charge(merchant, amount, onPaid, label) {
    return show({ merchant, lines: [{ label: label || merchant, amount }], total: amount, shortMsg: 'Earn some on a freight job or a work shift, or turn on the promo code.', onPaid: () => { if (!promoOn() && amount) addCoins(-amount); if (onPaid) onPaid(); } });
  }

  // ---------------------------------------------------------------- tap to pay at a kiosk (café, vending, newsstand)
  function begin(label) { kiosk = label || 'the counter'; kioskSpent = 0; }
  function noteSpend(n) { if (kiosk && n > 0) kioskSpent += n; }
  function end() {
    if (kiosk && kioskSpent > 0) {
      const m = String(kiosk).replace(/press e\s*[—-]?/i, '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'the counter';
      record(m, kioskSpent);
      tick(m, kioskSpent);
    }
    kiosk = null; kioskSpent = 0;
  }
  function tick(m, n) {
    const t = document.createElement('div');
    t.style.cssText = 'position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:10004;background:rgba(28,28,30,.94);color:#fff;border-radius:18px;padding:12px 18px;display:flex;gap:12px;align-items:center;font:600 14px -apple-system,"Segoe UI",sans-serif;box-shadow:0 6px 24px #000a;pointer-events:none';
    t.innerHTML = `<div style="width:34px;height:34px;border-radius:50%;border:3px solid #30d158;color:#30d158;font:800 20px/28px sans-serif;text-align:center">✓</div><div>${PAY_MARK(15)} <span style="color:#8e8e93">· ${esc(card().name)}</span><br>${esc(m)} · ${n}🪙</div>`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ---------------------------------------------------------------- the phone app
  function paintApp(el, repaint) {
    const T = window.TCNM, sh = T && T.shopping;
    const w = wallet(), c = card();
    const cart = sh && sh.cart.length ? sh.cart : null;
    const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
    el.innerHTML = `<div style="padding:14px 14px 4px;display:flex;justify-content:space-between;align-items:center">${PAY_MARK(24)}<span style="color:#8e8e93;font-size:13px">${promoOn() ? 'Promo is on: everything is free' : `You have ${getCoins()}🪙`}</span></div>
      <div style="display:flex;justify-content:center;padding:6px 0 4px">${cardArt(c, 300)}</div>
      ${w.length > 1 ? `<div style="display:flex;gap:8px;overflow-x:auto;padding:8px 14px">${w.map((x) => `<button data-card="${esc(x.id)}" style="flex:none;border:2px solid ${x.id === c.id ? '#0a84ff' : 'transparent'};border-radius:10px;padding:0;background:none;cursor:pointer">${cardArt(x, 90)}</button>`).join('')}</div><p style="color:#8e8e93;font-size:12px;margin:0 14px">Tap a card to pay with it.</p>`
        : '<p style="color:#8e8e93;font-size:12px;margin:6px 14px">Get a credit card at the Card Desk and it shows up here too.</p>'}
      ${cart ? `<div style="margin:12px;border-radius:14px;background:#2c2c2e;padding:12px">
          <div style="font:600 15px sans-serif">🛒 ${esc(sh.store ? sh.store.name : 'Your cart')}</div>
          <div style="color:#c7c7cc;font-size:13px;margin:4px 0 8px">${cart.length} thing${cart.length > 1 ? 's' : ''} · ${cart.reduce((s, x) => s + sh.price(x), 0) || 'FREE'}${cart.reduce((s, x) => s + sh.price(x), 0) ? '🪙' : ''}</div>
          <button data-paycart style="width:100%;background:#fff;color:#000;border:0;border-radius:10px;padding:12px;font:700 16px sans-serif;cursor:pointer">Pay with ${APPLE_SVG(16, '#000')}Pay</button></div>`
        : `<div style="margin:12px;border-radius:14px;background:#2c2c2e;padding:12px;color:#c7c7cc;font-size:13px;line-height:1.45">
          <b style="color:#fff">How to pay</b><br>• In a store: put things in your cart, walk up to the <b>PAY HERE</b> counter and press <b>E</b>, then <b>E</b> again to pay.<br>
          • At a café, newsstand or vending machine: press <b>E</b> and your phone pays by itself (you will see a green tick).<br>• On a long flight, the snack trolley takes Phone Pay too.</div>`}
      <h4 style="margin:14px 14px 6px;color:#c7c7cc;font:600 13px sans-serif">LATEST PAYMENTS</h4>
      <div style="margin:0 12px 14px;border-radius:14px;background:#2c2c2e;overflow:hidden">${log.length ? log.slice(0, 12).map((p) => `<div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid #3a3a3c;font-size:14px"><span>${esc(p.m)}<br><span style="color:#8e8e93;font-size:12px">${esc(p.c)} · ${ago(p.t)}</span></span><b>${p.n ? '-' + p.n + '🪙' : 'FREE'}</b></div>`).join('') : '<div style="padding:12px;color:#8e8e93;font-size:13px">No payments yet.</div>'}</div>`;
    el.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => { setCard(b.dataset.card); repaint(); }));
    const pc = el.querySelector('[data-paycart]');
    if (pc) pc.addEventListener('click', () => {
      if (window.__tcnm_closePhone) window.__tcnm_closePhone();
      const def = sh.store;
      if (!def || !checkout(def, sh, cards())) toast('🛒 Your cart is empty.', 2500);
    });
  }

  if (!document.getElementById('applepay-css')) {
    const st = document.createElement('style'); st.id = 'applepay-css';
    st.textContent = '@keyframes apspin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st);
  }

  return {
    checkout, charge, chargeLines, show, close, begin, end, noteSpend, paintApp, wallet, card, setCard, record,
    get open() { return !!sheet; }, get log() { return log; }, get coins() { return getCoins(); },
  };
}
