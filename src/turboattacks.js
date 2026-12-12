// turboattacks.js — TURBO ATTACKS, the game's own grand prix trading cards (the owner's brief, 5 Dec 2026, item 6).
// Pure: no drawing and no page, so node can test it (dev/test-turboattacks.mjs). The stores, the card pictures and the
// pack-opening screen are in turbocards.js; the buildings are in cotatrackside.js.
//
//   CARDS                 every card in the set: { id, no, kind: 'driver' | 'car' | 'legend', tier, name, sub, team, c, a, ... }
//   TIERS                 common, rare (holo), super (gold signature / legend), ultra (Golden Turbo): odds and colours
//   PACKS                 the five sizes you can buy: 11, 22, 50, 100, 1000 cards, and their prices
//   openPack(size, seed)  the cards in one pack (an array of ids, rarest first) and what rare ones came out
//   createCollection(store)   the player's cards: kept (checked, on show), archive (the rest), a pack being sorted
//
// Every driver on this season's grid (cotarace.js TEAMS), each in four versions: the base card, a holo, a gold
// signature card and the Golden Turbo (the rarest card in the set). Every team's car, base and holo. And ten legends:
// the great cars of the past with their drivers. Packs are drawn with a seeded random (never Math.random()): the seed
// is the pack's own number, so the same pack always holds the same cards.
import { TEAMS, T_RACING } from './cotarace.js';

export const TIERS = {
  common: { name: 'Common', odds: 0.999, col: '#c9ced6', rank: 0 },
  rare: { name: 'Rare · Holo', odds: 0.0008, col: '#3fb6ff', rank: 1 },
  super: { name: 'Super Rare', odds: 0.00015, col: '#f2c12e', rank: 2 },
  ultra: { name: 'Golden Turbo', odds: 0.00005, col: '#ff5a1f', rank: 3 },
};
export const RARE_RANK = 1;                               // a card of this rank or better is "rare" (about 1 in 1,000)

// the legends: [model key in gfx/f1car.js F1_MODELS, car, driver, number, year, base, accent, helmet]
const LEGENDS = [
  ['mp4_4', 'Papaya Racing MP4/4', 'Ayrton Senna', 12, 1988, 0xf4f4f4, 0xe8351e, 0xf5d000],
  ['97t', 'Lotus 97T', 'Ayrton Senna', 12, 1985, 0x17181b, 0xd9b13b, 0xf5d000],
  ['f2004', 'Rosso Racing F2004', 'Michael Champion Driver', 1, 2004, 0xdc0000, 0xf4f4f4, 0xd40000],
  ['312t', 'Rosso Racing 312T', 'Niki Lauda', 12, 1975, 0xdc0000, 0xf4f4f4, 0xd4141e],
  ['126c2', 'Rosso Racing 126C2', 'Gilles Villeneuve', 27, 1982, 0xdc0000, 0x17181b, 0xd4141e],
  ['641', 'Rosso Racing 641', 'Alain Prost', 1, 1990, 0xdc0000, 0x17181b, 0xf4f4f4],
  ['fw14b', 'Blue Team FW14B', 'Nigel Mansell', 5, 1992, 0x1c2f6b, 0xf2c12e, 0xf4f4f4],
  ['bgp001', 'Brawn BGP 001', 'Jenson Button', 22, 2009, 0xf4f4f4, 0xd7f000, 0xf4f4f4],
  ['w11', 'Silver Arrow W11', 'Lewis Driver Two', 44, 2020, 0x17181b, 0x00a19b, 0x7a3fb0],
  ['rb19', 'Blue Bull Racing RB19', 'Max Verstappen', 1, 2023, 0x1e2a5a, 0xdb0a40, 0x1e2a5a],
];

