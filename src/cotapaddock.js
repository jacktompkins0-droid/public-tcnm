// cotapaddock.js — the Formula 1 paddock at the Circuit of the Americas, behind the garages (the owner's brief,
// 5 Dec 2026, items 1 to 4):
//
//   - a security fence all the way round it (2.6 m panels with the paddock's black scrim, posts every 3 m), solid to
//     walk into: the only way in is the PADDOCK ENTRANCE at the foot of the main red footbridge, a canopy over four
//     glass speed-gate lanes with pass readers, two guards and a pass office. Tap your PADDOCK PASS (ordered on the
//     phone, picked up at the Four Seasons: paddockpass.js / fourseasons.js) and the flaps open. BONO opens it too.
//     No pass, no entry; anyone found inside without one (a teleport) is walked back out to the gate.
//   - every team's motorhome is walk-in: hospitality at the front (bar, tables, a TV), and behind a door marked
//     TEAM ONLY the strategy room: a video wall with the live broadcast, two rows of strategists at their screens
//     with the team's own strategy page (both cars, tyres, gaps, the pit window).
//   - the PADDOCK CLUB above the garages: a lift from the paddock street up to a lounge on the garages' upper floor,
//     couches facing the glass over the pit lane and the start line, TVs with the broadcast, a bar. E on a couch sits
//     you down to watch.
//   - north of the motorhomes, in the new part of the paddock: a show car on a turntable, the ROBOTAXI and FLYING CAR
//     demonstrations (display pieces: they do not drive or fly), the TCNM RAILWAY demonstration train on its own
//     length of track (walk up to it and it is yours, in the train menu), three exclusive stores (PADDOCK EXCLUSIVES,
//     TYRE & WING, the TCNM PADDOCK TRAIN SHOP), the MAKER GARAGE (four double containers, each a room with its own
//     effect: smoke, a light tunnel, the spark shop where you build a front wing, a wind tunnel), the DRIVER PREP ROOM
//     (reaction wall), the VIP SUITE, a paddock fan zone (helmet wall, trophy photo, pit board), team trucks, the
//     media pen, tyre carts and scooters.
//
// Everything is placed in cotalayout.js's measure (a along the straight, n across it), so it moves with the circuit.
// The paddock: a -492..86, n 42..196 (the garages' back wall and the pit lane fence close the track side).
import * as THREE from 'three';
import { helmetParts } from './gfx/helmet.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { at as A, trackY, yawAlong, STRAIGHT } from './cotalayout.js';
import { sign, personParts } from './terminal.js';
import { site, shell, storeAtBack, person, SKIN, teamRails } from './cotafans.js';
import { extendShop, shopMesh, productBaker, makeOf } from './shop.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar, roadCarFleet, ROADCAR_TYPES } from './gfx/roadcar.js';
import { buildFlyingCar } from './gfx/flyingcar.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail } from './gfx/speedtrain.js';
import { TEAMS, TYRES } from './cotarace.js';
import { buildCotaGarages } from './cotagarages.js';

const muralTex = new THREE.TextureLoader().load(new URL('../assets/cota/train-mural.jpg', import.meta.url).href);
muralTex.colorSpace = THREE.SRGBColorSpace;
muralTex.anisotropy = 8;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();
const FLOOR = 0.3;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const gyA = (a) => trackY(Math.max(-560, Math.min(520, a))) - 0.06;

// the paddock's own bounds, and the gate
export const PADDOCK = { a0: -492, a1: 86, n0: 42, n1: 196, gate: { a: 86, n0: 64, n1: 90 } };
import { hasPaddockPass, passRefusal, PADDOCK_PASS } from './paddockpass.js';     // (the pass is the Four Seasons' item: ordered on the phone, picked up at the hotel)
import { promoOn } from './loungepass.js';
export { hasPaddockPass };
export const PADDOCK_PASS_ID = PADDOCK_PASS;
// (x, z) -> [a, n]
export function toAN(x, z) { const dx = x - STRAIGHT.ox, dz = z - STRAIGHT.oz; return [dx * STRAIGHT.ux + dz * STRAIGHT.uz, dx * STRAIGHT.nx + dz * STRAIGHT.nz]; }
export function inPaddock(x, z) { const [a, n] = toAN(x, z); return a > PADDOCK.a0 && a < PADDOCK.a1 && n > PADDOCK.n0 && n < PADDOCK.n1; }

// ---------------------------------------------------------------- the paddock's stores (sold through the same cart)
const ex = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });
const LOOKS = {
  // a mini tyre on a stand: black rubber, the compound's colour band on the sidewall, a silver rim
  tyre: (c, a = 0x9aa0a8) => () => shopMesh([{ geo: new THREE.TorusGeometry(0.07, 0.036, 14, 28), color: 0x17181b, y: 0.11 }, { geo: new THREE.TorusGeometry(0.075, 0.006, 6, 28), color: c, y: 0.11, z: 0.03 }, { geo: new THREE.TorusGeometry(0.075, 0.006, 6, 28), color: c, y: 0.11, z: -0.03 },
    { geo: CY(0.046, 0.046, 0.07, 20), color: a, y: 0.11, rx: Math.PI / 2 }, { geo: B(0.12, 0.01, 0.08), color: 0x2b2f36, y: 0.005 }]),
  // a front wing replica on a little stand: main plane, two flaps, endplates, the nose tip
  fwing: (c, a = 0x17181b) => () => shopMesh([{ geo: B(0.04, 0.05, 0.04), color: 0x2b2f36, y: 0.025 }, { geo: B(0.38, 0.012, 0.09), color: c, y: 0.06 }, { geo: B(0.36, 0.01, 0.05), color: a, y: 0.075, z: -0.05, rx: 0.35 }, { geo: B(0.34, 0.01, 0.04), color: c, y: 0.09, z: -0.08, rx: 0.6 },
    ...[-1, 1].map((s) => ({ geo: B(0.008, 0.07, 0.13), color: a, x: s * 0.19, y: 0.08, z: -0.02 })), { geo: B(0.05, 0.035, 0.14), color: c, y: 0.08, z: 0.06 }]),
};
const crewShirt = (t) => ex(`${t.name} Team Crew Shirt`, '👕', 45, 'shirt', t.c[0], t.c[1], { sub: 'Paddock exclusive · what the crew wear' });
const crewCap = (t) => ex(`${t.name} Paddock Cap`, '🧢', 20, 'cap', t.c[0], t.c[1], { sub: 'Paddock exclusive' });
export const PADDOCK_STORES = {
  exclusives: { id: 'cota_paddock_excl', name: 'PADDOCK EXCLUSIVES', col: 0x17181b, fg: '#f2c12e', clerk: 0x17181b, blurb: 'Only sold inside the paddock: the shirts and caps the team crews wear.',
    items: [...TEAMS.slice(0, 6).map(crewShirt), ...TEAMS.slice(0, 6).map(crewCap), ex('Paddock Lanyard', '🎫', 6, 'card', 0x17181b, 0xf2c12e), ex('Paddock Club Mug', '☕', 9, 'mug', 0x17181b, 0xf2c12e)] },
  tyres: { id: 'cota_paddock_tyres', name: 'TYRE & WING SHOP', col: 0xd0021b, fg: '#ffffff', clerk: 0x17181b, blurb: 'Mini tyres in every compound and 1:4 front wing replicas from the teams.',
    items: [ex('Mini Soft Tyre', '🛞', 12, 'tyre', 0xe8322b), ex('Mini Medium Tyre', '🛞', 12, 'tyre', 0xf2c12e), ex('Mini Hard Tyre', '🛞', 12, 'tyre', 0xf4f4f4), ex('Mini Intermediate Tyre', '🛞', 12, 'tyre', 0x2bb24c), ex('Mini Wet Tyre', '🛞', 12, 'tyre', 0x1f6fd8),
      ...TEAMS.slice(0, 8).map((t) => ex(`${t.name} Front Wing 1:4`, '🪽', 60, 'fwing', t.c[0], t.c[1], { sub: `Front wing replica · ${t.car}` })), ex('Golden Wheel Nut', '🔩', 8, 'can', 0xd9b13b, 0x17181b)] },
  trains: { id: 'cota_paddock_trains', name: 'TCNM PADDOCK TRAIN SHOP', col: 0x1b1d22, fg: '#e10600', clerk: 0xe10600, blurb: 'The paddock\'s own train shop: the Paddock Express demonstration train as a model, and more.',
    items: [ex('Paddock Express HO Model', '🚄', 40, 'loco', 0x1b1d22, 0xe10600), ex('Paddock Express N Scale Set', '🚄', 55, 'loco', 0x2a2d33, 0xe10600), ex('Grand Prix Express HO Model', '🚂', 35, 'loco', 0xd42a2a, 0xf4f4f4),
      ex('Paddock Express Poster', '🖼️', 8, 'poster', 0x1b1d22, 0xe10600), ex('TCNM Paddock Conductor Cap', '🧢', 15, 'cap', 0x1b1d22, 0xe10600), ex('TCNM Paddock Mug', '☕', 9, 'mug', 0x1b1d22, 0xe10600), ex('Paddock Express Plush', '🧸', 14, 'plush', 0x1b1d22, 0xe10600)] },
  vip: { id: 'cota_paddock_vip', name: 'VIP SUITE BAR', col: 0x0f2a4a, fg: '#d9b13b', clerk: 0x0f2a4a, blurb: 'Drinks and snacks for the VIP suite.',
    items: [ex('Fresh Lemonade', '🍋', 4, 'cup', 0xf2e94e), ex('Strawberry Smoothie', '🍓', 5, 'cup', 0xe8506a), ex('Sparkling Apple Juice', '🍏', 4, 'bottle', 0xc9e06b, 0xd9b13b), ex('Paddock Brownie', '🍫', 4, 'bag', 0x4a2c1c, 0xd9b13b), ex('Fruit Cup', '🍇', 4, 'cup', 0x8e44ad)] },
  // things you earn here (not sold): built in the spark shop, the trophy photo, the reaction wall medal
  prizes: { id: 'cota_paddock_prize', name: 'PADDOCK', col: 0x17181b, fg: '#ffffff', items: [ex('Paddock-Built Mini Front Wing', '🪽', 0, 'fwing', 0x17181b, 0xe10600, { sub: 'You built it yourself in the Maker Garage' }),
    ex('Paddock Trophy Photo', '📸', 0, 'photo', 0xd9b13b, 0x17181b, { sub: 'You and the trophy, in the COTA paddock' }), ex('Reaction Wall Medal', '🏅', 0, 'trophy', 0xd9b13b, 0x0f2a4a, { sub: 'Faster than a driver on the prep room wall' })] },
};
extendShop({ looks: LOOKS, stores: Object.values(PADDOCK_STORES) });
const PRIZE = { wing: PADDOCK_STORES.prizes.items[0], photo: PADDOCK_STORES.prizes.items[1], medal: PADDOCK_STORES.prizes.items[2] };

// ---------------------------------------------------------------- the broadcast and the strategy pages
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function sessionWords(race) {
  return race.state === 'quali' ? 'QUALIFYING ' + clock(Math.max(0, 900 - race.timer)) : race.state === 'parc' ? 'QUALIFYING OVER' : race.state === 'togrid' ? 'CARS TO THE GRID' : race.state === 'grid' ? 'ON THE GRID'
    : race.state === 'lights' ? 'LIGHTS' : race.state === 'done' ? 'RACE OVER' : race.flag === 'vsc' ? 'VIRTUAL SAFETY CAR' : race.flag === 'chequered' ? 'CHEQUERED FLAG' : 'LAP ' + Math.max(1, race.lap) + ' / ' + (race.laps || '');
}
const teamCol = (c) => (c === 0x161616 || c === 0x17181b ? 0xf2f2f2 : c);
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, t, g: c.getContext('2d') }; }

