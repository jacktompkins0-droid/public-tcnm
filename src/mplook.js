// mplook.js — what other players need to know to draw you, packed small for the multiplayer room.
//
// Pure functions (no THREE, no DOM), so they run in node: dev/test-mplook.mjs.
//
// The outfit goes as one small record (`lk`), written only when it changes:
//   s, p      shirt and trousers colour            hs, hc   hat style and colour
//   o: 'd'    a dress instead of trousers           pr       the printed shirt you wear (a SHIRTS id)
//   lo: 1     the Lights Out shirt                  hi       the shop cap whose badge you show (SHOP_ITEMS id)
//   ly        the team jacket or hoodie (SHOP_ITEMS id; its look comes from teamwear.js layerOf)
//   sc        your size (Player.setScale)           h        the item in your hand (ITEM_CATALOG id)
//   bag: 1    you are carrying your suitcase
// What you are in goes as `vh`, also only when it changes (see vehicleFor): k (kind), e (emoji), n (what it is
// called), and for a vehicle drawn on the other screens m/c (model, colour) and st (your seat in it).

export const LOOK_SCALE_MIN = 0.15;
export const LOOK_SCALE_MAX = 2;

const col = (v) => (Number.isFinite(v) ? (v >>> 0) & 0xffffff : undefined);
const id = (v, max = 60) => (typeof v === 'string' && v.length && v.length <= max ? v : undefined);
const r2 = (v) => Math.round(v * 100) / 100;

/** Your outfit, packed. Fields that are not set are left out (Firebase refuses `undefined`). */
export function encodeLook(look, { scale = null, held = null, bag = false, hatLogo = null } = {}) {
  const L = look || {};
  const out = {};
  const put = (k, v) => { if (v !== undefined && v !== null && v !== false) out[k] = v; };
  put('s', col(L.shirt));
  put('p', col(L.pants));
  put('hs', id(L.hatStyle, 24));
  put('hc', col(L.hatColor));
  if (L.outfit === 'dress') out.o = 'd';
  if (!L.lightsOut) put('pr', id(L.print));
  if (L.lightsOut) out.lo = 1;
  put('hi', id(hatLogo));
  if (L.layer) put('ly', id(L.layerItem));
  if (Number.isFinite(scale)) out.sc = r2(scale);
  put('h', id(held));
  if (bag) out.bag = 1;
  return out;
}

/**
 * A friend's packed outfit, checked and unpacked. Ids that this copy of the game does not know (a newer
 * version, or a typo) are dropped, so an unknown jacket just is not drawn instead of breaking the avatar.
 * known: { shirt(id), shopItem(id), layerItem(id), heldItem(id), hatStyle(style) } — each returns true if known.
 */
export function decodeLook(lk, base, known = {}) {
  const ok = (fn, v) => v !== undefined && (!fn || fn(v));
  const L = { ...base };
  if (!lk || typeof lk !== 'object') return { look: L, extra: { scale: null } };
  const s = col(lk.s), p = col(lk.p), hc = col(lk.hc), hs = id(lk.hs, 24);
  if (s !== undefined) L.shirt = s;
  if (p !== undefined) L.pants = p;
  if (hc !== undefined) L.hatColor = hc;
  if (ok(known.hatStyle, hs)) L.hatStyle = hs;
  L.outfit = lk.o === 'd' ? 'dress' : 'pants';
  const pr = id(lk.pr), hi = id(lk.hi), ly = id(lk.ly), h = id(lk.h);
  const sc = Number.isFinite(lk.sc) ? Math.min(LOOK_SCALE_MAX, Math.max(LOOK_SCALE_MIN, lk.sc)) : null;   // (null: keep the usual size)
  return {
    look: L,
    extra: {
      print: !lk.lo && ok(known.shirt, pr) ? pr : null,
      lightsOut: !!lk.lo,
      hatLogo: ok(known.shopItem, hi) ? hi : null,
      layerItem: ok(known.layerItem, ly) ? ly : null,
      held: ok(known.heldItem, h) ? h : null,
      bag: !!lk.bag,
      scale: sc,
    },
  };
}

// What each game mode looks like to the others: an emoji and a few words for the name tag, whether you sit,
// and the vehicles the other screens build a copy of (GHOSTS) so they see you in it.
export const MODE_VEHICLE = {
  car: { e: '🚗', n: 'driving' },
  drive: { e: '🚂', n: 'driving a train' },
  ride: { e: '🚂', n: 'riding a train', sit: 1 },
  inside: { e: '🚂', n: 'aboard a train' },
  fairride: { e: '🎢', n: 'on a ride', sit: 1 },
  kart: { e: '🏎', n: 'racing a go-kart', sit: 1 },
  heli: { e: '🚁', n: 'flying a helicopter' },
  boat: { e: '⛵', n: 'at the helm' },
  rocket: { e: '🚀', n: 'in a rocket' },
  fly: { e: '✈', n: 'flying' },
  flyManual: { e: '✈', n: 'flying a plane' },
  flyManualHard: { e: '✈', n: 'flying a plane' },
  cabin: { e: '✈', n: 'on a plane' },
  berth: { e: '🛏', n: 'in a sleeper berth' },
  bullet: { e: '🚄', n: 'on the Bullet Express' },
  amtrak: { e: '🚆', n: 'in the National Passenger lounge' },
  atv: { e: '🏍', n: 'riding an ATV', sit: 1 },
  bus: { e: '🚌', n: 'on the bus', sit: 1 },
  golf: { e: '⛳', n: 'playing golf' },
  operate: { e: '🚜', n: 'driving a digger', sit: 1 },
};
export const GHOSTS = new Set(['car', 'cybercab', 'kart']);

/**
 * The packed `vh` record for what you are in (null when on foot).
 * info: { mode, name, emoji, kind, model, color, seat: {x,y,z}, hidden, lie, train }
 */
export function vehicleFor(info) {
  const m = info && info.mode;
  if (!m || m === 'walk') return null;
  const base = MODE_VEHICLE[m] || { e: '🧭', n: '' };
  const k = info.kind || m;
  const out = { k: String(k).slice(0, 16) };
  const e = info.emoji || base.e;
  if (e) out.e = String(e).slice(0, 4);
  const n = info.name || base.n;
  if (n) out.n = String(n).slice(0, 40);
  if (info.model) out.m = String(info.model).slice(0, 20);
  const c = col(info.color);
  if (c !== undefined) out.c = c;
  if (info.seat && Number.isFinite(info.seat.x)) out.st = [r2(info.seat.x), r2(info.seat.y), r2(info.seat.z)];
  if (info.lie) out.lie = 1;
  else if (info.sit != null ? info.sit : base.sit) out.sit = 1;
  if (info.hidden) out.hid = 1;
  if (info.train) out.t = String(info.train).slice(0, 20);
  return out;
}

/** The words on a friend's name tag. */
export function tagText(name, vh) {
  const who = String(name || 'Friend').slice(0, 20);
  if (!vh || typeof vh !== 'object') return { main: who, sub: '' };
  const e = typeof vh.e === 'string' ? vh.e.slice(0, 4) : '';
  return { main: e ? `${e} ${who}` : who, sub: typeof vh.n === 'string' ? vh.n.slice(0, 40) : '' };
}