// 2026 season, after the Abu Dhabi finale (wins, podiums). Career lines are only where a published total was checked.
const SEASON = {
  NOR: [3, 7], PIA: [0, 5], LEC: [1, 6], HAM: [1, 7], VER: [5, 14], HAD: [0, 3],
  RUS: [3, 9], ANT: [10, 18], ALO: [0, 0], STR: [0, 0], ALB: [0, 0], SAI: [0, 0],
  GAS: [0, 0], COL: [0, 0], OCO: [0, 0], BEA: [0, 0], LAW: [0, 0], LIN: [0, 0],
  HUL: [0, 0], BOR: [0, 0], PER: [0, 0], BOT: [0, 0],
};
const CAREER = {
  VER: { wins: 76, line: '76 career wins' },
  LEC: { wins: 9, poles: 27, pods: 56, line: '9 wins · 27 poles · 56 podiums' },
  ALO: { wins: 32, poles: 22, line: '32 wins · 22 poles' },
  HAM: { fromPole: 61, line: '61 wins from pole' },
};
// team heads, 2026. Two squads list a principal and a second boss, so both get a card.
const HEADS = [
  ['Papaya Racing', 'Andrea Stella', 'Team Principal'],
  ['Rosso Racing', 'Fred Vasseur', 'Team Principal'],
  ['Blue Bull Racing', 'Laurent Mekies', 'Team Principal'],
  ['Silver Arrow', 'Toto Wolff', 'Team Principal'],
  ['British Green', 'Adrian Newey', 'Team Principal'],
  ['Blue Team', 'James Vowles', 'Team Principal'],
  ['Blue Pink Racing', 'Steve Nielsen', 'Team Principal'],
  ['Blue Pink Racing', 'Flavio Briatore', 'Executive Adviser'],
  ['American Racing', 'Ayao Komatsu', 'Team Principal'],
  ['Junior Bull', 'Alan Permane', 'Team Principal'],
  ['German Luxury', 'Mattia Binotto', 'Team Principal'],
  ['German Luxury', 'Allan McNish', 'Racing Director'],
  ['Luxury American', 'Marcin Budkowski', 'Team Principal'],
];
const RACES = ['Australia', 'China', 'Japan', 'Bahrain', 'Saudi Arabia', 'Miami', 'Emilia-Romagna', 'Monaco', 'Spain', 'Canada', 'Austria', 'Britain', 'Belgium', 'Hungary', 'Netherlands', 'Italy', 'Azerbaijan', 'Singapore', 'United States', 'Mexico', 'Brazil', 'Las Vegas', 'Qatar', 'Abu Dhabi'];
const PITS = [
  ['1.80s', 'NOR', 'Lando Norris', 'Papaya Racing', 'Qatar 2023', 'ultra', 'World record'],
  ['1.82s', 'VER', 'Max Verstappen', 'Blue Bull Racing', 'Brazil 2019', 'super', 'Former record'],
  ['1.86s', 'VER', 'Max Verstappen', 'Blue Bull Racing', 'Russia 2020', 'super', ''],
  ['1.86s', 'ALB', 'Alexander Albon', 'Blue Bull Racing', 'Portugal 2020', 'super', ''],
  ['1.88s', 'VER', 'Max Verstappen', 'Blue Bull Racing', 'Germany 2019', 'rare', ''],
  ['1.90s', 'VER', 'Max Verstappen', 'Blue Bull Racing', 'China 2024', 'super', ''],
  ['1.90s', 'PIA', 'Oscar Piastri', 'Papaya Racing', 'Mexico 2024', 'super', ''],
  ['1.91s', 'NOR', 'Lando Norris', 'Papaya Racing', '2025', 'rare', 'Fastest of 2025'],
];