// the TV picture: timing tower on the left, the circuit with every car on it, the session, the last news
function drawBroadcast(B2, race, map) {
  const { g, t } = B2, W = 1024, H = 576;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c1a2e'); bg.addColorStop(1, '#050a12'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the circuit
  const { pts, x0, z0, k, ox, oy } = map;
  g.strokeStyle = '#3d4c63'; g.lineWidth = 14; g.lineJoin = 'round'; g.beginPath();
  pts.forEach(([x, z], i) => { const px = ox + (x - x0) * k, py = oy + (z - z0) * k; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.closePath(); g.stroke();
  g.strokeStyle = '#c9d3e0'; g.lineWidth = 4; g.stroke();
  for (const c of race.cars) {
    if (c.gone) continue;
    const px = ox + (c.x - x0) * k, py = oy + (c.z - z0) * k;
    g.fillStyle = hex(teamCol(c.colors[0])); g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke();
  }
  // the timing tower
  g.fillStyle = 'rgba(8,10,16,0.88)'; g.fillRect(16, 70, 260, 450);
  g.font = 'bold 22px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle';
  race.order().slice(0, 12).forEach((c, i) => {
    const y = 92 + i * 36;
    g.fillStyle = i % 2 ? '#141a26' : '#0f141e'; g.fillRect(16, y - 17, 260, 34);
    g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(String(i + 1), 50, y);
    g.fillStyle = hex(teamCol(c.colors[0])); g.fillRect(58, y - 12, 5, 24);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(c.code, 72, y);
    g.textAlign = 'right'; g.fillStyle = c.out ? '#ff6b5e' : c.inPit ? '#f2c12e' : '#cfd8e6';
    const q = race.isQuali && race.isQuali();
    g.fillText(c.out ? 'OUT' : c.inPit ? 'PIT' : q ? (c.qbest != null ? (i ? '+' + c.gap.toFixed(3) : race.fmt(c.qbest)) : '') : i === 0 ? 'LEADER' : c.gap != null ? '+' + c.gap.toFixed(1) : '', 236, y);
    g.fillStyle = (TYRES[c.tyre] || {}).col || '#fff'; g.beginPath(); g.arc(258, y, 9, 0, Math.PI * 2); g.fill();
  });
  // the top bar: the channel, LIVE, the session
  g.fillStyle = '#c8102e'; g.fillRect(16, 16, 92, 40); g.fillStyle = '#fff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText('LIVE', 62, 37);
  g.fillStyle = 'rgba(8,10,16,0.88)'; g.fillRect(116, 16, 892, 40); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('TCNM SPORTS · COTA GRAND PRIX', 132, 37);
  g.textAlign = 'right'; g.fillStyle = '#f2c12e'; g.fillText(sessionWords(race), 994, 37);
  const last = race.events[race.events.length - 1];
  if (last) { g.fillStyle = 'rgba(27,42,107,0.92)'; g.fillRect(300, 520, 708, 40); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.fillText(last.text.slice(0, 70), 316, 541); }
  t.needsUpdate = true;
}
// the team's strategy page: both cars, their tyres and plans, the gaps, the pit window
function drawStrategy(S2, race, team) {
  const { g, t } = S2, W = 512, H = 288;
  g.fillStyle = '#0b0e14'; g.fillRect(0, 0, W, H);
  g.fillStyle = hex(team.c[0]); g.fillRect(0, 0, W, 36); g.fillStyle = team.c[0] === 0xf2f2f2 || team.c[0] === 0xf4f4f4 || team.c[0] === 0xc8ccd0 || team.c[0] === 0xb9bfc7 ? '#111' : '#fff';
  g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(team.name.toUpperCase() + ' · STRATEGY', 12, 19); g.textAlign = 'right'; g.fillText(sessionWords(race), W - 12, 19);
  const order = race.order(), laps = race.laps || 15;
  race.cars.filter((c) => c.team === team.name).forEach((c, k) => {
    const y = 64 + k * 104, pos = order.indexOf(c) + 1;
    g.fillStyle = '#141a26'; g.fillRect(8, y - 20, W - 16, 96);
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillText(`P${pos}  ${c.code}  #${c.num}`, 18, y);
    g.font = 'bold 18px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#9fb0cc';
    g.fillText(c.out ? 'OUT OF THE RACE' : c.inPit ? 'IN THE PIT LANE' : pos === 1 ? 'LEADING' : c.gap != null ? `GAP +${c.gap.toFixed(1)} s` : '', 230, y);
    g.fillStyle = (TYRES[c.tyre] || {}).col || '#fff'; g.beginPath(); g.arc(W - 36, y, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.textAlign = 'center'; g.fillText(c.tyre || '', W - 36, y + 1);
    // the plan as a bar over the race distance: one block per stint in its tyre's colour, a marker where they are now
    const plan = (c.plan && c.plan.tyres) || [c.tyre], x0 = 18, x1 = W - 18, yb = y + 30;
    plan.forEach((ty, i) => { g.fillStyle = (TYRES[ty] || {}).col || '#888'; g.fillRect(x0 + (x1 - x0) * i / plan.length + 1, yb, (x1 - x0) / plan.length - 2, 16); });
    const lap = Math.max(0, Math.min(laps, race.lap || 0)); g.fillStyle = '#fff'; g.fillRect(x0 + (x1 - x0) * lap / laps - 1, yb - 6, 3, 28);
    g.font = '14px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#9fb0cc'; g.fillText(`PLAN: ${plan.join(' → ')}   ·   PIT WINDOW LAPS ${Math.round(laps * 0.35)}–${Math.round(laps * 0.6)}`, 18, yb + 34);
  });
  t.needsUpdate = true;
}

// people as merged low-poly parts (terminal.js's personParts), turned to face `face` and put at (x, y, z)
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _wm = new THREE.Matrix4();
function bakePerson(out, look, pose, x, y, z, face) {
  _wm.makeRotationY(face); _wm.setPosition(x, y, z);
  for (const p of personParts({ hair: 0x2a1d14, ...look }, pose)) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    _pe.set(p.rx || 0, p.ry || 0, p.rz || 0); _pq.setFromEuler(_pe); _pv.set(p.x || 0, p.y || 0, p.z || 0); _ps.set(p.sx || 1, p.sy || 1, p.sz || 1);
    _pm.compose(_pv, _pq, _ps); g.applyMatrix4(_pm); g.applyMatrix4(_wm);
    out.push({ geo: g, color: p.color });
  }
}
const LOOKS_P = (rng, shirt, pants = 0x23262d) => ({ shirt, pants, skin: SKIN[Math.floor(rng() * 4)], hair: [0x2a1d14, 0x3a2a1c, 0x6b4a2c, 0x1a1a1e, 0xc9a35a][Math.floor(rng() * 5)] });

// a standing rig (guards, hosts): dressed, posed, at (x, z) in world space facing yaw
function rigAt(parent, look, x, y, z, yaw, scale = 0.64) {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = yaw; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h); return rig;
}

// o: { amenities, labels, footprints, race, mapPts, GPITCH, garage: { a0, a1, n0, n1 } }
export function buildCotaPaddock(root, o) {
  const group = new THREE.Group(); root.add(group);
  const detail = new THREE.Group(); group.add(detail);             // people, screens, small things: hidden when far
  const parts = [], glass = [], lights = [], ceil = [];
  const rng = mulberry32(5512);
  const amen = o.amenities, ctx = { amenities: amen, labels: o.labels };
  const W = (a, n) => A(a, n);
  // a part in the paddock's own measure: (a, n), y above the ground there, turned `ry` from the straight
  const P = (geo, color, a, n, y, ry = 0, extra = {}) => { const [x, z] = W(a, n); parts.push({ geo, color, x, y: gyA(a) + y, z, ry: YAW + ry, ...extra }); };
  const PG = (geo, a, n, y, ry = 0) => { const [x, z] = W(a, n); glass.push({ geo, color: 0xffffff, x, y: gyA(a) + y, z, ry: YAW + ry }); };
  const PL = (geo, color, a, n, y, ry = 0) => { const [x, z] = W(a, n); lights.push({ geo, color, x, y: gyA(a) + y, z, ry: YAW + ry }); };
  // a blocker in (a, n): hn across, ha along
  const block = (a, n, hn, ha, top, bot) => { const [x, z] = W(a, n); return addBlocker(x, z, YAW, hn, ha, gyA(a) + top, bot != null ? gyA(a) + bot : -Infinity); };
  const foot = (a, n, ha, hn) => o.footprints.push([a, n, ha, hn]);
  const signAt = (text, bg, fg, w, h, a, n, y, face, opts = {}) => { const [x, z] = W(a, n); return sign(group, text, bg, fg, w, h, x, gyA(a) + y, z, face, opts); };
  const FACE_A = YAW, FACE_MA = YAW + Math.PI, FACE_N = YAW + Math.PI / 2, FACE_MN = YAW - Math.PI / 2;   // a sign facing +a, -a, +n, -n
  const out = { motorhomes: [], gate: null, lounge: null, demos: {}, unlockZones: [], seats: [], fx: [] };

  // ================================================================ the ground: paving over the new part of the paddock
  for (let a = PADDOCK.a0 + 4; a < PADDOCK.a1 - 4; a += 10) P(B(80, 0.05, 10.02), Math.round(a / 10) % 2 ? 0xa7aaae : 0xa1a4a8, a + 5, 153, 0.025);
  P(B(26, 0.05, 4), 0xb9bbbf, 63, 76, 0.03);                         // the paddock street out to the gate
  P(B(48, 0.05, 15), 0xb9bbbf, 93.6, 71, 0.03);                      // outside: the way from the footbridge's stairs to the gate

  // ================================================================ the security fence
  // 2.6 m panels on posts every 3 m, a black scrim printed PADDOCK · PASS HOLDERS ONLY on both faces
  {
    const H = 2.6, c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#121418'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#c8102e'; g.fillRect(0, 108, 1024, 8);
    g.fillStyle = '#ffffff'; g.font = 'bold 44px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText('F1 PADDOCK', 30, 56); g.fillStyle = '#9aa3ad'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('PASS HOLDERS ONLY  ·  CIRCUIT OF THE AMERICAS', 330, 58);
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const v = [], uv = [], idx = [];
    const run = (a0, n0, a1, n1) => {
      const L = Math.hypot(a1 - a0, n1 - n0), k = Math.ceil(L / 3);
      for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k, n = n0 + (n1 - n0) * i / k; P(CY(0.05, 0.06, H + 0.2, 10), 0x5a5f66, a, n, (H + 0.2) / 2); }
      const [x0, z0] = W(a0, n0), [x1, z1] = W(a1, n1), y0 = gyA(a0), y1 = gyA(a1), b = v.length / 3;
      v.push(x0, y0 + 0.15, z0, x1, y1 + 0.15, z1, x1, y1 + H, z1, x0, y0 + H, z0); uv.push(0, 0, L / 8, 0, L / 8, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      P(B(0.06, 0.06, 0.06), 0x5a5f66, a0, n0, H + 0.05);
      const am = (a0 + a1) / 2, nm = (n0 + n1) / 2;
      if (a0 === a1) block(am, nm, L / 2 + 0.1, 0.2, H + 0.4); else block(am, nm, 0.2, L / 2 + 0.1, H + 0.4);
    };
    run(PADDOCK.a0, PADDOCK.n0 - 1.5, PADDOCK.a0, PADDOCK.n1);                 // west, from the pit lane fence
    run(PADDOCK.a0, PADDOCK.n1, PADDOCK.a1, PADDOCK.n1);                       // north
    run(PADDOCK.a1, PADDOCK.n1, PADDOCK.a1, PADDOCK.gate.n1);                  // east, north of the gate
    run(PADDOCK.a1, PADDOCK.gate.n0, PADDOCK.a1, PADDOCK.n0 - 1.5);            // east, south of the gate, to the pit lane fence
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); m.receiveShadow = true; group.add(m);
  }

  // ================================================================ the PADDOCK ENTRANCE: four speed gates, guards
  {
    const g = PADDOCK.gate, a = g.a, LANES = [71.5, 74, 76.5, 79];       // lanes 0..2 in, lane 3 out
    // canopy on four columns, the name over the way in and EXIT over the way out
    for (const [da, n] of [[-6, 64.6], [6, 64.6], [-6, 89.4], [6, 89.4]]) P(CY(0.18, 0.2, 4.4, 16), 0x2b2d31, a + da, n, 2.2);
    P(B(27, 0.4, 14), 0x1b1d22, a, 77, 4.6); P(B(27.2, 0.9, 0.3), 0xc8102e, a + 7.1, 77, 4.4); P(B(27.2, 0.9, 0.3), 0x1b1d22, a - 7.1, 77, 4.4);
    for (let k = 0; k < 6; k++) PL(B(0.3, 0.05, 11), 0xfff6e0, a, 66.5 + k * 4.4, 4.38);
    signAt('PADDOCK ENTRANCE', '#c8102e', '#ffffff', 16, 0.85, a + 7.27, 77, 4.45, FACE_A, { lit: true, px: 2048, sub: null });
    signAt('PADDOCK PASS HOLDERS ONLY · TAP YOUR PASS ON THE READER', '#17181b', '#f2c12e', 14, 0.5, a + 7.3, 77, 3.75, FACE_A, { lit: true, px: 2048 });
    signAt('EXIT · THANK YOU FOR VISITING THE PADDOCK', '#1b1d22', '#ffffff', 16, 0.85, a - 7.27, 77, 4.45, FACE_MA, { lit: true, px: 2048 });
    // the dividers between the lanes: steel cabinets with glass tops, a reader on the outside end of every way-in lane
    for (const n of [70.25, 72.75, 75.25, 77.75, 80.25]) { P(B(0.45, 1.0, 2.6), 0x8a8f96, a, n, 0.5); P(B(0.47, 0.05, 2.62), 0x2b2d31, a, n, 1.02); block(a, n, 0.25, 1.3, 1.1); }
    const readerMats = LANES.map(() => new THREE.MeshBasicMaterial({ color: 0x5a7fa8, toneMapped: false }));
    const flaps = [], lanes = [];
    LANES.forEach((n, i) => {
      const side = i === 3 ? -1 : 1;                                       // which end the reader is on (outside for in-lanes)
      P(B(0.22, 1.15, 0.22), 0x2b2d31, a + side * 1.6, n - 1.0, 0.575);
      const [rx, rz] = W(a + side * 1.6 + side * 0.12, n - 1.0);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), readerMats[i]); pad.position.set(rx, gyA(a) + 1.05, rz); pad.rotation.y = side > 0 ? FACE_A : FACE_MA; detail.add(pad);
      // two glass flaps, hinged on the cabinets either side, swinging back to lie along the lane when open
      for (const s of [-1, 1]) {
        const pivot = new THREE.Object3D(); const [px, pz] = W(a, n + s * 1.0); pivot.position.set(px, gyA(a) + 0.95, pz); pivot.rotation.y = YAW; group.add(pivot);
        const f = new THREE.Mesh(B(0.42, 0.75, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xd8ecf6, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false }));
        f.position.set(-s * 0.21, 0, 0); f.renderOrder = 2; pivot.add(f); flaps.push({ pivot, lane: i, s });
      }
      const bl = block(a, n, 1.0, 0.12, 1.2);
      lanes.push({ n, block: bl, top: bl.topY, open: 0, t: 0, mat: readerMats[i] });
    });
    // the guard booth (south) and the pass office (north): solid, so nobody walks round the lanes
    for (const [n0, n1, name] of [[64.4, 70.0, 'SECURITY'], [80.5, 89.3, 'PASS OFFICE']]) {
      const nm = (n0 + n1) / 2, hn = (n1 - n0) / 2;
      P(B(n1 - n0, 3.0, 5.0), 0xe8e8ea, a + 1.0, nm, 1.5); P(B(n1 - n0 + 0.2, 0.25, 5.2), 0x1b1d22, a + 1.0, nm, 3.1);
      PG(B(n1 - n0 - 1.0, 1.2, 0.06), a + 3.53, nm, 1.8); PG(B(n1 - n0 - 1.0, 1.2, 0.06), a - 1.53, nm, 1.8);
      P(B(n1 - n0 - 0.8, 0.08, 0.5), 0x8a8f96, a + 3.7, nm, 1.05);
      signAt(name, '#1b1d22', '#ffffff', Math.min(4, hn * 1.6), 0.45, a + 3.56, nm, 2.7, FACE_A, { lit: true, px: 1024 });
      block(a + 1.0, nm, hn, 2.5, 3.2);
    }
    // the sign that says how to get a pass, outside
    P(B(0.12, 2.6, 0.12), 0x2b2d31, a + 10, 92.5, 1.3); P(B(0.12, 2.6, 0.12), 0x2b2d31, a + 10, 95.5, 1.3);
    signAt('NO PASS? ORDER ONE IN THE ORDERS APP · PICK IT UP AT THE FOUR SEASONS MAIL ROOM', '#17181b', '#ffffff', 3.4, 1.0, a + 10.08, 94, 2.0, FACE_A, { lit: true, px: 1536 });
    block(a + 10, 94, 1.6, 0.15, 2.6);
    // guards in dark suits at the lanes, one in each booth
    const guard = { shirt: 0x1d2027, pants: 0x1d2027, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x111111, shortSleeve: false };
    rigAt(detail, guard, ...((([x, z]) => [x, gyA(a), z])(W(a + 4.4, 81.6))), FACE_A - Math.PI * 0.15);
    rigAt(detail, { ...guard, skin: SKIN[0], hair: 0x6b4a2c }, ...((([x, z]) => [x, gyA(a), z])(W(a - 3.2, 69.0))), FACE_MA + Math.PI * 0.2);
    { const pp = []; bakePerson(pp, { shirt: 0x1d2027, pants: 0x1d2027, skin: SKIN[1] }, 'stand', 0, 0, 0, 0); const m = new THREE.Mesh(mergeParts(pp), PART_MAT); const [x, z] = W(a + 2.6, 67.2); m.position.set(x, gyA(a), z); m.rotation.y = FACE_A; detail.add(m); }
    { const pp = []; bakePerson(pp, { shirt: 0xf2f2f2, pants: 0x1d2027, skin: SKIN[3] }, 'stand', 0, 0, 0, 0); const m = new THREE.Mesh(mergeParts(pp), PART_MAT); const [x, z] = W(a + 2.6, 85); m.position.set(x, gyA(a), z); m.rotation.y = FACE_A; detail.add(m); }
    foot(a, 77, 7, 13);
    const openLane = (i, secs = 4.5) => { const L = lanes[i]; L.t = secs; L.block.topY = -Infinity; L.mat.color.set(0x26d07c); };
    const refuse = (i) => { const L = lanes[i]; L.mat.color.set(0xe8322b); L.t = -1.5; };
    LANES.forEach((n, i) => {
      if (i < 3) {
        const [x, z] = W(a + 2.2, n);
        amen.push({ x, z, y: gyA(a), r: 1.3, kind: 'paddockgate', label: '🎫 Press E — tap your paddock pass on the reader', use: (c) => {
          if (hasPaddockPass(c.owns)) { openLane(i); c.toast(promoOn() ? '✅ Beep! Promo: welcome to the paddock. Walk on through.' : '✅ Beep! Paddock pass accepted. Welcome to the paddock: walk on through.', 4500); }
          else { refuse(i); c.toast(passRefusal(c.owns), 7000); }
        } });
      } else {
        const [x, z] = W(a - 2.2, n);
        amen.push({ x, z, y: gyA(a), r: 1.3, kind: 'paddockgate', label: '🚪 Press E — leave the paddock', use: (c) => { openLane(i); c.toast('👋 Thanks for visiting the paddock!', 3000); } });
        const [x2, z2] = W(a + 2.2, n);
        amen.push({ x: x2, z: z2, y: gyA(a), r: 1.3, kind: 'paddockgate', label: '🚪 This lane is the way out. Tap your pass at one of the other three', use: (c) => c.toast('🚪 This lane is the way out. Tap your paddock pass at one of the three lanes to its right.', 4000) });
      }
    });
    out.gate = { lanes, openLane, outside: W(a + 8, 76), inside: W(a - 6, 76), y: gyA(a),
      update(dt) {
        for (const L of lanes) {
          if (L.t > 0) { L.t -= dt; L.open = Math.min(1, L.open + dt * 3); if (L.t <= 0) { L.block.topY = L.top; L.mat.color.set(0x5a7fa8); } }
          else { L.open = Math.max(0, L.open - dt * 3); if (L.t < 0) { L.t = Math.min(0, L.t + dt); if (L.t === 0) L.mat.color.set(0x5a7fa8); } }
        }
        for (const f of flaps) f.pivot.rotation.y = YAW + f.s * lanes[f.lane].open * Math.PI / 2;
      } };
  }

  // ================================================================ the broadcast (one picture for every TV here)
  const BC = canvasTex(1024, 576);
  const map = (() => {
    const pts = o.mapPts; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const k = Math.min(660 / (x1 - x0), 420 / (z1 - z0)); return { pts, x0, z0, k, ox: 300 + (700 - (x1 - x0) * k) / 2, oy: 80 + (430 - (z1 - z0) * k) / 2 };
  })();
  const BC_MAT = new THREE.MeshBasicMaterial({ map: BC.t, toneMapped: false });
  const tv = (parent, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), BC_MAT); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  drawBroadcast(BC, o.race, map);

  // ================================================================ the back of the team garages, the paddock street (cotagarages.js)
  out.garages = buildCotaGarages(group, { race: o.race, mapPts: o.mapPts, GPITCH: o.GPITCH, garage: o.garage, bcMat: BC_MAT, amenities: amen, footprints: null });

  // ================================================================ the motorhomes: walk-in, hospitality and strategy
  const strat = TEAMS.map(() => canvasTex(512, 288));
  TEAMS.forEach((team, t) => {
    const a = -480 + o.GPITCH / 2 + t * o.GPITCH, w = 36, d = 22, h = 4.2, c1 = team.c[0], c2 = team.c[1];
    const light = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 150;
    const S = site(group, a, 90, -1);
    shell(S, { w, d, h, wall: c1, trim: c2, name: team.name.toUpperCase(), bg: hex(c1), fg: light(c1) ? '#111111' : '#ffffff', floor: 0xd9d6cf, door: 6 });
    // the upper storey (closed: the team's offices) and the roof deck, glass all along the front
    S.box(d, 3.6, w, c2, d / 2, FLOOR + h + 0.45 + 1.8, 0);
    S.glass.push({ geo: B(0.08, 2.6, w - 1.2), color: 0xffffff, x: -0.06, y: FLOOR + h + 0.45 + 1.8, z: 0 });
    S.box(0.1, 2.6, w - 1.2, 0x1d2a38, 0.02, FLOOR + h + 0.45 + 1.8, 0);
    S.box(d + 1.0, 0.35, w + 1.0, 0xe8e8e8, d / 2, FLOOR + h + 4.25, 0);
    // the partition to the strategy room, a door in the middle marked TEAM ONLY
    const PX = 12;
    for (const sd of [-1, 1]) { S.box(0.2, h, w / 2 - 1.5, 0xf0eee9, PX, FLOOR + h / 2, sd * (w / 4 + 0.75)); S.block(PX, sd * (w / 4 + 0.75), 0.15, w / 4 - 0.75, FLOOR + h); }
    S.box(0.2, h - 2.4, 3.0, 0xf0eee9, PX, FLOOR + 2.4 + (h - 2.4) / 2, 0);
    S.ceil.push({ geo: B(0.03, h - 0.2, w - 0.8), color: 0xffffff, x: PX - 0.12, y: FLOOR + h / 2, z: 0 });
    sign(S.group, 'STRATEGY ROOM · TEAM ONLY', '#17181b', '#f2c12e', 2.8, 0.36, PX - 0.12, FLOOR + 2.7, 0, -Math.PI / 2, { lit: true, px: 1024 });
    sign(S.group, team.name.toUpperCase(), hex(c1), light(c1) ? '#111111' : '#ffffff', 5.0, 0.9, PX - 0.12, FLOOR + 3.3, -9, -Math.PI / 2, { lit: true, px: 1024 });
    tv(S.detail, 3.2, 1.8, PX - 0.17, FLOOR + 2.1, 8.5, -Math.PI / 2);
    S.box(0.06, 1.9, 3.3, 0x111214, PX - 0.1, FLOOR + 2.1, 8.5);
    // hospitality: the bar down the left wall, round tables, guests, the host
    S.box(8, 1.05, 0.8, c1, 6.5, FLOOR + 0.525, -16.4); S.box(8.1, 0.05, 0.9, 0x2b2d31, 6.5, FLOOR + 1.07, -16.4); S.block(6.5, -16.4, 4.05, 0.45, FLOOR + 1.2);
    S.P(B(0.35, 0.4, 0.3), 0x3a3d42, 4.2, FLOOR + 1.3, -16.4); S.P(CY(0.035, 0.035, 0.25, 12), 0xd9dbe0, 8.2, FLOOR + 1.22, -16.4);
    for (let k = 0; k < 4; k++) { S.P(CY(0.2, 0.2, 0.06, 18), 0x2b2d31, 4.0 + k * 1.6, FLOOR + 0.75, -15.3); S.P(CY(0.03, 0.03, 0.72, 10), 0x8a8f96, 4.0 + k * 1.6, FLOOR + 0.37, -15.3); }
    const people = [];
    bakePerson(people, LOOKS_P(rng, c1, 0x17181b), 'stand', 6.0, FLOOR, -17.1, 0);
    for (const [x, z] of [[3.5, -9], [7.5, -9], [3.5, 7], [7.5, 6.0], [3.5, 12.5], [7.5, 12.5]]) {
      S.P(CY(0.55, 0.55, 0.05, 22), 0xf4f4f4, x, FLOOR + 0.74, z); S.P(CY(0.05, 0.05, 0.72, 10), 0x8a8f96, x, FLOOR + 0.37, z); S.block(x, z, 0.55, 0.55, FLOOR + 0.8);
      for (const sd of [-1, 1]) {
        S.P(B(0.45, 0.06, 0.45), c2, x, FLOOR + 0.46, z + sd * 0.95); S.P(B(0.45, 0.5, 0.05), c2, x, FLOOR + 0.72, z + sd * 1.17); for (const dx of [-0.18, 0.18]) S.P(B(0.04, 0.44, 0.04), 0x5a5f66, x + dx, FLOOR + 0.22, z + sd * 0.95);
        if (rng() < 0.45) bakePerson(people, LOOKS_P(rng, [0xf4f4f4, 0x3b4a6b, c1, 0xd9cbb0][Math.floor(rng() * 4)]), 'sit', x, FLOOR - 0.02, z + sd * 0.95, sd > 0 ? Math.PI : 0);
      }
    }
    // a trophy cabinet against the partition
    S.box(0.6, 1.0, 3.6, 0x17181b, PX - 0.45, FLOOR + 0.5, -4.0); S.glass.push({ geo: B(0.55, 1.1, 3.5), color: 0xffffff, x: PX - 0.45, y: FLOOR + 1.55, z: -4.0 }); S.block(PX - 0.45, -4.0, 0.3, 1.8, FLOOR + 2.1);
    for (let k = 0; k < 4; k++) { S.P(CY(0.1, 0.04, 0.22, 16), 0xd9b13b, PX - 0.45, FLOOR + 1.25, -5.2 + k * 0.8); S.P(CY(0.02, 0.03, 0.12, 10), 0xd9b13b, PX - 0.45, FLOOR + 1.07, -5.2 + k * 0.8); }
    // the strategy room: the video wall on the back wall, two team pages either side, two rows of desks with screens
    tv(S.detail, 6.4, 3.6, d - 0.15, FLOOR + 2.2, 0, -Math.PI / 2);
    S.box(0.08, 3.8, 6.6, 0x111214, d - 0.08, FLOOR + 2.2, 0);
    const SM = new THREE.MeshBasicMaterial({ map: strat[t].t, toneMapped: false });
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.0), SM); m.position.set(d - 0.15, FLOOR + 2.4, sd * 7.2); m.rotation.y = -Math.PI / 2; S.detail.add(m); S.box(0.06, 2.1, 3.7, 0x111214, d - 0.08, FLOOR + 2.4, sd * 7.2); }
    for (const x of [15.4, 18.6]) {
      S.box(0.8, 0.06, 11, 0xf0eee9, x, FLOOR + 0.75, 0); for (const z of [-5.3, 5.3]) S.box(0.75, 0.72, 0.06, 0x8a8f96, x, FLOOR + 0.37, z); S.block(x, 0, 0.42, 5.55, FLOOR + 0.8);
      for (let k = 0; k < 4; k++) {
        const z = -4.2 + k * 2.8;
        S.box(0.06, 0.4, 0.62, 0x111214, x + 0.2, FLOOR + 1.06, z - 0.33); S.box(0.06, 0.4, 0.62, 0x111214, x + 0.2, FLOOR + 1.06, z + 0.33); S.box(0.15, 0.2, 0.06, 0x3a3d42, x + 0.22, FLOOR + 0.86, z);
        for (const dz of [-0.33, 0.33]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.36), SM); m.position.set(x + 0.165, FLOOR + 1.06, z + dz); m.rotation.y = -Math.PI / 2; S.detail.add(m); }
        S.P(B(0.45, 0.08, 0.48), 0x17181b, x - 0.75, FLOOR + 0.48, z); S.P(B(0.06, 0.55, 0.45), 0x17181b, x - 1.0, FLOOR + 0.78, z); S.P(CY(0.03, 0.03, 0.44, 8), 0x5a5f66, x - 0.75, FLOOR + 0.22, z);
        if (k !== 1 || x > 16) bakePerson(people, { ...LOOKS_P(rng, c1, 0x17181b) }, 'sit', x - 0.72, FLOOR + 0.02, z, Math.PI / 2);
      }
    }
    { const m = new THREE.Mesh(mergeParts(people), PART_MAT); m.castShadow = true; S.detail.add(m); }
    S.finish();
    o.footprints.push([a, 90 + d / 2, w / 2 + 0.5, d / 2 + 0.5]);
    const [ex2, ez2] = A(a, 90);
    out.motorhomes.push({ team: team.name, a, x: ex2, z: ez2, detail: S.detail, group: S.group, tex: strat[t] });
    // E in the strategy room: what the strategists are thinking
    const [sx, sz] = S.W(14, 0);
    amen.push({ x: sx, z: sz, y: gyA(a), r: 2.6, kind: 'strategy', label: `📊 Press E — ask the ${team.name} strategists about the plan`, use: (c) => {
      const cars = o.race.cars.filter((q) => q.team === team.name), order = o.race.order();
      const words = cars.map((q) => `${q.code} P${order.indexOf(q) + 1} on ${(TYRES[q.tyre] || {}).name || q.tyre} tyres${q.plan && q.plan.tyres ? ', plan ' + q.plan.tyres.join('-') : ''}`).join(' · ');
      c.toast(`📊 ${team.name} strategy: ${words}. "Box, box" comes when the tyres drop off!`, 7500);
    } });
  });

  // ================================================================ the PADDOCK CLUB above the garages
  {
    const yb = trackY(-240), FL = yb + 5.65, a0 = -300, a1 = -180, am = (a0 + a1) / 2, n0 = o.garage.n0, n1 = o.garage.n1, nm = (n0 + n1) / 2;
    const Q = (geo, color, a, n, y, ry = 0) => { const [x, z] = W(a, n); parts.push({ geo, color, x, y: FL + y, z, ry: YAW + ry }); };
    Q(B(n1 - n0 - 0.8, 0.03, a1 - a0), 0x2a3346, am, nm, 0.015);
    { const [x, z] = W(am, nm); addWalkable(x, z, YAW, (n1 - n0) / 2 - 0.4, (a1 - a0) / 2, FL + 0.03, FL - 2.0); addInterior(x, z, YAW, (n1 - n0) / 2 - 0.3, (a1 - a0) / 2, FL + 0.03, yb + 10.85); }
    // end walls, the glass balustrade along the front (the garages' glass is above it), the ceiling and its lights
    for (const a of [a0, a1]) { Q(B(n1 - n0, 5.25, 0.3), 0xe6e3dc, a, nm, 2.62); const [x, z] = W(a, nm); addBlocker(x, z, YAW, (n1 - n0) / 2, 0.2, yb + 11, FL - 0.4); }
    Q(B(0.06, 1.15, a1 - a0), 0xffffff, am, n0 + 0.6, 0.62); { const [x, z] = W(am, n0 + 0.6); addBlocker(x, z, YAW, 0.25, (a1 - a0) / 2, yb + 11, FL - 0.4); }
    glass.push((() => { const [x, z] = W(am, n0 + 0.62); return { geo: B(0.04, 1.1, a1 - a0), color: 0xffffff, x, y: FL + 0.6, z, ry: YAW }; })());
    Q(B(0.12, 0.08, a1 - a0), 0x8a8f96, am, n0 + 0.6, 1.22);
    { const [x, z] = W(am, nm); lights.push(...Array.from({ length: 4 }, (_, k) => ({ geo: B(0.2, 0.05, a1 - a0 - 4), color: 0xfff6e0, x: x + (k - 1.5) * 4 * Math.cos(YAW), y: yb + 10.8, z: z - (k - 1.5) * 4 * Math.sin(YAW), ry: YAW }))); }
    { const [x, z] = W(am, nm); ceil.push({ geo: B(n1 - n0 - 0.6, 0.04, a1 - a0 - 0.6), color: 0xffffff, x, y: yb + 10.84, z, ry: YAW }); }
    // the back wall inside: lining, PADDOCK CLUB, the lift doors
    Q(B(0.1, 5.1, a1 - a0 - 0.6), 0xe6e3dc, am, n1 - 0.45, 2.6);
    signAt('PADDOCK CLUB · ABOVE THE GARAGES', '#0f2a4a', '#d9b13b', 12, 1.0, -270, n1 - 0.52, 5.65 + 3.4 + (yb - gyA(-270)), FACE_MN, { lit: true, px: 2048 });
    Q(B(0.15, 2.4, 2.4), 0x8a8f96, -240, n1 - 0.55, 1.2); Q(B(0.16, 2.2, 0.04), 0x2b2d31, -240, n1 - 0.56, 1.1);
    signAt('LIFT · PADDOCK', '#2b2d31', '#ffffff', 1.8, 0.3, -240, n1 - 0.64, 5.65 + 2.65 + (yb - gyA(-240)), FACE_MN, { lit: true, px: 512 });
    // the bar at the back, west of the lift
    Q(B(0.9, 1.05, 14), 0x0f2a4a, -265, n1 - 3.2, 0.525); Q(B(1.0, 0.05, 14.1), 0xd9b13b, -265, n1 - 3.2, 1.07); { const [x, z] = W(-265, n1 - 3.2); addBlocker(x, z, YAW, 0.5, 7.05, FL + 1.2, FL - 0.4); }
    const people = [], rl = mulberry32(77);
    bakePerson(people, { shirt: 0xffffff, pants: 0x17181b, skin: SKIN[1] }, 'stand', 0, 0, 0, 0);
    const host = new THREE.Mesh(mergeParts(people.splice(0)), PART_MAT); { const [x, z] = W(-265, n1 - 2.2); host.position.set(x, FL, z); host.rotation.y = FACE_MN; detail.add(host); }
    // couches facing the glass, two rows, coffee tables, guests; the TVs hang over the glass
    const seatMount = new THREE.Object3D(); group.add(seatMount);
    const seatRide = { name: 'Paddock Club couch', emoji: '🛋', mounts: [seatMount], seat: { x: 0, y: 0, z: 0 }, board: { x: 0, y: 0, z: 0 }, camDist: 6, eye: { x: 0, y: 1.2, z: 0.05 } };
    for (let a = a0 + 6; a <= a1 - 6; a += 8) for (const n of [49.5, 54.5]) {
      if (a > -250 && a < -230) continue;                                   // (the way from the lift to the glass)
      const col = [0x2b3a55, 0x3a2f4a, 0x24413a][Math.floor(rl() * 3)];
      Q(B(0.95, 0.45, 2.6), col, a, n, 0.225); Q(B(0.3, 0.55, 2.6), col, a, n + 0.6, 0.6); for (const s of [-1, 1]) Q(B(1.2, 0.62, 0.22), col, a + s * 1.4, n + 0.05, 0.31);
      Q(B(0.9, 0.06, 1.5), 0x17181b, a, n - 1.5, 0.44); Q(B(0.8, 0.4, 0.08), 0x2b2d31, a, n - 1.5, 0.2);
      { const [x, z] = W(a, n + 0.1); addBlocker(x, z, YAW, 0.75, 1.55, FL + 0.75, FL - 0.4); }
      { const [x, z] = W(a, n - 1.5); addBlocker(x, z, YAW, 0.45, 0.75, FL + 0.48, FL - 0.4); }
      for (const k of [-0.7, 0.7]) if (rl() < 0.5) { const [x, z] = W(a + k, n + 0.05); bakePerson(people, LOOKS_P(rl, [0xf4f4f4, 0xc8102e, 0x1b2a6b, 0xf2c12e, 0x16a34a][Math.floor(rl() * 5)]), 'sit', x, FL - 0.02, z, FACE_MN); }
      const seatAt = W(a, n - 0.05), seat = { x: seatAt[0], z: seatAt[1], y: FL + 0.45 };
      amen.push({ x: seat.x, z: seat.z, y: FL, r: 1.6, kind: 'loungeseat', label: '🛋 Press E — sit on the couch and watch the race', use: (c) => {
        seatMount.position.set(seat.x, seat.y, seat.z); seatMount.rotation.set(0, FACE_MN, 0); seatMount.updateMatrixWorld(true);
        const [bx, bz] = W(a, n - 1.0); seatRide.board = { x: bx, y: FL + 0.05, z: bz }; c.boardRide(seatRide);
      } });
    }
    for (let a = a0 + 10; a <= a1 - 10; a += 20) { const [x, z] = W(a, n0 + 2.24); tv(detail, 2.2, 1.24, x, yb + 10.15, z, FACE_N); Q(B(0.06, 1.3, 2.3), 0x111214, a, n0 + 2.17, 10.15 - 5.65); Q(B(0.04, 0.6, 0.04), 0x2b2d31, a, n0 + 2.2, 10.85 - 5.65); }
    { const m = new THREE.Mesh(mergeParts(people), PART_MAT); detail.add(m); }
    // the lift: a glass shaft against the garages' back wall, on the paddock street
    const LA = -240, LN = n1 + 2.0;
    P(B(3.6, 11.6, 3.6), 0x2b2d31, LA, LN, 5.8); PG(B(3.7, 10.8, 0.05), LA - 1.82, LN, 6.0); PG(B(3.7, 10.8, 0.05), LA + 1.82, LN, 6.0);
    P(B(0.06, 2.3, 1.6), 0x8a8f96, LA, LN + 1.81, 1.15); signAt('PADDOCK CLUB LIFT', '#0f2a4a', '#d9b13b', 2.6, 0.4, LA, LN + 1.84, 2.65, FACE_N, { lit: true, px: 1024 });
    block(LA, LN, 1.8, 1.8, 11.6); foot(LA, LN, 2, 2);
    const [ux, uz] = W(LA, n1 - 2.0), [dx, dz] = W(LA, LN + 3.2);
    amen.push({ x: dx, z: dz, y: gyA(LA), r: 1.8, kind: 'paddocklift', label: '🛗 Press E — lift up to the Paddock Club over the garages', use: (c) => {
      if (!hasPaddockPass(c.owns)) { c.toast('⛔ The Paddock Club is for holders of this weekend\'s paddock pass.', 4000); return; }
      c.moveTo(ux, FL + 0.1, uz); c.toast('🛋 The Paddock Club: couches over the pit lane. Sit down (E) and watch the race. The lift down is by the door.', 6500);
    } });
    amen.push({ x: ux, z: uz, y: FL, r: 1.8, kind: 'paddocklift', label: '🛗 Press E — take the lift back down to the paddock', use: (c) => c.moveTo(dx, gyA(LA) + 0.1, dz) });
    out.lounge = { a0, a1, floorY: FL, up: { x: dx, z: dz }, down: { x: ux, z: uz }, seatRide };
  }

  // ================================================================ along the paddock street: tyre carts, scooters, media pen
  {
    for (let t = 0; t < TEAMS.length; t++) {
      const mid = -480 + o.GPITCH / 2 + t * o.GPITCH, col = TEAMS[t].c[0];
      for (const sd of [-1, 1]) {
        const a = mid + sd * 17; if (Math.abs(a + 240) < 4) continue;
        // a tyre trolley: a frame on four castors with eight tyres in their blankets
        P(B(1.0, 0.08, 1.6), 0x5a5f66, a, 66.0, 0.32); for (const [dn, da] of [[-0.4, -0.7], [0.4, -0.7], [-0.4, 0.7], [0.4, 0.7]]) P(CY(0.07, 0.07, 0.05, 12), 0x17181b, a + da, 66.0 + dn, 0.08, 0, { rz: Math.PI / 2 });
        for (let k = 0; k < 4; k++) for (const da of [-0.36, 0.36]) P(CY(0.33, 0.33, 0.36, 22), k % 2 ? col : 0x17181b, a + da, 66.0, 0.55 + k * 0.37);
        block(a, 66.0, 0.55, 0.8, 2.1);
      }
      // a team scooter by the motorhome
      { const a = mid + 8.5, n = 87.4;
        P(B(0.12, 0.1, 1.5), col, a, n, 0.3); P(CY(0.18, 0.18, 0.08, 18), 0x17181b, a + 0.65, n, 0.18, 0, { rz: Math.PI / 2 }); P(CY(0.18, 0.18, 0.08, 18), 0x17181b, a - 0.65, n, 0.18, 0, { rz: Math.PI / 2 });
        P(B(0.08, 0.9, 0.08), 0x5a5f66, a + 0.62, n, 0.75, 0, { rx: -0.2 }); P(B(0.5, 0.05, 0.05), 0x2b2d31, a + 0.55, n, 1.2); P(B(0.3, 0.12, 0.5), 0x17181b, a - 0.3, n, 0.55);
        block(a, n, 0.3, 0.8, 1.2); }
    }
    // the media pen: barriers, a backdrop, microphones on stands
    { const a = -130, n = 119;
      P(B(0.2, 2.6, 12), 0x0f2a4a, a, n + 3, 1.3); signAt('COTA · MEDIA PEN', '#0f2a4a', '#ffffff', 10, 0.8, a, n + 2.88, 2.1, FACE_MN, { lit: false, px: 1536 });
      for (let k = 0; k < 6; k++) { P(B(0.06, 1.0, 1.9), 0xd9dbe0, a - 5 + k * 2, n - 0.5, 0.5); P(B(0.08, 0.06, 2.0), 0x8a8f96, a - 5 + k * 2, n - 0.5, 1.02); }
      for (let k = 0; k < 4; k++) { P(CY(0.015, 0.015, 1.5, 8), 0x2b2d31, a - 3.6 + k * 2.4, n - 1.0, 0.75); P(CY(0.03, 0.025, 0.12, 12), [0xc8102e, 0x1b2a6b, 0x16a34a, 0xf2c12e][k], a - 3.6 + k * 2.4, n - 1.0, 1.55); }
      block(a, n + 3, 0.2, 6, 2.6); block(a, n - 0.5, 0.15, 6, 1.1); foot(a, n + 1, 6.5, 4); }
  }

  // ================================================================ the demonstrations (n 126..148)
  // the TCNM RAILWAY demonstration train: the Paddock Express on its own length of track; walk up to it and it is yours
  {
    const n = 134.5, a0 = -480, a1 = -408, am = (a0 + a1) / 2;
    P(B(4.2, 0.3, a1 - a0), 0x8b8579, am, n, 0.15); for (let a = a0 + 0.3; a < a1; a += 0.6) P(B(2.6, 0.16, 0.24), 0x5b4636, a, n, 0.35);
    for (const s of [-0.7175, 0.7175]) { P(B(0.07, 0.15, a1 - a0), 0x8d939a, am, n + s, 0.5); P(B(0.15, 0.03, a1 - a0), 0x6b7078, am, n + s, 0.44); }
    for (const a of [a0 + 0.3, a1 - 0.3]) { P(B(2.4, 1.0, 0.5), 0xc8102e, a, n, 0.9); P(B(2.6, 0.1, 0.55), 0xf2f2f2, a, n, 1.45); }     // buffer stops
    // the platform alongside with its edge line, the sign, three lamp posts
    P(B(3.6, 0.65, a1 - a0 - 6), 0xd5d2cb, am, n + 3.7, 0.325); P(B(0.5, 0.02, a1 - a0 - 6), 0xf2c12e, am, n + 2.15, 0.66);
    { const [x, z] = W(am, n + 3.7); addWalkable(x, z, YAW, 1.8, (a1 - a0 - 6) / 2, gyA(am) + 0.65); }
    for (const da of [-24, 0, 24]) { P(CY(0.06, 0.08, 3.6, 12), 0x2b2d31, am + da, n + 5.2, 0.65 + 1.8); PL(B(0.4, 0.12, 0.4), 0xfff6e0, am + da, n + 5.2, 4.5); }
    P(B(0.15, 3.0, 0.15), 0x2b2d31, am - 4, n + 7.2, 1.5); P(B(0.15, 3.0, 0.15), 0x2b2d31, am + 4, n + 7.2, 1.5);
    signAt('TCNM RAILWAY · THE PADDOCK EXPRESS', '#1b1d22', '#e10600', 8.4, 0.9, am, n + 7.12, 2.5, FACE_MN, { lit: true, px: 2048 });
    signAt('WALK UP TO IT AND IT IS YOURS · FIND IT IN THE TRAIN MENU', '#e10600', '#ffffff', 8.4, 0.45, am, n + 7.12, 1.8, FACE_MN, { lit: true, px: 2048 });
    block(am, n + 7.2, 0.15, 4.2, 3.0);
    // the train: nose car to +a, two middle cars, tail
    const p = PADDOCK_EXPRESS;
    const cars = [buildSpeedLead(p), buildSpeedCar(p), buildSpeedCar(p), buildSpeedTail(p)];
    const total = cars.reduce((s, c) => s + c.length, 0) + 0.8 * (cars.length - 1);
    let at = am + total / 2;
    for (const c of cars) {
      const ac = at - c.length / 2, [x, z] = W(ac, n);
      c.group.position.set(x, gyA(ac) + 0.575, z); c.group.rotation.y = YAW; c.group.traverse((m) => { m.userData.noCull = true; }); group.add(c.group);
      block(ac, n, 1.5, c.length / 2, 4.4);
      at -= c.length + 0.8;
    }
    foot(am, n + 2, (a1 - a0) / 2 + 1, 6);
    for (const da of [-24, 0, 24]) { const [x, z] = W(am + da, n + 3.7); out.unlockZones.push({ defId: 'paddockexpress', x, z, r: 9, toast: '🚄 The Paddock Express is yours! The TCNM demonstration train is in your train menu now.' }); }
    out.demos.train = { a: am, n, cars };
  }
  // a demo stage: a low round plinth with a ring of light, a turntable on top, a sign on a post in front
  const stage = (a, n, r, title, sub, col) => {
    P(CY(r, r + 0.15, 0.4, 40), 0x1b1d22, a, n, 0.2); PL(new THREE.TorusGeometry(r + 0.02, 0.04, 6, 48), col, a, n, 0.4, 0); lights[lights.length - 1].rx = Math.PI / 2; lights[lights.length - 1].ry = 0;
    P(CY(r - 0.4, r - 0.4, 0.06, 40), 0x2b2d31, a, n, 0.43);
    { const [x, z] = W(a, n); addWalkable(x, z, 0, r * 0.7, r * 0.7, gyA(a) + 0.4); }
    P(B(0.1, 1.2, 0.1), 0x2b2d31, a, n - r - 1.0, 0.6); P(B(0.08, 0.8, 1.6), 0x17181b, a, n - r - 1.0, 1.4, 0, { rz: -0.3 });
    signAt(title, '#17181b', col === 0xffffff ? '#ffffff' : hex(col), 1.5, 0.3, a, n - r - 1.13, 1.58, FACE_MN, { lit: true, px: 1024 });
    signAt(sub, '#17181b', '#cfd8e6', 1.5, 0.35, a, n - r - 1.13, 1.22, FACE_MN, { lit: true, px: 1024, font: 'bold 54px "Segoe UI", Verdana, sans-serif' });
    foot(a, n, r + 0.5, r + 1.6);
  };
  // the ROBOTAXI: the Cybercab on a slow turntable. Display only.
  {
    const a = -394, n = 137, r = 4.4, type = ROADCAR_TYPES.cybercab ? 'cybercab' : 'electric';
    stage(a, n, r, 'ROBOTAXI DEMO', 'NO DRIVER · NO WHEEL · ON SHOW ONLY', 0x7fd3ff);
    const car = buildRoadCar({ type, color: 0xc2b08e, static: true }); const [x, z] = W(a, n); car.position.set(x, gyA(a) + 0.46, z); group.add(car);
    block(a, n, 2.4, 2.4, 1.9);
    out.demos.robotaxi = { car, a, n, type };
    out.fx.push((dt) => { car.rotation.y += dt * 0.18; });
    amen.push({ x, z, y: gyA(a), r: r + 2.2, kind: 'demo', label: '🚕 Press E — about the robotaxi', use: (c) => c.toast('🚕 A robotaxi drives itself: cameras all round, no steering wheel, no pedals, two seats. This one is on show only. It does not drive.', 7000) });
  }
  // the FLYING CAR: an air taxi on its plinth, its fans turning slowly. Display only.
  {
    const a = -378, n = 137, r = 4.6;
    stage(a, n, r, 'FLYING CAR DEMO', 'ELECTRIC AIR TAXI · ON SHOW ONLY', 0xb47cff);
    const fc = buildFlyingCar({ body: 0xf4f5f7, accent: 0x1b6fd8 }); const [x, z] = W(a, n); fc.group.position.set(x, gyA(a) + 0.46, z); fc.group.rotation.y = YAW + 0.6; group.add(fc.group);
    block(a, n, 2.8, 2.8, 2.4);
    out.demos.flyingcar = { car: fc, a, n };
    out.fx.push((dt) => { for (const [k, p] of fc.props.entries()) p.rotation.y += dt * (k % 2 ? -1.1 : 1.1); });
    amen.push({ x, z, y: gyA(a), r: r + 2.2, kind: 'demo', label: '🚁 Press E — about the flying car', use: (c) => c.toast('🚁 A flying car: four electric fans lift it straight up like a helicopter, then it flies like a plane. Two seats, one behind the other. This one is on show only. It does not fly.', 8000) });
  }
  // the SHOW CAR: this year's car on a turntable
  {
    const a = -362, n = 137, r = 4.4, T = TEAMS[0];
    stage(a, n, r, 'SHOW CAR', `${T.name.toUpperCase()} ${T.car} · LOOK, DON'T TOUCH`, 0xff8000);
    const car = buildF1Car({ base: T.c[0], accent: T.c[1], style: T.style, helmet: T.helmet, number: 1, wheels: 'fixed' }); const [x, z] = W(a, n); car.position.set(x, gyA(a) + 0.46, z); group.add(car);
    block(a, n, 2.6, 2.6, 1.2);
    out.fx.push((dt) => { car.rotation.y += dt * 0.22; });
    amen.push({ x, z, y: gyA(a), r: r + 2.2, kind: 'demo', label: '🏎️ Press E — about the show car', use: (c) => c.toast(`🏎️ The ${T.name} ${T.car}: a real grand prix show car. About 5.6 m long, 800 kg with the driver, over 1,000 horsepower.`, 6500) });
  }

  // ================================================================ the stores (fronts at n 156, facing the motorhomes)
  const FRONT = 156;
  const store = (def, a, w, d, extra) => {
    const S = site(group, a, FRONT, -1);
    shell(S, { w, d, h: 4.6, wall: def.id === 'cota_paddock_tyres' ? 0xf2f2f2 : 0x1b1d22, trim: def.col, name: def.name, bg: hex(def.col), fg: def.fg, floor: 0x55585f, door: 6 });
    const st = storeAtBack(S, def, w - 0.3, d, ctx);                  // (a little narrower: its side walls clear the shell's)
    if (extra) extra(S, st);
    S.finish(); o.footprints.push([a, FRONT + d / 2, w / 2 + 0.5, d / 2 + 0.5]);
    return S;
  };
  store(PADDOCK_STORES.exclusives, -464, 24, 13, (S, st) => {
    teamRails(S, st, 5.6, ctx);                                       // the teams' jackets and hoodies (teamwear.js)
    // the crew kit on two mannequins either side of the door
    for (const z of [-6, 6]) { const t = TEAMS[z < 0 ? 0 : 1]; S.P(CY(0.3, 0.3, 0.1, 18), 0x2b2d31, 2.2, FLOOR + 0.05, z); bakePerson(S.parts, { shirt: t.c[0], pants: 0x17181b, skin: 0xd9d6cf, hair: 0xd9d6cf }, 'stand', 2.2, FLOOR + 0.1, z, -Math.PI / 2); S.block(2.2, z, 0.35, 0.35, FLOOR + 1.8); }
    sign(S.group, 'ONLY SOLD INSIDE THE PADDOCK', '#f2c12e', '#17181b', 6, 0.45, -0.52, FLOOR + 3.7, 0, -Math.PI / 2, { lit: true, px: 2048 });
  });
  store(PADDOCK_STORES.tyres, -437, 20, 13, (S) => {
    // a tyre wall (all five compounds) and a full-size front wing on the floor
    for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) S.P(CY(0.34, 0.34, 0.37, 22), 0x17181b, 2.2, FLOOR + 0.19 + j * 0.38, -7.4 + k * 0.8);
    for (let k = 0; k < 5; k++) S.P(new THREE.TorusGeometry(0.28, 0.02, 6, 28), [0xe8322b, 0xf2c12e, 0xf4f4f4, 0x2bb24c, 0x1f6fd8][k], 2.2, FLOOR + 0.95, -7.4 + k * 0.8, Math.PI / 2);
    S.block(2.2, -5.8, 0.4, 2.0, FLOOR + 1.2);
    const t = TEAMS[1]; S.box(1.2, 0.3, 2.4, 0x2b2d31, 4.5, FLOOR + 0.15, 5.6); S.box(0.5, 0.04, 2.0, t.c[0], 4.5, FLOOR + 0.55, 5.6); S.box(0.3, 0.04, 1.9, t.c[1], 4.35, FLOOR + 0.65, 5.6); for (const s of [-1, 1]) S.box(0.6, 0.35, 0.03, t.c[0], 4.5, FLOOR + 0.6, 5.6 + s * 1.0); S.block(4.5, 5.6, 0.6, 1.2, FLOOR + 0.8);
  });
  store(PADDOCK_STORES.trains, -411, 20, 13, (S) => {
    // a model layout of the paddock with the Paddock Express going round on a table
    S.box(2.4, 0.8, 4.8, 0x2b2d31, 4.4, FLOOR + 0.4, -5.0); S.box(2.5, 0.05, 4.9, 0x4f7a3a, 4.4, FLOOR + 0.82, -5.0); S.block(4.4, -5.0, 1.25, 2.45, FLOOR + 1.0);
    for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; S.P(B(0.04, 0.02, 0.3), 0x8d939a, 4.4 + Math.cos(t) * 0.9, FLOOR + 0.86, -5.0 + Math.sin(t) * 1.9, -t); }
    const baker = productBaker(S.detail); baker.show(makeOf(PADDOCK_STORES.trains.items[0])(), 4.4, FLOOR + 0.86, -3.4, 0, 1.6); baker.show(makeOf(PADDOCK_STORES.trains.items[2])(), 4.4, FLOOR + 0.86, -6.6, Math.PI, 1.6); baker.finish();
  });

  // ================================================================ the MAKER GARAGE: four double containers, each a room with its own effect
  {
    const a0 = -396, n0 = FRONT, CW = 12.19, CD = 4.88, H = 2.9;
    signAt('MAKER GARAGE · BUILD IT · SEE HOW IT WORKS', '#17181b', '#f2c12e', 18, 1.0, -366, n0 - 1.0, 4.6, FACE_MN, { lit: true, px: 2048 });
    for (const da of [-24, 24]) { P(B(0.2, 5.0, 0.2), 0x2b2d31, -366 + da * 0.62, n0 - 1.0, 2.5); }
    block(-366 - 14.9, n0 - 1.0, 0.15, 0.15, 5); block(-366 + 14.9, n0 - 1.0, 0.15, 0.15, 5);
    const ROOMS = [
      { name: 'SMOKE ROOM', col: 0x7a8088, fx: 'smoke', words: 'PIT STOP SMOKE SHOW' },
      { name: 'LIGHT TUNNEL', col: 0x1b6fd8, fx: 'light', words: 'THE LIGHTS THAT START A RACE' },
      { name: 'SPARK SHOP', col: 0xe8752b, fx: 'spark', words: 'BUILD A FRONT WING' },
      { name: 'WIND TUNNEL', col: 0x16a34a, fx: 'wind', words: 'SEE THE AIR GO OVER A CAR' },
    ];
    ROOMS.forEach((R, i) => {
      const a = a0 + CW / 2 + i * (CW + 2.2), nm = n0 + CD / 2;
      // two 40 ft containers side by side, the front one's long side opened: corrugated walls, roof, floor, corner posts
      P(B(CD, 0.15, CW), 0x5a4a3a, a, nm, 0.075);
      P(B(0.08, H, CW), R.col, a, n0 + CD, H / 2); for (const s of [-1, 1]) P(B(CD, H, 0.08), R.col, a + s * CW / 2, nm, H / 2);
      P(B(CD + 0.1, 0.12, CW + 0.1), R.col, a, nm, H + 0.06);
      for (let k = 0; k < 40; k++) P(B(0.1, H - 0.3, 0.06), R.col, a - CW / 2 + 0.2 + k * 0.3, n0 + CD + 0.06, H / 2);   // corrugation ribs on the back
      for (const s of [-1, 1]) for (const dn of [0, CD]) P(B(0.18, H + 0.1, 0.18), 0x3a3d42, a + s * (CW / 2 - 0.09), n0 + dn, (H + 0.1) / 2);
      P(B(0.18, 0.2, CW), 0x3a3d42, a, n0, H - 0.1);                                                         // the header over the open side
      P(B(0.12, 0.6, CW * 0.7), 0x17181b, a, n0 - 0.08, H + 0.45); signAt(R.name, '#17181b', hex(R.col === 0x7a8088 ? 0xd9dbe0 : R.col), CW * 0.68, 0.55, a, n0 - 0.15, H + 0.45, FACE_MN, { lit: true, px: 1536 });
      signAt(R.words, hex(R.col), '#ffffff', CW * 0.6, 0.35, a, n0 + CD - 0.06, 2.2, FACE_MN, { lit: true, px: 1536 });
      { const [x, z] = W(a, nm); addWalkable(x, z, YAW, CD / 2, CW / 2, gyA(a) + 0.15); addInterior(x, z, YAW, CD / 2, CW / 2 - 0.1, gyA(a) + 0.15, gyA(a) + H); }
      block(a, n0 + CD, 0.12, CW / 2, H + 0.1); for (const s of [-1, 1]) block(a + s * CW / 2, nm, CD / 2, 0.12, H + 0.1);
      PL(B(0.15, 0.04, CW - 1), 0xfff6e0, a, n0 + CD / 2, H - 0.05);
      foot(a, nm, CW / 2 + 0.3, CD / 2 + 0.3);
      const [cx, cz] = W(a, n0 + CD - 1.4);
      const fxState = { on: 0, t: 0 };
      if (R.fx === 'smoke') {
        // a smoke machine on a flight case; E: a burst of (harmless, stage) smoke rolls out over the floor
        P(B(0.8, 0.6, 1.2), 0x17181b, a, n0 + CD - 0.8, 0.45); P(CY(0.12, 0.12, 0.3, 14), 0x5a5f66, a, n0 + CD - 1.5, 0.6, 0, { rz: Math.PI / 2 }); block(a, n0 + CD - 0.8, 0.45, 0.65, 0.8);
        const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(230,232,236,0.9)'); gr.addColorStop(1, 'rgba(230,232,236,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
        const puffs = Array.from({ length: 26 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; detail.add(sp); return { sp, t: 0, v: [0, 0] }; });
        const [sx0, sz0] = W(a, n0 + CD - 1.4);
        const ri = mulberry32(9 + i);
        let k = 0;
        out.fx.push((dt) => {
          if (fxState.t > 0) { fxState.t -= dt; if ((fxState.acc = (fxState.acc || 0) + dt) > 0.09) { fxState.acc = 0; const p = puffs[k++ % puffs.length]; p.t = 3.2; p.sp.position.set(sx0, gyA(a) + 0.5, sz0); const ang = YAW + (ri() - 0.5) * 2.2; p.v = [Math.sin(ang) * 0.6 - Math.cos(YAW) * 0.9, Math.cos(ang) * 0.6 + Math.sin(YAW) * 0.9]; p.sp.visible = true; } }
          for (const p of puffs) if (p.t > 0) { p.t -= dt; const q = 1 - p.t / 3.2; p.sp.position.x += p.v[0] * dt; p.sp.position.z += p.v[1] * dt; p.sp.position.y += dt * 0.12; p.sp.scale.setScalar(0.8 + q * 3.0); p.sp.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, q * 1.2)); if (p.t <= 0) p.sp.visible = false; }
        });
        amen.push({ x: cx, z: cz, y: gyA(a), r: 2.4, kind: 'makerfx', label: '💨 Press E — start the smoke machine', use: (c) => { fxState.t = 5; c.toast('💨 Whoosh! Stage smoke, like the clouds of tyre smoke at a burnout start. (It is safe: just water and a little glycerine.)', 6000); } });
      } else if (R.fx === 'light') {
        // a tunnel of LED panels: five red lights go on one by one and go out; E runs the start sequence
        const mats = Array.from({ length: 5 }, () => new THREE.MeshBasicMaterial({ color: 0x2a0606, toneMapped: false }));
        for (let k = 0; k < 5; k++) { const [x, z] = W(a - 3.2 + k * 1.6, n0 + CD - 0.1); const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), mats[k]); m.position.set(x, gyA(a) + 1.35, z); m.rotation.y = FACE_MN; detail.add(m); P(B(0.05, 1.0, 1.0), 0x111214, a - 3.2 + k * 1.6, n0 + CD - 0.08, 1.35); }
        const strips = new THREE.MeshBasicMaterial({ color: 0x1b6fd8, toneMapped: false });
        for (const s of [-1, 1]) { const [x, z] = W(a + s * (CW / 2 - 0.15), nm); const m = new THREE.Mesh(new THREE.PlaneGeometry(CD - 0.4, 0.12), strips); m.position.set(x, gyA(a) + 2.4, z); m.rotation.y = s > 0 ? FACE_MA : FACE_A; detail.add(m); const m2 = m.clone(); m2.position.y = gyA(a) + 0.4; detail.add(m2); }
        let hue = 0;
        out.fx.push((dt) => {
          hue = (hue + dt * 0.08) % 1; strips.color.setHSL(hue, 0.9, 0.55);
          if (fxState.t > 0) { fxState.t -= dt; const lit = Math.min(5, Math.floor((6 - fxState.t) / 0.8)); for (let k = 0; k < 5; k++) mats[k].color.set(fxState.t > 1.2 && k < lit ? 0xff2a1a : 0x2a0606); if (fxState.t <= 1.2 && !fxState.said) fxState.said = true; }
        });
        amen.push({ x: cx, z: cz, y: gyA(a), r: 2.4, kind: 'makerfx', label: '🔴 Press E — run the start lights', use: (c) => { fxState.t = 6; fxState.said = false; c.toast('🔴 One… two… three… four… five… LIGHTS OUT AND AWAY WE GO!', 6000); } });
      } else if (R.fx === 'spark') {
        // a workbench with a front wing in a jig; four E presses: cut, lay the carbon, bake, polish. Sparks fly from the grinder.
        P(B(0.9, 0.9, 4.0), 0x5a5f66, a, n0 + CD - 0.9, 0.45); P(B(0.95, 0.05, 4.1), 0x2b2d31, a, n0 + CD - 0.9, 0.92); block(a, n0 + CD - 0.9, 0.48, 2.05, 1.0);
        P(B(0.35, 0.02, 1.6), 0x17181b, a, n0 + CD - 0.9, 0.98); P(B(0.2, 0.02, 1.5), 0xe10600, a - 0.1, n0 + CD - 0.85, 1.0, 0, { rx: 0.3 });
        P(B(0.3, 0.3, 0.4), 0xe8752b, a + 1.4, n0 + CD - 0.9, 1.1);
        const sparkGeo = new THREE.BufferGeometry(), N = 60, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffc860, size: 0.06, toneMapped: false })); sparks.frustumCulled = false; detail.add(sparks);
        const [gx, gz] = W(a + 1.4, n0 + CD - 1.15), ri = mulberry32(31);
        out.fx.push((dt) => {
          for (let k = 0; k < N; k++) {
            if (life[k] <= 0 && fxState.t > 0) { life[k] = 0.5 + ri() * 0.5; pos[k * 3] = gx; pos[k * 3 + 1] = gyA(a) + 1.15; pos[k * 3 + 2] = gz; const an = ri() * Math.PI * 2; vel[k * 3] = Math.sin(an) * 1.6; vel[k * 3 + 1] = 1 + ri() * 2; vel[k * 3 + 2] = Math.cos(an) * 1.6; }
            if (life[k] > 0) { life[k] -= dt; vel[k * 3 + 1] -= 9.8 * dt; pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] = Math.max(gyA(a) + 0.16, pos[k * 3 + 1] + vel[k * 3 + 1] * dt); pos[k * 3 + 2] += vel[k * 3 + 2] * dt; if (life[k] <= 0) pos[k * 3 + 1] = -1e4; }
          }
          if (fxState.t > 0) fxState.t -= dt;
          sparkGeo.attributes.position.needsUpdate = true;
        });
        for (let k = 0; k < N; k++) pos[k * 3 + 1] = -1e4;
        const STEPS = ['✂️ Cut the shape out of the carbon sheet…', '🧵 Lay the carbon fibre over the mould…', '🔥 Bake it hard in the oven…', '✨ Polish and paint it…'];
        let step = 0;
        amen.push({ x: cx, z: cz, y: gyA(a), r: 2.4, kind: 'makerfx', get label() { return `🔧 Press E — build a front wing (${step + 1} of 4)`; }, use: (c) => {
          fxState.t = 1.4;
          if (step < 3) { c.toast(STEPS[step] + ' Press E again!', 3500); step++; return; }
          step = 0;
          if (c.owns && c.owns(PRIZE.wing.id)) c.toast('🪽 Another perfect front wing! You already have one in your backpack.', 4500);
          else { c.give(PRIZE.wing.id); c.toast('🪽 ' + STEPS[3] + ' Done! Your Paddock-Built Mini Front Wing is in your backpack.', 6500); }
        } });
      } else if (R.fx === 'wind') {
        // a car model in the tunnel with streamlines of smoke running over it; E turns the fan up
        const car = buildF1Car({ base: 0xf4f4f4, accent: 0x16a34a, style: 1, number: 0, wheels: 'fixed' }); car.scale.setScalar(0.5); const [x, z] = W(a + 1, n0 + CD - 2.0); car.position.set(x, gyA(a) + 0.95, z); car.rotation.y = FACE_MA; detail.add(car);
        P(B(1.2, 0.8, 3.2), 0x2b2d31, a + 1, n0 + CD - 2.0, 0.55); block(a + 1, n0 + CD - 2.0, 0.65, 1.65, 1.3);
        P(new THREE.TorusGeometry(1.1, 0.12, 10, 32), 0x3a3d42, a - CW / 2 + 0.6, n0 + CD - 2.0, 1.4, Math.PI / 2);
        const N = 14, L = 80, lp = new Float32Array(N * L * 3), ls = new THREE.BufferGeometry(); ls.setAttribute('position', new THREE.BufferAttribute(lp, 3));
        const lines = new THREE.Points(ls, new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, transparent: true, opacity: 0.8, toneMapped: false })); lines.frustumCulled = false; detail.add(lines);
        let ph = 0;
        out.fx.push((dt) => {
          ph += dt * (fxState.t > 0 ? 3.0 : 0.8); if (fxState.t > 0) fxState.t -= dt;
          for (let i2 = 0; i2 < N; i2++) for (let k = 0; k < L; k++) {
            const u = ((k / L + ph * 0.1) % 1), da = -CW / 2 + 1 + u * (CW - 2), h = 0.75 + (i2 % 7) * 0.12, side = (i2 < 7 ? -0.25 : 0.25);
            const over = Math.exp(-((da - 1) ** 2) / 1.2) * 0.35;                                         // the air rises over the car
            const [px, pz] = W(a + da, n0 + CD - 2.0 + side + (i2 % 7 - 3) * 0.05);
            lp[(i2 * L + k) * 3] = px; lp[(i2 * L + k) * 3 + 1] = gyA(a) + h + over; lp[(i2 * L + k) * 3 + 2] = pz;
          }
          ls.attributes.position.needsUpdate = true;
        });
        amen.push({ x: cx, z: cz, y: gyA(a), r: 2.4, kind: 'makerfx', label: '🌬️ Press E — turn the wind tunnel fan up', use: (c) => { fxState.t = 6; c.toast('🌬️ Full speed! See the smoke lines climb over the car? The wings push the car down onto the track: at top speed a grand prix car could drive upside down on a ceiling.', 8000); } });
      }
    });
  }

  // ================================================================ the DRIVER PREP ROOM and the VIP SUITE
  {
    const S = site(group, -319, FRONT, -1), w = 18, d = 13;
    shell(S, { w, d, h: 4.2, wall: 0xf2f2f2, trim: 0x0f2a4a, name: 'DRIVER PREP ROOM', bg: '#0f2a4a', fg: '#ffffff', floor: 0x8fa3b8, door: 5 });
    sign(S.group, 'WARM UP · REACTION WALL · PHYSIO', '#ffffff', '#0f2a4a', 5.4, 0.4, -0.52, FLOOR + 3.4, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the reaction wall on the back wall: 24 buttons that light one at a time
    const btnMats = Array.from({ length: 24 }, () => new THREE.MeshBasicMaterial({ color: 0x24303e, toneMapped: false }));
    S.box(0.1, 2.2, 3.6, 0x17181b, d - 0.1, FLOOR + 1.6, 0);
    for (let k = 0; k < 24; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 18), btnMats[k]); m.position.set(d - 0.17, FLOOR + 0.8 + Math.floor(k / 6) * 0.5, -1.35 + (k % 6) * 0.54); m.rotation.y = -Math.PI / 2; S.detail.add(m); }
    sign(S.group, 'REACTION WALL · HIT THE LIGHT', '#17181b', '#26d07c', 3.2, 0.32, d - 0.17, FLOOR + 2.95, 0, -Math.PI / 2, { lit: true, px: 1024 });
    // an exercise bike, a physio bed, a cool-down tub, the race suit and helmet on a stand
    S.box(0.5, 0.06, 1.2, 0x2b2d31, 4.0, FLOOR + 0.03, -6.2); S.P(CY(0.3, 0.3, 0.08, 20), 0x5a5f66, 4.0, FLOOR + 0.35, -5.8, 0); S.box(0.06, 0.8, 0.06, 0x5a5f66, 4.0, FLOOR + 0.5, -6.4); S.box(0.3, 0.06, 0.25, 0x17181b, 4.0, FLOOR + 0.92, -6.4); S.box(0.06, 0.6, 0.06, 0x5a5f66, 4.0, FLOOR + 0.8, -5.6); S.box(0.5, 0.04, 0.04, 0x17181b, 4.0, FLOOR + 1.1, -5.6); S.block(4.0, -6.0, 0.4, 0.75, FLOOR + 1.2);
    S.box(0.7, 0.7, 1.9, 0xf2f2f2, 8.0, FLOOR + 0.35, -6.4); S.box(0.72, 0.12, 1.92, 0x0f2a4a, 8.0, FLOOR + 0.76, -6.4); S.block(8.0, -6.4, 0.4, 1.0, FLOOR + 0.9);
    S.P(CY(0.75, 0.7, 0.7, 28), 0xd9dbe0, 8.0, FLOOR + 0.35, 6.0); S.P(CY(0.68, 0.68, 0.02, 28), 0x8fd3f0, 8.0, FLOOR + 0.62, 6.0); S.block(8.0, 6.0, 0.75, 0.75, FLOOR + 0.8);
    bakePerson(S.parts, { shirt: 0xc8102e, pants: 0xc8102e, skin: 0xd9d6cf, hair: 0xd9d6cf }, 'stand', 4.0, FLOOR, 6.5, -Math.PI / 2); S.P(new THREE.SphereGeometry(0.15, 18, 14), 0xc8102e, 4.0, FLOOR + 1.62, 6.5); S.block(4.0, 6.5, 0.35, 0.35, FLOOR + 1.9);
    const trainer = []; bakePerson(trainer, { shirt: 0x0f2a4a, pants: 0x17181b, skin: SKIN[2] }, 'stand', 0, 0, 0, 0);
    const tm = new THREE.Mesh(mergeParts(trainer), PART_MAT); tm.position.set(10.5, FLOOR, -3.2); tm.rotation.y = -Math.PI * 0.8; S.detail.add(tm);
    const rw = { state: 'idle', k: -1, t0: 0, best: Infinity, hits: 0, total: 0 };
    const [rx, rz] = S.W(d - 1.6, 0);
    amen.push({ x: rx, z: rz, y: gyA(-319), r: 1.8, kind: 'reaction', get label() { return rw.state === 'idle' ? '🟢 Press E — play the reaction wall (5 lights)' : '🟢 Press E — HIT IT!'; }, use: (c) => {
      const now = performance.now();
      if (rw.state === 'idle') { rw.state = 'wait'; rw.hits = 0; rw.total = 0; next(c); return; }
      if (rw.state === 'wait') { c.toast('⏳ Too soon! Wait for a light to come on.', 1500); return; }
      const ms = now - rw.t0; rw.total += ms; rw.hits++; btnMats[rw.k].color.set(0x24303e);
      if (rw.hits < 5) { rw.state = 'wait'; c.toast(`🟢 ${Math.round(ms)} ms! ${5 - rw.hits} more…`, 1200); next(c); return; }
      rw.state = 'idle'; const avg = rw.total / 5, win = avg < 450;
      if (win && !(c.owns && c.owns(PRIZE.medal.id))) { c.give(PRIZE.medal.id); c.toast(`🏅 Average ${Math.round(avg)} ms: driver quick! The Reaction Wall Medal is yours.`, 6500); }
      else c.toast(win ? `🏁 Average ${Math.round(avg)} ms: driver quick!` : `🟢 Average ${Math.round(avg)} ms. Drivers get under 450: try again!`, 5500);
    } });
    function next(c) { setTimeout(() => { rw.k = Math.floor(Math.random() * 24); btnMats[rw.k].color.set(0x26d07c); rw.t0 = performance.now(); rw.state = 'lit'; }, 600 + Math.random() * 1400); }
    S.finish(); o.footprints.push([-319, FRONT + d / 2, w / 2 + 0.5, d / 2 + 0.5]);
  }
  {
    const a = -296, w = 22, d = 14, S = site(group, a, FRONT, -1);
    shell(S, { w, d, h: 4.6, wall: 0x0f2a4a, trim: 0xd9b13b, name: 'VIP SUITE', bg: '#0f2a4a', fg: '#d9b13b', floor: 0x3a2f2a, door: 5 });
    storeAtBack(S, PADDOCK_STORES.vip, w - 0.3, d, ctx);
    // couches round a low table, the broadcast on the side wall, a signed-helmets case
    const ppl = [];
    for (const [x, z, ry] of [[3.0, -7.2, 0], [5.6, -9.6, Math.PI / 2], [3.0, 7.2, Math.PI], [5.6, 9.6, Math.PI / 2]]) {
      const c = Math.cos(ry), s = Math.sin(ry);
      S.P(B(2.6, 0.45, 0.95), 0x6b2a3a, x, FLOOR + 0.225, z, ry); S.P(B(2.6, 0.55, 0.3), 0x6b2a3a, x - s * 0.0, FLOOR + 0.6, z - c * 0.55, ry); S.block(x, z, ry ? 0.6 : 1.35, ry ? 1.35 : 0.6, FLOOR + 0.8);
      if (rng() < 0.6) bakePerson(ppl, LOOKS_P(rng, [0xf4f4f4, 0x0f2a4a, 0xd9b13b][Math.floor(rng() * 3)]), 'sit', x, FLOOR - 0.02, z, ry);
    }
    S.box(1.2, 0.4, 1.2, 0xd9b13b, 4.2, FLOOR + 0.2, -8.4); S.box(1.2, 0.4, 1.2, 0xd9b13b, 4.2, FLOOR + 0.2, 8.4);
    { const m = new THREE.Mesh(mergeParts(ppl), PART_MAT); S.detail.add(m); }
    tv(S.detail, 3.2, 1.8, 3.8, FLOOR + 2.3, -w / 2 + 0.46, 0); S.box(3.3, 1.9, 0.06, 0x111214, 3.8, FLOOR + 2.3, -w / 2 + 0.39);
    S.finish(); o.footprints.push([a, FRONT + d / 2, w / 2 + 0.5, d / 2 + 0.5]);
  }

  // ================================================================ the paddock fan zone: helmet wall, trophy photo, pit board
  {
    const a0 = -266, a1 = -218, nW = 186;
    // the helmet wall: every driver's helmet in two rows, lit, with the names under them
    P(B(0.5, 4.2, a1 - a0), 0x17181b, (a0 + a1) / 2, nW, 2.1); block((a0 + a1) / 2, nW, 0.3, (a1 - a0) / 2, 4.2);
    signAt('THE HELMET WALL · EVERY DRIVER ON THE GRID', '#17181b', '#f2c12e', 18, 0.7, (a0 + a1) / 2, nW - 0.27, 3.75, FACE_MN, { lit: true, px: 2048 });
    const helmets = [];
    TEAMS.forEach((t, ti) => t.drivers.forEach(([name, code, num], k) => {
      const i = ti * 2 + k, row = i < 11 ? 0 : 1, col = i % 11, a = a0 + 3 + col * ((a1 - a0 - 6) / 10), y = row ? 0.9 : 2.2;
      P(B(0.8, 0.06, 1.0), 0x2b2d31, a, nW - 0.65, y - 0.03);
      // the shared smooth helmet (gfx/helmet.js), the team's colour as a stripe over the top; facing out of the wall
      for (const p of helmetParts({ r: 0.34, color: k ? t.c[1] === 0xf4f4f4 ? t.c[0] : t.c[1] : t.helmet, stripes: [t.c[0]], stripeW: 0.22, brow: t.c[0], detail: 'lo' })) helmets.push({ geo: p.geo, color: p.color, a, y: y + 0.25 });
      signAt(`${code} ${num}`, '#17181b', '#ffffff', 1.1, 0.24, a, nW - 0.27, y - 0.25, FACE_MN, { lit: true, px: 256 });
    }));
    for (const h of helmets) P(h.geo, h.color, h.a, nW - 0.75 + (h.dn || 0), h.y, -Math.PI / 2, h.sz ? { sz: h.sz } : {});
    PL(B(0.1, 0.05, a1 - a0 - 2), 0xfff6e0, (a0 + a1) / 2, nW - 0.9, 3.3);
    // the trophy on a plinth: the photo spot
    { const a = -230, n = 160;
      P(CY(1.0, 1.1, 1.0, 32), 0x17181b, a, n, 0.5); P(CY(0.25, 0.4, 0.3, 24), 0xd9b13b, a, n, 1.15);
      const lathe = new THREE.LatheGeometry([[0.0, 0], [0.18, 0], [0.1, 0.15], [0.08, 0.5], [0.22, 0.8], [0.36, 1.25], [0.38, 1.4], [0.3, 1.42], [0.0, 1.42]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
      P(lathe, 0xd9b13b, a, n, 1.3); for (const s of [-1, 1]) P(new THREE.TorusGeometry(0.2, 0.03, 8, 20, Math.PI), 0xd9b13b, a, n + s * 0.38, 2.3, Math.PI / 2, { rz: s * Math.PI / 2 });
      block(a, n, 1.1, 1.1, 2.8); foot(a, n, 1.5, 1.5);
      P(B(0.08, 0.04, 1.4), 0xf2c12e, a, n - 2.6, 0.03); signAt('STAND HERE FOR YOUR TROPHY PHOTO', '#17181b', '#f2c12e', 2.4, 0.3, a, n - 1.12, 0.6, FACE_MN, { lit: true, px: 1024 });
      const [x, z] = W(a, n - 2.6);
      amen.push({ x, z, y: gyA(a), r: 1.6, kind: 'trophyphoto', label: '📸 Press E — take your photo with the trophy', use: (c) => {
        if (c.owns && c.owns(PRIZE.photo.id)) { c.toast('📸 Click! Another great photo. You have one in your backpack already.', 4000); return; }
        c.give(PRIZE.photo.id); c.toast('📸 Click! You and the COTA trophy. The photo is in your backpack.', 5500);
      } }); }
    // the pit board wall: E writes your name up
    { const a = -260, n = 165;
      P(B(0.2, 2.4, 6.0), 0x2b2d31, a, n, 1.2); block(a, n, 0.15, 3.0, 2.4);
      for (let k = 0; k < 3; k++) { P(B(0.05, 1.4, 1.1), 0x17181b, a, n - 0.13, 1.4, 0); signAt(['P1', 'BOX', '+0.0'][k], '#17181b', ['#f2c12e', '#ffffff', '#26d07c'][k], 1.0, 0.4, a - 2 + k * 2, n - 0.16, 1.4, FACE_MN, { lit: true, px: 256 }); }
      const [x, z] = W(a, n - 1.6);
      amen.push({ x, z, y: gyA(a), r: 1.8, kind: 'pitboard', label: '🪧 Press E — put your name on the pit board', use: (c) => c.toast('🪧 The pit board says: YOU · P1 · LAST LAP · PUSH! (The crew hold it over the pit wall so the driver sees it at 300 km/h.)', 6500) }); }
    // tyre stacks to sit on
    for (let k = 0; k < 8; k++) { const a = -270 + (k % 4) * 9, n = 140 + Math.floor(k / 4) * 8; for (let j = 0; j < 3; j++) P(CY(0.34, 0.34, 0.36, 22), j % 2 ? 0xe8322b : 0x17181b, a, n, 0.18 + j * 0.37); block(a, n, 0.35, 0.35, 1.1); }
  }

  // ================================================================ stained-glass American train mural (visible in paddock fan zone)
  {
    const a = -190, n = 186, w = 18, h = 6.5;
    P(B(0.4, h, w), 0x2b2d31, a, n, h / 2); block(a, n, 0.25, w / 2, h);
    const [x, z] = W(a, n - 0.22);
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, h - 0.4), new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.4, metalness: 0.05 }));
    mural.position.set(x, gyA(a) + h / 2, z); mural.rotation.y = FACE_MN;
    group.add(mural);
    signAt('AMERICAN TRAIN MURAL · STAINED GLASS STYLE', '#17181b', '#f2c12e', 12, 0.5, a, n - 0.3, h - 0.4, FACE_MN, { lit: true, px: 2048 });
  }

  // ================================================================ street life: planters with shrubs, benches, lamps along the paths
  {
    const bush = [], rb = mulberry32(404);
    const planter = (a, n) => {
      P(B(1.4, 0.6, 3.6), 0x5a5f66, a, n, 0.3); P(B(1.2, 0.05, 3.4), 0x4a3a2a, a, n, 0.58);
      for (let k = 0; k < 4; k++) { const [x, z] = W(a + (k - 1.5) * 0.85, n + (rb() - 0.5) * 0.3); bush.push({ geo: new THREE.IcosahedronGeometry(0.42 + rb() * 0.16, 1), color: [0x3f6b34, 0x4f7a3a, 0x355e2e][k % 3], x, y: gyA(a) + 0.9 + rb() * 0.1, z }); }
      block(a, n, 0.75, 1.85, 1.1);
    };
    const bench = (a, n, face) => { P(B(0.45, 0.06, 1.8), 0x8b6a45, a, n, 0.45, face); P(B(0.06, 0.4, 1.8), 0x8b6a45, a, n + (face ? -0.2 : 0.2), 0.7, face); for (const s of [-0.75, 0.75]) P(B(0.45, 0.45, 0.06), 0x2b2d31, a + s, n, 0.22, face); block(a, n, 0.3, 0.95, 0.9); };
    const lamp = (a, n) => { P(CY(0.07, 0.09, 5.0, 12), 0x2b2d31, a, n, 2.5); P(B(0.9, 0.12, 0.3), 0x2b2d31, a, n - 0.35, 5.0); PL(B(0.7, 0.04, 0.22), 0xfff6e0, a, n - 0.35, 4.93); block(a, n, 0.12, 0.12, 5.0); };
    // the avenue behind the motorhomes (n 116..124): planters and lamps between the motorhomes' backs and the demos
    for (let a = -470; a <= 70; a += 30) { if (Math.abs(a + 130) < 10) continue; planter(a, 121.5); if (a < 60) lamp(a + 15, 122.5); }
    // round the demos and the fan zone: benches facing the stages
    for (const a of [-394, -378, -362]) bench(a, 126.5, Math.PI);
    for (const a of [-250, -236, -222]) bench(a, 150, Math.PI);
    // the open lawn-coloured east end: a little park with lawn, planters, benches and lamps
    P(B(36, 0.04, 60), 0x5f8f48, 20, 150, 0.03);
    for (const [a, n] of [[-6, 134], [46, 134], [-6, 166], [46, 166]]) planter(a, n);
    for (const [a, n, f] of [[10, 140, Math.PI], [30, 140, Math.PI], [10, 160, 0], [30, 160, 0]]) bench(a, n, f);
    for (const [a, n] of [[-12, 150], [52, 150]]) lamp(a, n);
    const m = new THREE.Mesh(mergeParts(bush), PART_MAT); m.castShadow = true; group.add(m);
  }

  // ================================================================ the team trucks, at the back by the fence
  {
    const list = [];
    for (let k = 0; k < 8; k++) { const t = TEAMS[k], a = -180 + k * 22, n = 182; const [x, z] = W(a, n); list.push({ x, y: gyA(a), z, yaw: YAW, color: t.c[0] }); block(a, n, 1.25, 3.5, 3.4); foot(a, n, 3.6, 1.4); }
    group.add(roadCarFleet('truck', list));
  }

  // ---- finish: one mesh of everything static, one of glass, one of lights
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  if (glass.length) { const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.28, roughness: 0.06, side: THREE.DoubleSide, depthWrite: false })); gm.renderOrder = 2; group.add(gm); }
  if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ color: 0xd3d1ca })));   // (a ceiling in shade goes olive under the sky's light: evenly lit, as the shops' are)

  // ---- each frame
  let bcT = 0, stT = 0;
  const _c = A((PADDOCK.a0 + PADDOCK.a1) / 2, (PADDOCK.n0 + PADDOCK.n1) / 2);
  let lastToast = -1e9, inside = false;
  out.update = (dt, near, px, pz) => {
    out.gate.update(dt);
    const close = near && px != null && Math.hypot(px - _c[0], pz - _c[1]) < 420;
    out.garages.update(dt, close, px, pz);
    detail.visible = close;
    for (const mh of out.motorhomes) mh.detail.visible = close && Math.hypot(px - mh.x, pz - mh.z) < 70;
    if (!close) return;
    for (const f of out.fx) f(dt);
    bcT -= dt; if (bcT <= 0) { bcT = 1; drawBroadcast(BC, o.race, map); }
    stT -= dt; if (stT <= 0) { stT = 1; let best = null, bd = 60; for (const mh of out.motorhomes) { const d = Math.hypot(px - mh.x, pz - mh.z); if (d < bd) { bd = d; best = mh; } } if (best) drawStrategy(best.tex, o.race, TEAMS.find((t) => t.name === best.team)); }
  };
  // the soft side of security: anyone inside without a pass (a teleport, a glitch) is walked back out to the gate
  out.guard = (p, owns, api) => {
    const now = performance.now();
    inside = inPaddock(p.x, p.z) && Math.abs(p.y - gyA(toAN(p.x, p.z)[0])) < 14;
    if (!inside || hasPaddockPass(owns)) return false;
    const [x, z] = out.gate.outside; api.moveTo(x, out.gate.y + 0.1, z);
    if (now - lastToast > 4000) { lastToast = now; api.toast('🛂 Paddock security: ' + passRefusal(owns).replace(/^⛔ (Beep! )?/, ''), 7000); }
    return true;
  };
  return out;
}

// the TCNM RAILWAY demonstration train's paint (cota.js shows it; main.js's ROSTER builds the same for the railway)
export const PADDOCK_EXPRESS = { body: 0x1b1d22, stripe: 0xe10600, skirt: 0x0d0e10, roof: 0x2a2d33 };
