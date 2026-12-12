// amazon.js — the 📦 River Shop app on the phone (the owner, 9 Dec 2026): "It should work like all the other shopping apps,
// but where you add items to a cart and then check out." Train die-casts, Brick Blocks sets, helmets you can wear, Volt Motors die-casts,
// hats, driver posters, F3, F2 and GT3 die-casts, office supplies and Hot Wheels F1 mystery cars.
//
// What is listed, where it is and how it comes is amazonrules.js (pure, tested with node): a thing is listed only while at
// least one is on a shelf in a fulfillment center (SAT1 New Braunfels, LAS1 Las Vegas). An order is packed there, goes by
// River Shop truck to the delivery station nearest the address (DAU1 Austin, DSA1 San Antonio), and an River Shop van brings it.
// At the Four Seasons the van pulls up at the kerb and the courier carries the parcel in to the Mail Room; to the other
// homes it goes through homedelivery.js (the shared "Deliver to" picker and porch drop), with our van and courier.
// (10 Dec 2026) The van drives there from the delivery station on the roads and back again (amazonvans.js: fx.vans); the
// last few metres here and in homedelivery.js are then only the courier, with that van standing at the kerb.
//
//   const fx = createAmazonApp({ scene, chain, now, toast, chargeLines, fourSeasons, homeDelivery, give })
//   fx.update(dt, x, z)   fx.open()   fx.rules   fx.vans   fx.cart   fx.add(id)   fx.checkout()   fx.state()
import * as THREE from 'three';
import { extendShop, shopMesh } from './shop.js';
import { POSTERS } from './storeplay.js';
import { registerPhoneApp } from './phone.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { carton } from './gfx/warehousekit.js';
import { buildAmazonVan, amazonCourierLook } from './gfx/amazonvan.js';
import { stopLegs, placeStop, runSecs, easeRun } from './roadleg.js';
import { createAmazon, CATALOG, MYSTERY_CARS, BY_ID, CATS, FCS, STATIONS, SELLERS, stationFor, fmtHour, fmtWhen } from './amazonrules.js';
import { NIGHT_DROPS } from './nightvans.js';
import { addresses } from './addresses.js';
import { createAmazonNpcRuns } from './amazonnpc.js';
import { createAmazonVans } from './amazonvans.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SAVE = 'tcnm_amazon_v1', CART = 'tcnm_amazon_cart_v1';