// ------------------------------------------------------------------ the set
export const CARDS = [];
{
  let no = 0;
  const add = (o) => { o.no = ++no; CARDS.push(o); };
  const teamOf = (name) => TEAMS.find((t) => t.name === name) || T_RACING;
  const DTIER = [['common', ''], ['rare', 'Holo'], ['super', 'Gold Signature'], ['ultra', 'Golden Turbo']];
  for (const t of TEAMS) for (const [name, code, num] of t.drivers) {
    const [wins, pods] = SEASON[code] || [0, 0];
    const career = CAREER[code] || null;
    for (const [tier, ver] of DTIER) {
      const layouts = ['portrait', 'helmet', 'rays', 'graphic'];
      const layout = layouts[(no + tier.length) % layouts.length];
      add({ id: `d_${code.toLowerCase()}_${tier}`, kind: 'driver', tier, ver, layout, name, code, num, team: t.name, car: t.car, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, wins, pods, career, sub: `${t.name} · no. ${num}${ver ? ' · ' + ver : ''} · 2026 ${wins} wins, ${pods} podiums` });
    }
    add({ id: `s_${code.toLowerCase()}_2026`, kind: 'stat', tier: 'rare', ver: '2026 Sheet', name, code, num, team: t.name, car: t.car, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, wins, pods, sheet: '2026', sub: `2026 · ${wins} wins · ${pods} podiums` });
    if (career) add({ id: `s_${code.toLowerCase()}_career`, kind: 'stat', tier: 'super', ver: 'Career', name, code, num, team: t.name, car: t.car, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, career, sheet: 'career', sub: career.line });
  }
  for (const t of [...TEAMS, T_RACING]) for (const [tier, ver] of [['common', ''], ['rare', 'Holo']]) {
    const num = t.drivers ? t.drivers[0][2] : 16;
    add({ id: `c_${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${tier}`, kind: 'car', tier, ver, name: `${t.name} ${t.car}`, team: t.name, car: t.car, num, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, sub: `2026 car${ver ? ' · ' + ver : ''}` });
  }
  for (const [team, person, role] of HEADS) {
    const t = teamOf(team);
    const slug = (person + '_' + role).toLowerCase().replace(/[^a-z0-9]+/g, '_');
    add({ id: `h_${slug}`, kind: 'head', tier: 'rare', ver: 'Team Head', name: person, role, team, car: t.car, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, sub: `${team} · ${role}` });
  }
  for (const [time, code, driver, team, race, tier, note] of PITS) {
    const t = teamOf(team);
    add({ id: `p_${time.replace('.', '')}_${code.toLowerCase()}_${race.toLowerCase().replace(/[^a-z0-9]+/g, '')}`, kind: 'pit', tier, ver: note || 'Pit Stop', name: time, driver, code, team, race, note, car: t.car, num: (t.drivers && t.drivers.find((d) => d[1] === code) || [0, 0, 1])[2], c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, sub: `${driver} · ${team} · ${race}` });
  }
  for (let i = 0; i < RACES.length; i++) {
    const t = TEAMS[i % TEAMS.length];
    const name = RACES[i];
    add({ id: `r_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, kind: 'race', tier: 'common', ver: '2026 Calendar', name: name + ' GP', round: i + 1, team: t.name, car: t.car, c: t.c[0], a: t.c[1], helmet: t.helmet, style: t.style, sub: `Round ${i + 1} · 2026 calendar` });
  }
  for (const [model, car, driver, num, year, c, a, helmet] of LEGENDS) {
    add({ id: `l_${model}`, kind: 'legend', tier: 'super', ver: 'Legend', name: car, driver, num, year, model, c, a, helmet, team: car.split(' ')[0], sub: `${driver} · ${year} · Legend` });
  }
}
export const CARD = Object.fromEntries(CARDS.map((x) => [x.id, x]));
const BY_TIER = Object.fromEntries(Object.keys(TIERS).map((k) => [k, CARDS.filter((x) => x.tier === k)]));
export const rankOf = (id) => (CARD[id] ? TIERS[CARD[id].tier].rank : -1);
export const chaseCards = () => CARDS.filter((c) => rankOf(c.id) >= RARE_RANK);
export function tierLabel(x) {
  if (!x) return '';
  if (x.kind === 'pit' && x.tier === 'ultra') return 'PIT RECORD';
  if (x.kind === 'pit') return 'PIT STOP';
  if (x.kind === 'head') return 'TEAM HEAD';
  if (x.kind === 'stat') return x.sheet === 'career' ? 'CAREER' : '2026 SHEET';
  return ({ rare: 'HOLO', super: x.kind === 'legend' ? 'LEGEND' : 'SUPER RARE', ultra: 'GOLDEN TURBO' })[x.tier] || '';
}

// ------------------------------------------------------------------ packs
export const PACKS = [
  { size: 11, price: 6, name: 'Booster · 11 cards' },
  { size: 22, price: 11, name: 'Double Booster · 22 cards' },
  { size: 50, price: 24, name: 'Blaster Box · 50 cards' },
  { size: 100, price: 45, name: 'Hobby Box · 100 cards' },
  { size: 1000, price: 400, name: 'Collector Case · 1000 cards' },
];
export const packOf = (size) => PACKS.find((p) => p.size === size) || null;

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// One pack: `size` cards, each drawn on the tier odds. A rare card (holo, stat sheet, team head,
// pit stop, gold, or Golden Turbo) comes out about 1 in 1,000. Nothing is guaranteed.
// Rarest first, then by set number. -> { cards: [id], rares: [id], best }
export function openPack(size, seed) {
  const rnd = mulberry32((seed * 2654435761) ^ (size * 40503)), cards = new Array(size);
  const tiers = Object.keys(TIERS);
  for (let i = 0; i < size; i++) {
    let r = rnd(), tier = 'common', acc = 0;
    for (const k of tiers) { acc += TIERS[k].odds; if (r < acc) { tier = k; break; } tier = k; }
    const list = BY_TIER[tier];
    cards[i] = list[Math.floor(rnd() * list.length)].id;
  }
  cards.sort((p, q) => rankOf(q) - rankOf(p) || CARD[p].no - CARD[q].no);
  const rares = cards.filter((id) => rankOf(id) >= RARE_RANK);
  return { cards, rares, best: cards[0] };
}

// what a pack held, in words: "2 Golden Turbo, 5 Super Rare, 14 Rare · Holo"
export function rareSummary(rares) {
  const n = {}; for (const id of rares) { const t = CARD[id].tier; n[t] = (n[t] || 0) + 1; }
  return ['ultra', 'super', 'rare'].filter((t) => n[t]).map((t) => `${n[t]} ${TIERS[t].name}`).join(', ');
}

// ------------------------------------------------------------------ the player's collection
// store: { get(key) -> string | null, set(key, string) } (localStorage in the game, a Map in the tests).
// kept and archive are counts by card id. A pack being sorted is `sorting`: its cards, how far you have got (a section
// is ten cards) and the ones checked in the section on screen. Nothing is lost if the game closes half way.
export const SECTION = 10;
const KEY = 'tcnm_turbo_cards';
export function createCollection(store) {
  let s = { kept: {}, archive: {}, unopened: [], sorting: null, next: 1, opened: 0, total: 0 };
  try { const j = JSON.parse(store.get(KEY) || 'null'); if (j && j.kept) s = { ...s, ...j }; } catch (e) { /* a fresh collection */ }
  const listeners = [];
  const save = () => { try { store.set(KEY, JSON.stringify(s)); } catch (e) { /* this visit only */ } for (const f of listeners) f(); };
  const add = (bag, id, n = 1) => { bag[id] = (bag[id] || 0) + n; };
  const take = (bag, id, n = 1) => { if (!bag[id]) return false; bag[id] -= n; if (bag[id] <= 0) delete bag[id]; return true; };
  const api = {
    get state() { return s; },
    onChange(f) { listeners.push(f); },
    // a bought pack, sealed: its seed is the next pack number
    buy(size) { if (!packOf(size)) return null; const p = { size, seed: s.next++ }; s.unopened.push(p); save(); return p; },
    // open the oldest sealed pack of that size (or any): the cards go to `sorting`, section 0
    open(size) {
      if (s.sorting) return null;
      const i = s.unopened.findIndex((p) => size == null || p.size === size); if (i < 0) return null;
      const p = s.unopened.splice(i, 1)[0], r = openPack(p.size, p.seed);
      s.sorting = { size: p.size, seed: p.seed, cards: r.cards, at: 0, checked: [] }; s.opened++; s.total += p.size; save();
      return { ...r, size: p.size };
    },
    section() { const so = s.sorting; if (!so) return null; return { cards: so.cards.slice(so.at, so.at + SECTION), at: so.at, of: so.cards.length, checked: so.checked }; },
    toggle(k) { const so = s.sorting; if (!so) return; const i = so.checked.indexOf(k); if (i < 0) so.checked.push(k); else so.checked.splice(i, 1); save(); },
    checkAll(on) { const so = s.sorting; if (!so) return; const n = Math.min(SECTION, so.cards.length - so.at); so.checked = on ? [...Array(n).keys()] : []; save(); },
    // done with this section: checked cards are kept, the rest archived; on to the next ten
    nextSection() {
      const so = s.sorting; if (!so) return false;
      so.cards.slice(so.at, so.at + SECTION).forEach((id, k) => add(so.checked.includes(k) ? s.kept : s.archive, id));
      so.at += SECTION; so.checked = [];
      if (so.at >= so.cards.length) s.sorting = null;
      save(); return !!s.sorting;
    },
    // the quick way through a big pack: keep every card of at least `minRank` (and any already checked here), archive
    // the rest. A 1000-card case is done in one go.
    finish(minRank = 99) {
      const so = s.sorting; if (!so) return;
      so.cards.forEach((id, i) => { if (i < so.at) return; const here = i - so.at < SECTION && so.checked.includes(i - so.at); add(here || rankOf(id) >= minRank ? s.kept : s.archive, id); });
      s.sorting = null; save();
    },
    unarchive(id) { if (take(s.archive, id)) { add(s.kept, id); save(); return true; } return false; },
    archive(id) { if (take(s.kept, id)) { add(s.archive, id); save(); return true; } return false; },
    keptIds() { return Object.keys(s.kept).filter((id) => CARD[id]).sort((p, q) => CARD[p].no - CARD[q].no); },
    archiveIds() { return Object.keys(s.archive).filter((id) => CARD[id]).sort((p, q) => CARD[p].no - CARD[q].no); },
    count(bag) { return Object.values(bag === 'archive' ? s.archive : s.kept).reduce((p, q) => p + q, 0); },
    owned(id) { return (s.kept[id] || 0) + (s.archive[id] || 0); },
    setDone() { return CARDS.filter((c) => api.owned(c.id) > 0).length; },
  };
  return api;
}