// ------------------------------------------------------------------ what the new things look like in the hand (real sizes)
const LOOKS = {
  notebook: (c, a) => () => shopMesh([0, 1, 2].flatMap((k) => [{ geo: B(0.2, 0.012, 0.27), color: [c, 0xd4141e, 0x2e9e4f][k], x: 0.005, y: 0.007 + k * 0.013, z: 0 },
    ...Array.from({ length: 9 }, (_, i) => ({ geo: new THREE.TorusGeometry(0.008, 0.0016, 6, 10), color: 0xc0c4ca, x: -0.098, y: 0.008 + k * 0.013, z: -0.12 + i * 0.03, ry: Math.PI / 2 }))])),
  sticky: (c, a) => () => shopMesh([0, 1, 2, 3].map((k) => ({ geo: B(0.076, 0.012, 0.076), color: [c, a, 0x7fd0f0, 0x8be07a][k], y: 0.006 + k * 0.012, ry: k * 0.12 }))),
  ream: (c, a) => () => shopMesh([{ geo: B(0.216, 0.05, 0.28), color: c, y: 0.025 }, { geo: B(0.218, 0.052, 0.1), color: a, y: 0.025 }, { geo: B(0.12, 0.053, 0.03), color: 0xffffff, y: 0.025 }]),
  stapler: (c, a) => () => shopMesh([{ geo: B(0.04, 0.012, 0.16), color: c, y: 0.006 }, { geo: B(0.036, 0.022, 0.15), color: c, y: 0.03, z: 0.004, rx: -0.06 },
    { geo: B(0.026, 0.004, 0.13), color: a, y: 0.043, z: 0.004, rx: -0.06 }, { geo: CY(0.006, 0.006, 0.042, 10), color: a, y: 0.02, z: -0.068, rz: Math.PI / 2 }]),
  tapedisp: (c, a) => () => shopMesh([{ geo: B(0.065, 0.045, 0.15), color: c, y: 0.0225 }, { geo: new THREE.TorusGeometry(0.032, 0.012, 10, 22), color: a, y: 0.068, z: -0.01, ry: Math.PI / 2 },
    { geo: B(0.05, 0.012, 0.02), color: 0x8a8f96, y: 0.06, z: 0.07 }]),
  pens: (c, a) => () => shopMesh([{ geo: B(0.13, 0.012, 0.17), color: 0xf2f2f2, y: 0.006 }, ...Array.from({ length: 10 }, (_, i) => ({ geo: CY(0.005, 0.005, 0.15, 8), color: [0xd4141e, 0x1c4fd8, 0x2e9e4f, 0xf5e14a, 0x7b2cbf, 0xff7a00, 0xff6fb5, 0x17181b, 0x7fd0f0, 0x8a5a32][i], x: -0.054 + i * 0.012, y: 0.018, z: 0, rx: Math.PI / 2 })),
    { geo: B(0.131, 0.02, 0.05), color: c, y: 0.022, z: 0.05 }]),
  calculator: (c, a) => () => shopMesh([{ geo: B(0.08, 0.012, 0.14), color: c, y: 0.006 }, { geo: B(0.064, 0.003, 0.03), color: 0x9fb09a, y: 0.0135, z: -0.045 },
    ...Array.from({ length: 16 }, (_, i) => ({ geo: B(0.013, 0.004, 0.012), color: i % 4 === 3 ? 0xff7a00 : a, x: -0.024 + (i % 4) * 0.016, y: 0.014, z: -0.012 + Math.floor(i / 4) * 0.018 }))]),
  scissors: (c, a) => () => shopMesh([{ geo: B(0.012, 0.003, 0.1), color: a, x: 0.004, y: 0.006, z: -0.04, ry: 0.12 }, { geo: B(0.012, 0.003, 0.1), color: a, x: -0.004, y: 0.009, z: -0.04, ry: -0.12 },
    { geo: new THREE.TorusGeometry(0.018, 0.005, 8, 16), color: c, x: -0.02, y: 0.008, z: 0.03, rx: Math.PI / 2 }, { geo: new THREE.TorusGeometry(0.018, 0.005, 8, 16), color: c, x: 0.02, y: 0.008, z: 0.03, rx: Math.PI / 2 }]),
  organizer: (c, a) => () => shopMesh([{ geo: B(0.3, 0.008, 0.15), color: c, y: 0.004 }, { geo: B(0.3, 0.12, 0.006), color: c, y: 0.06, z: -0.072 }, { geo: B(0.3, 0.06, 0.006), color: a, y: 0.03, z: 0.072 },
    ...[-0.15, -0.05, 0.05, 0.15].map((x) => ({ geo: B(0.006, 0.12, 0.15), color: c, x, y: 0.06 })), { geo: B(0.08, 0.1, 0.004), color: 0xf2f2f2, x: -0.1, y: 0.06, z: 0.02, rx: 0.12 }]),
  clips: (c, a) => () => shopMesh([{ geo: B(0.08, 0.03, 0.05), color: a, y: 0.015 }, { geo: B(0.07, 0.004, 0.04), color: c, y: 0.032 }]),
  // a Hot Wheels-style blister card standing up: the orange card, the blue flame band, a bubble with a "?" behind it
  mysterybox: (c, a) => () => shopMesh([{ geo: B(0.11, 0.165, 0.008), color: c, y: 0.0825 }, { geo: B(0.11, 0.035, 0.009), color: a, y: 0.14 },
    { geo: new THREE.SphereGeometry(0.04, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xdfe7ef, y: 0.07, z: 0.004, rx: Math.PI / 2, sz: 0.5 },
    { geo: B(0.02, 0.05, 0.004), color: 0xf2f2f2, y: 0.075, z: 0.008 }, { geo: B(0.012, 0.012, 0.004), color: 0xf2f2f2, y: 0.04, z: 0.008 }]),
};
// the driver posters: the car in its team's paint with the driver's name and number (storeplay.js draws it)
for (const x of CATALOG) if (x.poster) POSTERS[x.name.replace(/ Poster$/, '')] = x.poster;
extendShop({ looks: LOOKS, stores: [{ id: 'amazon', name: 'AMAZON', col: 0x232f3e, fg: '#ff9900', clerk: 0x232f3e, blurb: 'Bought on the River Shop app.', items: [...CATALOG, ...MYSTERY_CARS] }] });

// ------------------------------------------------------------------ the app
const SMILE = (w = 92, fg = '#ffffff') => `<svg viewBox="0 0 120 40" width="${w}" style="vertical-align:middle" aria-hidden="true"><text x="2" y="25" font-family="Arial Rounded MT Bold,Helvetica Neue,Arial,sans-serif" font-weight="700" font-size="28" fill="${fg}">amazon</text><path d="M12 30 Q48 44 78 31" stroke="#ff9900" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M72 27 L82 30 L75 37 Z" fill="#ff9900"/></svg>`;

export function createAmazonApp({ scene, chain = null, now = () => 0, toast = () => {}, chargeLines = null, fourSeasons = null, homeDelivery = () => null } = {}) {
  const rules = createAmazon({ chain, addresses, load: () => JSON.parse(localStorage.getItem(SAVE) || 'null'), save: (s) => localStorage.setItem(SAVE, JSON.stringify(s)) });
  let cart = []; try { cart = JSON.parse(localStorage.getItem(CART) || '[]').filter((l) => BY_ID[l.id] && !BY_ID[l.id].hidden); } catch (e) { cart = []; }
  const saveCart = () => { try { localStorage.setItem(CART, JSON.stringify(cart)); } catch (e) { /* this visit only */ } };
  let tab = 'shop', cat = 'all', q = '', told = new Set(), flash = '';

  // the address: the shared picker when the home delivery is there, else the Four Seasons
  function address() {
    const HD = homeDelivery();
    const id = HD && HD.address ? HD.address() : 'fourseasons';
    const h = HD && HD.homes ? HD.homes.find((x) => x.id === id) : null;
    const name = id === 'fourseasons' ? 'Four Seasons Austin · Apartment 44' : h ? h.name : id;
    const x = h && h.x != null ? h.x : 1955, z = h && h.z != null ? h.z : 670;
    const station = id === 'fourseasons' ? 'dau1' : stationFor(x, z), S = STATIONS[station];
    const dist = id === 'fourseasons' ? 0 : Math.hypot(S.x - x, S.z - z);
    return { home: id, name, short: h && h.short ? h.short : name, station, far: dist > 3000, dist };
  }
  const inCart = () => cart.reduce((a, l) => a + l.qty, 0);
  function add(id, n = 1) {
    const x = BY_ID[id]; if (!x || x.hidden) return false;
    const have = (cart.find((l) => l.id === id) || {}).qty || 0, left = rules.total(id);
    if (have + n > left) { flash = left ? `Only ${left} of that left in the fulfillment centers.` : 'That has just sold out.'; return false; }
    const l = cart.find((y) => y.id === id); if (l) l.qty += n; else cart.push({ id, qty: n });
    saveCart(); flash = `Added to Cart: ${x.emoji} ${x.name}`; return true;
  }
  function setQty(id, n) { const l = cart.find((y) => y.id === id); if (!l) return; l.qty = Math.max(0, Math.min(n, rules.total(id))); cart = cart.filter((y) => y.qty > 0); saveCart(); }
  // check out: everything in the cart in one payment (Phone Pay), then the order is placed
  function checkout(onDone) {
    rules.advance(now());
    cart = cart.filter((l) => rules.total(l.id) > 0).map((l) => ({ ...l, qty: Math.min(l.qty, rules.total(l.id)) })); saveCart();
    if (!cart.length) { flash = 'Your cart is empty.'; return false; }
    const to = address(), lines = cart.map((l) => ({ label: `${BY_ID[l.id].emoji} ${BY_ID[l.id].name}${l.qty > 1 ? ' × ' + l.qty : ''}`, amount: BY_ID[l.id].price * l.qty }));
    const place = () => {
      const r = rules.order(cart.map((l) => ({ id: l.id, qty: l.qty })), to, now());
      if (!r.ok) { toast('📦 ' + r.why, 5000); return; }
      cart = []; saveCart(); tab = 'orders';
      const p = r.order.parcels, first = Math.min(...p.map((x) => x.steps.delivered));
      toast(`📦 River Shop order ${r.order.id} placed! ${p.length > 1 ? `${p.length} parcels, from ${p.map((x) => FCS[x.fc].city).join(' and ')}` : `Packed at ${FCS[p[0].fc].code} ${FCS[p[0].fc].city}`}, by River Shop truck to ${STATIONS[to.station].code} ${STATIONS[to.station].city}, then an River Shop van to ${to.short}. Arriving ${fmtWhen(first, now())}.`, 9000);
      if (onDone) onDone(r.order);
    };
    if (chargeLines) chargeLines('River Shop.com', lines, place); else place();
    return true;
  }

  // ---- the phone app
  const btn = (bg, fg = '#0f1111') => `background:${bg};color:${fg};border:1px solid ${bg === '#ffd814' ? '#fcd200' : bg === '#ffa41c' ? '#ff8f00' : '#d5d9d9'};border-radius:20px;padding:7px 14px;font:600 13px sans-serif;cursor:pointer;`;
  function stockLine(x) {
    const s = rules.stock(x.id), at = Object.entries(s).filter(([, n]) => n > 0).map(([f]) => `${FCS[f].code} ${FCS[f].city}`);
    const n = rules.total(x.id);
    return `${n <= 3 ? `<span style="color:#b12704;font-weight:700;">Only ${n} left</span> · ` : '<span style="color:#007600;font-weight:700;">In Stock</span> · '}ships from ${at.join(' and ')}`;
  }
  function paint(content, repaint) {
    const T = now(); rules.advance(T);
    content.style.background = '#eaeded';
    const HD = homeDelivery(), to = address();
    const list = rules.listed().filter((x) => (cat === 'all' || x.cat === cat) && (!q || (x.name + ' ' + (x.sub || '') + ' ' + SELLERS[x.seller].name).toLowerCase().includes(q.toLowerCase())));
    const wait = rules.waiting(T);
    const header = `<div style="background:#131921;padding:10px 12px 8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">${SMILE(96)}<span style="color:#fff;font:600 13px sans-serif;">🛒 ${inCart()}</span></div>
        <input id="amz-q" type="search" placeholder="Search River Shop" value="${esc(q)}" style="margin-top:8px;width:100%;box-sizing:border-box;padding:9px 12px;border-radius:8px;border:2px solid #febd69;font:15px sans-serif;"></div>
      <div style="background:#232f3e;color:#fff;padding:7px 12px;font:13px sans-serif;">📍 Deliver to <b>${esc(to.short)}</b> · by River Shop van from ${STATIONS[to.station].code} ${STATIONS[to.station].city}${HD && HD.pickerHTML ? `<div id="amz-pick" style="margin-top:6px;">${HD.pickerHTML()}</div>` : ''}</div>${rules.npcToday(now()) ? `<div style="background:#37475a;color:#dfe6ee;padding:4px 12px;font:12px sans-serif;">🚐 Today ${rules.npcToday(now())} homes and shops around town have ordered from River Shop.</div>` : ''}
      <div style="display:flex;background:#fff;border-bottom:1px solid #d5d9d9;">${[['shop', 'Shop'], ['cart', `Cart (${inCart()})`], ['orders', `Your Orders (${rules.orders().length})`]].map(([t, n]) => `<button type="button" data-tab="${t}" style="flex:1;padding:10px 4px;border:none;background:none;font:700 13px sans-serif;color:${tab === t ? '#c45500' : '#0f1111'};border-bottom:3px solid ${tab === t ? '#ff9900' : 'transparent'};cursor:pointer;">${n}</button>`).join('')}</div>
      ${flash ? `<div style="margin:8px 10px 0;padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #067d62;color:#067d62;font:600 13px sans-serif;">${esc(flash)}</div>` : ''}`;
    flash = '';
    let body = '';
    if (tab === 'shop') {
      body = `<div style="display:flex;gap:6px;overflow-x:auto;padding:8px 10px;">${CATS.map(([k, n]) => `<button type="button" data-cat="${k}" style="flex:none;${btn(cat === k ? '#232f3e' : '#ffffff', cat === k ? '#ffffff' : '#0f1111')}">${n}</button>`).join('')}</div>
        ${list.length ? list.map((x) => `<div style="margin:0 10px 8px;padding:10px;border-radius:10px;background:#fff;color:#0f1111;display:flex;gap:10px;align-items:flex-start;font:13px sans-serif;">
          <div style="width:64px;height:64px;flex:none;border-radius:8px;background:#f7f7f7;display:flex;align-items:center;justify-content:center;font-size:38px;">${x.emoji}</div>
          <div style="flex:1;min-width:0;"><div style="font:600 14px sans-serif;line-height:1.25;">${esc(x.name)}</div>
            <div style="color:#565959;font-size:12px;margin-top:2px;">${esc(x.sub || '')}${x.wearable ? ' · 🧍 wearable' : ''}</div>
            <div style="color:#565959;font-size:12px;">Sold by <span style="color:#007185;">${esc(SELLERS[x.seller].name)}</span></div>
            <div style="margin-top:4px;"><b style="font-size:18px;">${x.price}</b> 🪙 <span style="color:#1399ff;font:italic 700 12px sans-serif;">✓prime</span></div>
            <div style="font-size:12px;margin-top:2px;">${stockLine(x)}</div>
            <button type="button" data-add="${x.id}" style="margin-top:6px;${btn('#ffd814')}">Add to Cart</button></div></div>`).join('')
          : `<p style="color:#565959;padding:14px;font:14px sans-serif;">Nothing here right now${q ? ` for "${esc(q)}"` : ''}.</p>`}
        ${wait.length ? `<div style="margin:4px 10px 12px;padding:10px;border-radius:10px;background:#fff;color:#565959;font:12px sans-serif;line-height:1.4;">🚚 <b>${wait.length} more thing${wait.length > 1 ? 's are' : ' is'} on the way</b> to the fulfillment centers from ${[...new Set(wait.map((w) => SELLERS[w.item.seller].name))].join(', ')}. A thing is listed once at least one has arrived${wait[0].next != null ? `; the next truck gets in ${fmtWhen(wait[0].next, T)}` : ''}.</div>` : ''}
        <div style="margin:4px 10px 14px;color:#565959;font:11px sans-serif;line-height:1.4;">Sellers send their stock to River Shop's fulfillment centers at New Braunfels (SAT1) and Las Vegas (LAS1). Your order is packed there, goes by River Shop truck to the delivery station near you, and an River Shop van brings it to your door.</div>`;
    } else if (tab === 'cart') {
      const lines = cart.filter((l) => BY_ID[l.id]), sum = lines.reduce((a, l) => a + BY_ID[l.id].price * l.qty, 0);
      body = lines.length ? `<div style="margin:8px 10px;padding:12px;border-radius:10px;background:#fff;color:#0f1111;font:14px sans-serif;">Subtotal (${inCart()} item${inCart() > 1 ? 's' : ''}): <b style="font-size:18px;">${sum} 🪙</b>
          <button type="button" data-checkout style="display:block;width:100%;margin-top:10px;${btn('#ffd814')}padding:11px;font-size:15px;">Proceed to checkout</button>
          <div style="color:#565959;font-size:12px;margin-top:6px;">Pay with Phone Pay · delivered to ${esc(to.short)} by an River Shop van</div></div>
        ${lines.map((l) => { const x = BY_ID[l.id], left = rules.total(l.id); return `<div style="margin:0 10px 8px;padding:10px;border-radius:10px;background:#fff;color:#0f1111;display:flex;gap:10px;font:13px sans-serif;">
          <div style="width:52px;height:52px;flex:none;border-radius:8px;background:#f7f7f7;display:flex;align-items:center;justify-content:center;font-size:30px;">${x.emoji}</div>
          <div style="flex:1;"><div style="font-weight:600;">${esc(x.name)}</div><div><b>${x.price}</b> 🪙 · ${left ? `<span style="color:#007600;">${left} in the fulfillment centers</span>` : '<span style="color:#b12704;">sold out</span>'}</div>
          <div style="margin-top:6px;display:flex;gap:6px;align-items:center;"><button type="button" data-dec="${x.id}" style="${btn('#f0f2f2')}padding:4px 12px;">−</button><b>${l.qty}</b><button type="button" data-inc="${x.id}" style="${btn('#f0f2f2')}padding:4px 12px;">+</button>
          <button type="button" data-del="${x.id}" style="${btn('#ffffff')}padding:4px 10px;">Delete</button></div></div></div>`; }).join('')}`
        : '<p style="color:#565959;padding:14px;font:14px sans-serif;">Your River Shop Cart is empty. Tap Add to Cart on anything in the Shop.</p>';
    } else {
      const os = rules.orders();
      body = os.length ? os.map((o) => `<div style="margin:8px 10px;padding:10px;border-radius:10px;background:#fff;color:#0f1111;font:13px sans-serif;">
          <div style="display:flex;justify-content:space-between;"><b>Order ${o.id}</b><span>${o.total} 🪙</span></div>
          <div style="color:#565959;font-size:12px;">To ${esc(o.to.name)} · from ${STATIONS[o.to.station].code} ${STATIONS[o.to.station].city}</div>
          ${o.parcels.map((p) => { const t = rules.track(p, T, o); return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #eee;">
            <div style="font-weight:700;color:${t.step === 'delivered' ? '#067d62' : '#c45500'};">${esc(t.words)}</div>
            <div style="display:flex;gap:3px;margin:6px 0;">${['Ordered', 'Packed', 'Shipped', 'At station', 'Out for delivery', 'Delivered'].map((n, i) => `<div title="${n}" style="flex:1;height:6px;border-radius:3px;background:${i <= t.k ? '#067d62' : '#d5d9d9'};"></div>`).join('')}</div>
            <div style="color:#565959;font-size:12px;">${p.items.map((it) => { const x = BY_ID[it.from || it.id]; return `${x.emoji} ${esc(x.name)}${it.from && t.step === 'delivered' ? ` → <b>${esc(BY_ID[it.id].name.replace('Hot Wheels F1 · ', ''))}</b>` : ''}`; }).join('<br>')}</div>
            <div style="color:#8a8f96;font-size:11px;margin-top:3px;">Packed at ${FCS[p.fc].code} ${FCS[p.fc].city} · ${fmtHour(p.steps.packed)} → ${STATIONS[o.to.station].code} ${fmtHour(p.steps.atStation)} → van ${fmtHour(p.steps.out)} → door ${fmtHour(p.steps.delivered)}</div></div>`; }).join('')}</div>`).join('')
        : '<p style="color:#565959;padding:14px;font:14px sans-serif;">No orders yet.</p>';
    }
    content.innerHTML = `<div style="color:#0f1111;">${header}${body}</div>`;
    const qi = content.querySelector('#amz-q');
    if (qi) { qi.addEventListener('input', (e) => { q = e.target.value; tab = 'shop'; const pos = e.target.selectionStart; repaint(); const n = content.querySelector('#amz-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) { /* ok */ } } }); }
    const pk = content.querySelector('#amz-pick'); if (pk && HD && HD.bindPicker) HD.bindPicker(pk, repaint);
    content.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; repaint(); }));
    content.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; repaint(); }));
    content.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { add(b.dataset.add); repaint(); }));
    content.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => { const l = cart.find((y) => y.id === b.dataset.inc); if (l && l.qty + 1 > rules.total(l.id)) flash = 'No more of that in the fulfillment centers.'; else setQty(b.dataset.inc, (l ? l.qty : 0) + 1); repaint(); }));
    content.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => { const l = cart.find((y) => y.id === b.dataset.dec); setQty(b.dataset.dec, (l ? l.qty : 1) - 1); repaint(); }));
    content.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { setQty(b.dataset.del, 0); repaint(); }));
    const co = content.querySelector('[data-checkout]'); if (co) co.addEventListener('click', () => { checkout(() => setTimeout(repaint, 50)); setTimeout(repaint, 1900); });
  }
  registerPhoneApp({ id: 'amazon', name: 'River Shop', icon: '📦', bg: 'linear-gradient(160deg,#232f3e,#131921)', title: '📦 River Shop', paint, get live() { return tab === 'orders'; } });

  // ---- the last mile at the Four Seasons: an River Shop van pulls up at the kerb, the courier carries the parcel in
  const FS = NIGHT_DROPS.find((d) => d.id === 'fourseasons');
  let run = null;
  function startRun(n, noVan = false) {          // noVan: the road van (amazonvans.js) is standing at the kerb already
    if (!FS || !scene) return;
    if (!run) {
      const g = new THREE.Group(); g.name = 'amazon-van-fourseasons'; scene.add(g);
      const van = buildAmazonVan({ fixed: true }); van.rotation.y = Math.PI / 2; g.add(van);
      const person = makeRig(); dressRig(person, amazonCourierLook(3)); person.root.scale.setScalar(0.63);
      const man = new THREE.Group(); man.add(person.root); const box = carton(0); box.position.set(0, 0.62, 0.3); man.add(box); g.add(man);
      // in along the roads from out of sight, and away along them out of sight (roadleg.js)
      const legs = stopLegs({ x: FS.x + 3, z: FS.z, fx: 1, fz: 0, y: FS.y });
      run = { g, van, man, person, box, t: 0, n: 0, legs, IN: runSecs(legs.inP.L), OUT: runSecs(legs.outP.L) };
    }
    run.t = noVan ? run.IN : 0; run.n = n; run.g.visible = true; run.van.visible = !noVan;
  }
  const V_STOP = 4, WALK = 6;                                 // seconds: stand, walk each way
  function updateRun(dt, px, pz) {
    if (!run || !run.g.visible) return;
    run.t += dt;
    const V_IN = run.IN, xP = FS.x + 3, y = FS.y, total = V_IN + 2 * WALK + V_STOP * 2 + run.OUT, t = run.t;
    let walking = false, wk = 0;
    if (t < V_IN) placeStop(run.van, run.legs, 'in', easeRun(t, V_IN));
    else if (t > total - run.OUT) placeStop(run.van, run.legs, 'out', easeRun(t - (total - run.OUT), run.OUT));
    else placeStop(run.van, run.legs, 'in', 1);
    const back = [xP - 3.4, FS.z], door = FS.door, t1 = t - V_IN - V_STOP;
    if (t1 >= 0 && t1 < 2 * WALK) { walking = true; wk = t1 < WALK ? t1 / WALK : 2 - t1 / WALK; }
    run.man.visible = t1 >= 0 && t1 < 2 * WALK;
    if (walking) { const mx = back[0] + (door[0] - back[0]) * wk, mz = back[1] + (door[1] - back[1]) * wk; run.man.position.set(mx, y, mz); run.man.rotation.y = Math.atan2((door[0] - back[0]) * (t1 < WALK ? 1 : -1), (door[1] - back[1]) * (t1 < WALK ? 1 : -1)); run.box.visible = t1 < WALK; animateHuman(run.person, { speed: 1.3 }, dt); }
    if (t >= total) run.g.visible = false;
  }

  // ---- every second: move the shelves on, hand over what has come
  let tick = 0;
  const vans = scene ? createAmazonVans({ scene, rules, now, homeDelivery, fourSeasons: FS }) : null;
  const npcRuns = scene ? createAmazonNpcRuns({ scene, rules, now, vans }) : null;
  function update(dt, px = 0, pz = 0) {
    if (vans) vans.update(dt, px, pz);
    updateRun(dt, px, pz);
    if (npcRuns) npcRuns.update(dt, px, pz);
    if ((tick -= dt) > 0) return; tick = 1;
    const T = now(); rules.advance(T);
    for (const o of rules.orders()) o.parcels.forEach((p, i) => { const key = o.id + ':' + i + ':out'; if (T >= p.steps.out && T < p.steps.delivered && !told.has(key)) { told.add(key); toast(`🚐 River Shop: your parcel from ${FCS[p.fc].city} is out for delivery in an River Shop van from ${STATIONS[o.to.station].code} ${STATIONS[o.to.station].city}. Arriving about ${fmtHour(p.steps.delivered)}. Watch it come on 🗺️ Maps.`, 6000); } });
    for (const d of rules.due(T)) {
      const items = d.parcel.items.map((it) => { const x = BY_ID[it.id]; return { id: x.id, name: x.name, emoji: x.emoji }; });
      const mystery = d.parcel.items.filter((it) => it.from).map((it) => BY_ID[it.id]);
      const reveal = mystery.length ? ` Inside the Hot Wheels mystery box${mystery.length > 1 ? 'es' : ''}: ${mystery.map((x) => `${x.chase ? '✨ ' : ''}${x.name.replace('Hot Wheels F1 · ', '')}${x.chase ? ' (the rare gold chase car!)' : ''}`).join(', ')}!` : '';
      const HD = homeDelivery(), road = vans ? vans.at(d.key) : null;          // 'stand': our road van is at the kerb
      if (d.order.to.home !== 'fourseasons' && HD && HD.send) {
        HD.send(d.order.to.home, items, { carrier: 'amazon', van: road ? false : () => buildAmazonVan({ fixed: true }), look: amazonCourierLook(d.key.length) });
        toast(`📦 River Shop delivered to ${d.order.to.name}: ${items.map((x) => x.emoji + ' ' + x.name).join(', ')}.${reveal} Pick it up from the porch.`, 9000);
      } else if (fourSeasons && fourSeasons.receive) {
        fourSeasons.receive(items, 'River Shop');
        if (Math.hypot(px - FS.x, pz - FS.z) < 500 && road !== 'gone') startRun(items.length, road === 'stand');
        toast(`📦 River Shop delivered your parcel to the Four Seasons Mail Room: ${items.map((x) => x.emoji + ' ' + x.name).join(', ')}.${reveal} Pick it up at the counter in the lobby.`, 9000);
      }
      rules.handed(d.key);
    }
  }
  const open = () => window.__tcnm_openApp && window.__tcnm_openApp('amazon');
  function state() { const T = now(); return { T, listed: rules.listed().length, waiting: rules.waiting(T).length, cart: cart.map((l) => ({ ...l })), orders: rules.orders().map((o) => ({ id: o.id, to: o.to.home, parcels: o.parcels.map((p) => ({ fc: p.fc, step: rules.track(p, T, o).step, at: p.steps.delivered })) })), held: rules.held(), van: !!(run && run.g.visible) }; }
  return { update, open, rules, npcRuns, vans, add, checkout, setTab: (t) => { tab = t; }, state, get cart() { return cart; }, address };
}
