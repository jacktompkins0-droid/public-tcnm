// cotasupport.js — the support races at the TX Speedway race weekend: FIA Formula 3, FIA Formula 2, the GT3 Challenge and
// the Le Mans endurance race (Hypercars and LMP2s), with their own pit lane, garages and paddocks off the BACK STRAIGHT.
//
// What is where (s along the lap from the start line, lat across it: negative is outside the circuit; cotaseries.js
// SUPPORT_PIT_BASE / SUPPORT_BAYS, cotalayout.js SUPPORT is the level ground):
//   - the support pit lane: in just after the Turn 11 hairpin (s 4200), out halfway down the straight (s 5240), 27 m
//     out from the middle of the track, the pit wall at 19.4 m, the box line at 33 m;
//   - one long garage building, s 4392 to 5018, floors 44 to 64 m out: F3 (20 bays), F2 (20), GT3 (16) and Le Mans
//     (20), an 8 m bay each, the series' name over the front, the teams' names over their bays, glass at the back so
//     you can look in from the paddock;
//   - behind it (lat -66 to -80) the paddock road, then the F3 and F2 trucks, the GT3 PADDOCK (a hospitality tent for
//     each make, the transporters) and the LE MANS PADDOCK (a two-storey hospitality unit for each Hypercar team, the
//     LMP2 marquee, transporters, the big timing screen with the race clock), all open to everyone (no pass).
// The races themselves are cotarace.js races (one per series, entry lists in cotaseries.js) that cotaweekend.js runs
// on the game's clock between the F1 sessions and all night. This file draws the cars where the races say they are.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, heightAt } from './world.js';
import { createRace } from './cotarace.js';
import { SERIES, SERIES_ORDER, CLASS, SUPPORT_BAYS, SUPPORT_PIT_BASE as SP, supportPit, BAY } from './cotaseries.js';
import { sign } from './terminal.js';
import { buildF1Car } from './gfx/f1car.js';
import { extendShop } from './shop.js';
import { siteXY, shell, storeAtBack, person, SKIN, FLOOR, poleSign, tent, chair, tyres } from './cotafans.js';
import { pitStopSim } from './cotagames.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';

// register support merch so it can be bought anywhere the shop system is used
const SUPPORT_MERCH_DEF = {
  id: 'support-merch', name: 'SUPPORT PADDOCK STORE', col: 0x00305f, fg: '#ffffff', clerk: 0x1c3d82,
  blurb: 'Tees, caps and models for F3, F2, GT3 and Le Mans.',
  items: [
    { name: 'Le Mans Hypercar Tee', emoji: '👕', price: 35, look: 'tee', c: 0x00305f, a: 0xf2c300, sub: 'Rosso Racing 499P / Toyota / Porsche' },
    { name: 'GT3 Challenge Tee', emoji: '👕', price: 30, look: 'tee', c: 0xd4141e, a: 0xf2f2f2, sub: 'GT3 series' },
    { name: 'F2 / F3 Cap', emoji: '🧢', price: 25, look: 'cap', c: 0x0b2a6b, a: 0x1b9be0, sub: 'Formula 2 & 3' },
    { name: 'Rosso Racing 499P Poster', emoji: '🖼️', price: 40, look: 'poster', c: 0xd40000, a: 0xf2c300, sub: 'Le Mans Hypercar' },
    { name: 'Porsche 963 Poster', emoji: '🖼️', price: 40, look: 'poster', c: 0xf2f2f2, a: 0xd4141e, sub: 'Le Mans' },
    { name: 'GT3 Rosso Racing 296 Poster', emoji: '🖼️', price: 35, look: 'poster', c: 0xd40000, a: 0xf2f2f2, sub: 'GT3' },
    { name: 'Le Mans 1:18 Model', emoji: '🏎️', price: 55, look: 'roadmodel', c: 0xd40000, a: 0xf2c300, o: { type: 'hypercar', k: 1/18, number: 50 }, sub: 'Rosso Racing 499P' },
    { name: 'GT3 1:18 Model', emoji: '🏎️', price: 50, look: 'roadmodel', c: 0xd40000, a: 0xf2f2f2, o: { type: 'gt3', k: 1/18, number: 21 }, sub: 'Rosso Racing 296 GT3' },
  ],
};
import { buildRoadCar, roadCarFleet } from './gfx/roadcar.js';
// a 1:18 model of a road-car type (gfx/roadcar.js), for the shelf: o = { type, k (scale), number }
const roadModel = (c, a, o = {}) => () => { const g = new THREE.Group(), car = buildRoadCar({ type: o.type || 'hypercar', color: c, accent: a, static: true, number: o.number }); car.scale.setScalar(o.k || 1 / 18); g.add(car); return g; };
extendShop({ looks: { roadmodel: roadModel }, stores: [SUPPORT_MERCH_DEF] });

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
// the race options every support series uses (dev/test-cotasupport.mjs uses the same)
export const SUPPORT_RACE_OPTS = { laps: 99, scheduled: true, gridWait: 20, cooldown: 30, finishWait: 70, cruise: 0.9, spread: 0.02, garageGap: 10, gridGap: 3, inAtFinish: true };
export function makeSupportRaces(track, onEvent) {
  const out = {};
  SERIES_ORDER.forEach((id, k) => {
    const sr = SERIES[id];
    out[id] = createRace(track, { ...SUPPORT_RACE_OPTS, entry: sr.entry, pit: supportPit(), seed: 4100 + k * 97, stintLaps: sr.stintLaps, lapGuess: 170 / sr.entry[0].k,
      onEvent: onEvent ? (text, kind) => onEvent(sr.short + ': ' + text, kind, id) : null });
  });
  return out;
}

// o: { track (TrackTable), races (makeSupportRaces), footprints? }
export function buildCotaSupport(root, o) {
  const { track, races } = o, L = track.L;
  const group = new THREE.Group(); root.add(group);
  const detail = new THREE.Group(); group.add(detail);              // small things, hidden when the player is far away
  const _a = new THREE.Vector3(), _t = new THREE.Vector3();
  const fr = (s) => { s = ((s % L) + L) % L; track.posAt(s, _a); track.tanAt(s, _t); const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l; return { x: _a.x, y: _a.y, z: _a.z, tx, tz, nx: tz, nz: -tx, yaw: Math.atan2(tx, tz) }; };
  const P = (s, lat) => { const f = fr(s); return [f.x + f.nx * lat, f.z + f.nz * lat]; };
  const parts = [], glass = [], lights = [];
  // a box at (s, lat), its width across the track, its length along it, standing on y0 (or the track's height there)
  const put = (s, lat, w, h, d, color, y0 = null, list = parts) => { const f = fr(s), [x, z] = P(s, lat); list.push({ geo: B(w, h, d), color, x, y: (y0 ?? f.y) + h / 2, z, ry: f.yaw }); };
  const gy = (s) => fr(s).y + 0.15;                                   // the garage floor and pit lane: level with the asphalt
  const g0 = SP.g0, g1 = SUPPORT_BAYS.g1;

  // ---- the pit lane: asphalt from the track out to the garages ----
  const laneLat = (s) => {
    const sm = (t) => t * t * (3 - 2 * t);
    if (s < SP.in1) return SP.lane * sm(Math.max(0, (s - SP.in0) / (SP.in1 - SP.in0)));
    if (s > SP.out0) return SP.lane * (1 - sm(Math.min(1, (s - SP.out0) / (SP.out1 - SP.out0))));
    return SP.lane;
  };
  {
    const v = [], idx = []; let n = 0;
    for (let s = SP.in0; s <= SP.out1 + 0.01; s += 4) {
      const f = fr(s), e0 = -14, e1 = s > g0 - 2 && s < g1 + 2 ? SP.n0 - 0.2 : laneLat(s) - 4, yT = f.y + 0.14, yB = yT - 3;
      v.push(f.x + f.nx * e0, yT, f.z + f.nz * e0, f.x + f.nx * e1, yT, f.z + f.nz * e1, f.x + f.nx * e0, yB, f.z + f.nz * e0, f.x + f.nx * e1, yB, f.z + f.nz * e1);
      if (n) { const a = (n - 1) * 4, b = n * 4; idx.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3); }
      n++;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x34343b, side: THREE.DoubleSide })); m.receiveShadow = true; group.add(m);
    // the pit wall, its posts and the lane's white line, between the track and the pit lane.
    // knee-to-chest concrete, short posts on top: a standing person can see a stopped car over it
    for (let s = SP.in1 - 40; s < SP.out0; s += 10) { put(s + 5, -19.4, 0.55, 1.05, 10.05, 0xd9dadc, fr(s + 5).y); }
    for (let s = SP.in1 - 40; s <= SP.out0; s += 5) put(s, -19.4, 0.08, 0.5, 0.08, 0x777a80, fr(s).y + 1.05);
    for (let s = SP.in1; s < SP.out0; s += 6) put(s + 3, SP.lane - 3.6, 0.25, 0.03, 4, 0xffffff, fr(s).y + 0.15);
    // each car's box: three lines in the series' colour
    for (const id of SERIES_ORDER) {
      const col = new THREE.Color(SERIES[id].color).getHex();
      for (const c of SERIES[id].entry) for (const [dl, w, d] of [[-36.2, 0.3, 6], [-33, 6.4, 0.3]]) { if (d === 0.3) { put(c.boxS - 2.9, dl, w, 0.03, 0.3, col, gy(c.boxS) - 0.02); put(c.boxS + 2.9, dl, w, 0.03, 0.3, col, gy(c.boxS) - 0.02); } else put(c.boxS, dl, w, 0.03, d, col, gy(c.boxS) - 0.02); }
    }
    // the pit lane speed limit signs at both ends
    for (const s of [SP.lim0, SP.lim1]) { const f = fr(s), [x, z] = P(s, SP.lane - 5.5); sign(detail, '60', '#ffffff', '#c8102e', 1.2, 1.2, x, f.y + 2.6, z, f.yaw + (s === SP.lim0 ? Math.PI : 0)); put(s, SP.lane - 5.5, 0.1, 2.0, 0.1, 0x777a80, f.y); }
  }

  // ---- the garage building ----
  const GN0 = SP.n0, GN1 = SP.n1, GH = 9;              // floors 44 to 64 m out, 9 m tall
  const sections = SERIES_ORDER.map((id) => ({ id, ...SUPPORT_BAYS[id] }));
  {
    const mid = (GN0 + GN1) / 2, depth = GN0 - GN1;     // (lat is negative: GN1 is the far side)
    // floor, roof and the solid band above the openings, piece by piece along the gentle bend of the straight
    for (let s = g0; s < g1; s += BAY) {
      const sc = s + BAY / 2, y = gy(sc);
      put(sc, mid, depth, 0.3, BAY + 0.05, 0x8a8d93, y - 0.3);                            // floor
      put(sc, mid - 1, depth + 3, 0.5, BAY + 0.05, 0x2b2d31, y + GH);                     // roof
      put(sc, GN0 + 0.3, 0.5, GH - 5.2, BAY + 0.05, 0xe4e6e8, y + 5.2);                   // over the front opening
      put(sc, GN1 - 0.2, 0.4, 1.0, BAY + 0.05, 0xd5d8dc, y);                              // back wall: low solid band
      put(sc, GN1 - 0.2, 0.4, GH - 4.6, BAY + 0.05, 0xd5d8dc, y + 4.6);                   // …and above the glass
      put(sc, GN1 - 0.2, 0.06, 3.6, BAY - 0.2, 0xbcd8e6, y + 1.0, glass);                 // the window
      put(sc, mid + 2, depth - 6, 0.08, BAY - 1.2, 0xfff4dc, y + 5.0, lights);            // ceiling lights
    }
    // walls between pairs of bays (a team's garage) and between series, the two ends
    const walls = new Set([g0, g1]);
    for (const sec of sections) { walls.add(sec.s0); walls.add(sec.s1); for (let s = sec.s0; s < sec.s1; s += BAY * 2) walls.add(s); }
    for (const s of walls) {
      const y = gy(s), w = s === g0 || s === g1 ? 0.5 : 0.25;
      put(s, mid, depth, GH, w, 0xd5d8dc, y);
      const [x, z] = P(s, mid), f = fr(s); addBlocker(x, z, f.yaw, depth / 2, w / 2 + 0.05, y + GH);
    }
    // the back wall is solid to walk into; the paddock side of the two end walls closes the fence (cotacircuit.js stops it here)
    for (let s = g0; s < g1; s += 40) { const s1 = Math.min(g1, s + 40), sc = (s + s1) / 2, [x, z] = P(sc, GN1 - 0.2), f = fr(sc); addBlocker(x, z, f.yaw, 0.3, (s1 - s) / 2, gy(sc) + GH); }
    // the series' names over the front, the teams' over their bays, and the names on the back for the paddock
    for (const sec of sections) {
      const sr = SERIES[sec.id], sc = (sec.s0 + sec.s1) / 2, f = fr(sc), len = sec.s1 - sec.s0;
      { const [x, z] = P(sc, GN0 + 0.05); sign(group, sr.name.toUpperCase(), sr.color, '#ffffff', Math.min(len - 6, 60), 2.4, x, gy(sc) + 7.4, z, f.yaw - Math.PI / 2, { lit: true }); }
      { const [x, z] = P(sc, GN1 - 0.45); sign(group, sr.name.toUpperCase() + '  ·  GARAGES', sr.color, '#ffffff', Math.min(len - 6, 60), 2.0, x, gy(sc) + 6.9, z, f.yaw + Math.PI / 2, { lit: true }); }
      const teams = [];
      sr.entry.forEach((c) => { const t = teams.find((q) => q.team === c.team); if (t) t.s1 = c.boxS + BAY / 2; else teams.push({ team: c.team, s0: c.boxS - BAY / 2, s1: c.boxS + BAY / 2, col: c.colors[0] === 0x15171a || c.colors[0] === 0x16181b || c.colors[0] === 0x101418 ? c.colors[1] : c.colors[0] }); });
      for (const t of teams) { const s = (t.s0 + t.s1) / 2, ft = fr(s), [x, z] = P(s, GN0 + 0.08); sign(detail, t.team.toUpperCase(), '#15171a', hex(t.col), Math.min(14, t.s1 - t.s0 - 1), 0.8, x, gy(s) + 5.7, z, ft.yaw - Math.PI / 2, { lit: true }); }
    }
    o.footprints && o.footprints.push({ s0: g0, s1: g1, lat0: GN1, lat1: GN0, what: 'support garages' });
  }

  // ---- the paddock behind the garages ----
  const rng = mulberry32(5150);
  const ground = (s, lat) => { const [x, z] = P(s, lat); return heightAt(x, z); };
  const PR0 = -66, PR1 = -80;                                          // the paddock road
  {
    for (let s = g0 - 30; s < g1 + 160; s += 6) { const sc = s + 3; put(sc, (PR0 + PR1) / 2, PR0 - PR1, 0.06, 6.05, 0x3a3b40, ground(sc, (PR0 + PR1) / 2) + 0.01); }
    for (let s = g0 - 30; s < g1 + 160; s += 6) put(s + 3, (PR0 + PR1) / 2, 0.15, 0.02, 3, 0xe8e8e0, ground(s + 3, (PR0 + PR1) / 2) + 0.07);
    // lamps along the road (lit at night: the light mesh is always bright)
    for (let s = g0 - 20; s < g1 + 150; s += 32) { const y = ground(s, PR1 - 1.5); put(s, PR1 - 1.5, 0.16, 7, 0.16, 0x5a5f66, y); put(s, PR1 + 0.2, 0.5, 0.15, 0.9, 0x5a5f66, y + 7); put(s, PR1 + 0.2, 0.4, 0.06, 0.8, 0xfff1c8, y + 6.92, lights); }
  }
  // the transporters: a truck in its team's colour behind each team's garage, nose to the road
  {
    const list = [];
    for (const id of SERIES_ORDER) {
      const seen = new Set();
      for (const c of SERIES[id].entry) {
        if (seen.has(c.team)) continue; seen.add(c.team);
        const s = c.boxS + (id === 'lemans' || id === 'gt3' ? 0 : 4), lat = -96, f = fr(s), [x, z] = P(s, lat);
        list.push({ x, y: ground(s, lat), z, yaw: Math.atan2(f.nx, f.nz), color: c.colors[0] });
        addBlocker(x, z, Math.atan2(f.nx, f.nz), 1.25, 3.5, ground(s, lat) + 3.4);
      }
    }
    group.add(roadCarFleet('truck', list));
  }
  // the GT3 PADDOCK: a gable tent for each make between the road and the trucks, and an arch over the way in
  {
    const sec = SUPPORT_BAYS.gt3, makes = [];
    for (const c of SERIES.gt3.entry) if (!makes.find((m) => m.team === c.team)) makes.push({ team: c.team, car: c.car, col: c.colors[0], acc: c.colors[1], s: c.boxS + BAY / 2 });
    for (const m of makes) {
      const s = m.s, lat = -118, y = ground(s, lat), f = fr(s);
      put(s, lat, 12, 0.12, 14, 0xd8d8d2, y);                                           // floor
      for (const [dl, ds] of [[-5.8, -6.8], [-5.8, 6.8], [5.8, -6.8], [5.8, 6.8]]) put(s + ds, lat + dl, 0.14, 3.2, 0.14, 0xe8e8e8, y);   // poles
      for (const k of [-1, 1]) { const [x, z] = P(s, lat + k * 3.1); parts.push({ geo: B(6.6, 0.08, 14.4), color: m.col, x, y: y + 4.0, z, ry: f.yaw, rz: -k * 0.42 }); }   // the roof, two slopes
      put(s, lat - 5.9, 0.06, 1.0, 14, m.acc, y + 2.4);                                 // valance in the second colour
      const [x, z] = P(s, lat + 6.05); sign(detail, m.car.toUpperCase(), hex(m.col), m.col === 0xf2e600 || m.col === 0xf2c300 || m.col === 0xc8ccd0 || m.col === 0x6fbf2c ? '#111111' : '#ffffff', 11, 0.9, x, y + 2.9, z, f.yaw + Math.PI / 2, { lit: true });
      for (let k = 0; k < 3; k++) { put(s - 4 + k * 4, lat + 1.5, 1.6, 0.05, 1.6, 0xf2f2f2, y + 0.75); put(s - 4 + k * 4, lat + 1.5, 0.08, 0.75, 0.08, 0x777a80, y); }   // tables
      const [bx, bz] = P(s, lat); addBlocker(bx, bz, f.yaw, 0.3, 0.3, y + 4);
    }
    const s = sec.s0 - 3, f = fr(s), y = ground(s, -73);
    for (const lat of [PR0 + 0.8, PR1 - 0.8]) put(s, lat, 0.6, 6.4, 0.6, 0xd4141e, y);
    put(s, (PR0 + PR1) / 2, PR0 - PR1 + 2, 1.4, 0.6, 0xd4141e, y + 6.4);
    const [x, z] = P(s - 0.32, (PR0 + PR1) / 2); sign(group, 'GT3 PADDOCK', '#d4141e', '#ffffff', 14, 1.2, x, y + 7.1, z, f.yaw + Math.PI, { lit: true });
    const [x2, z2] = P(s + 0.32, (PR0 + PR1) / 2); sign(group, 'GT3 PADDOCK', '#d4141e', '#ffffff', 14, 1.2, x2, y + 7.1, z2, f.yaw, { lit: true });
  }
  // the LE MANS PADDOCK: a two-storey glass hospitality unit for each Hypercar team, the LMP2 marquee, the big screen
  let screen = null;
  {
    const teams = [];
    for (const c of SERIES.lemans.entry) if (c.cls === 'hyper' && !teams.find((t) => t.team === c.team)) teams.push({ team: c.team, col: c.colors[0], acc: c.colors[1] });
    const S0 = SUPPORT_BAYS.lemans.s0 - 10, step = 24;
    teams.forEach((t, k) => {
      const s = S0 + k * step + 12, lat = -122, y = ground(s, lat), f = fr(s), w = 14, d = 18;
      put(s, lat, w, 0.4, d, 0x9ea3a9, y);                                                 // base
      put(s, lat, w, 3.4, d, 0x2a2d33, y + 0.4);                                           // ground floor (dark glass behind)
      put(s, lat + w / 2 + 0.02, 0.06, 3.0, d - 1, 0xbcd8e6, y + 0.6, glass);              // its glass front
      put(s, lat, w + 1, 0.4, d + 1, t.col, y + 3.8);                                       // the band between the floors, in team colours
      put(s, lat, w, 3.2, d, 0x1f2126, y + 4.2);
      put(s, lat + w / 2 + 0.02, 0.06, 2.8, d - 1, 0xbcd8e6, y + 4.4, glass);
      put(s, lat, w + 2, 0.35, d + 2, 0xeef0f2, y + 7.4);                                  // roof
      put(s, lat + w / 2 + 0.05, 0.04, 0.12, d - 1, 0xfff4dc, y + 3.7, lights);            // a light strip under the band
      const [x, z] = P(s, lat + w / 2 + 0.5); sign(group, t.team.toUpperCase(), hex(t.col === 0xf2f2f2 ? 0x15171a : t.col), hex(t.acc === t.col ? 0xffffff : t.acc), 12, 1.0, x, y + 6.3, z, f.yaw + Math.PI / 2, { lit: true });
      const [bx, bz] = P(s, lat); addBlocker(bx, bz, f.yaw, w / 2 + 0.3, d / 2 + 0.3, y + 7.6);
    });
    // the LMP2 marquee: one long white tent for the six LMP2 teams
    {
      const s = S0 + teams.length * step + 24, lat = -122, y = ground(s, lat), f = fr(s);
      put(s, lat, 16, 0.12, 36, 0xd8d8d2, y);
      for (let k = -3; k <= 3; k++) for (const dl of [-7.8, 7.8]) put(s + k * 6, lat + dl, 0.16, 3.4, 0.16, 0xe8e8e8, y);
      for (const k of [-1, 1]) { const [x, z] = P(s, lat + k * 4.2); parts.push({ geo: B(8.8, 0.1, 37), color: 0xf6f6f2, x, y: y + 4.4, z, ry: f.yaw, rz: -k * 0.4 }); }
      const [x, z] = P(s, lat + 8.1); sign(detail, 'LMP2  ·  HOSPITALITY', '#00305f', '#ffffff', 14, 1.0, x, y + 3.0, z, f.yaw + Math.PI / 2, { lit: true });
      const [bx, bz] = P(s, lat); addBlocker(bx, bz, f.yaw, 0.3, 0.3, y + 4);
    }

    // the arch over the paddock road at the Le Mans end, and the big screen facing the paddock
    {
      const s = SUPPORT_BAYS.lemans.s0 - 3, f = fr(s), y = ground(s, -73);
      for (const lat of [PR0 + 0.8, PR1 - 0.8]) put(s, lat, 0.6, 6.4, 0.6, 0x00305f, y);
      put(s, (PR0 + PR1) / 2, PR0 - PR1 + 2, 1.4, 0.6, 0x00305f, y + 6.4);
      const [x, z] = P(s - 0.32, (PR0 + PR1) / 2); sign(group, 'LE MANS PADDOCK', '#00305f', '#ffffff', 14, 1.2, x, y + 7.1, z, f.yaw + Math.PI, { lit: true });
      const [x2, z2] = P(s + 0.32, (PR0 + PR1) / 2); sign(group, 'LE MANS PADDOCK', '#00305f', '#ffffff', 14, 1.2, x2, y + 7.1, z2, f.yaw, { lit: true });
    }
    {
      const s = g1 + 70, lat = -110, y = ground(s, lat), f = fr(s);
      const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      const [x, z] = P(s, lat); m.position.set(x, y + 9, z); m.rotation.y = f.yaw + Math.PI / 2; group.add(m);
      put(s, lat - 0.4, 0.6, 13.6, 17, 0x1b1d22, y);                                       // the screen's frame and legs
      const [bx, bz] = P(s, lat - 0.4); addBlocker(bx, bz, f.yaw, 0.4, 8.5, y + 13.6);
      screen = { c, tex, x, z };
    }
  }
  const village = buildFanVillage();                                // (its paving goes into parts: before they are merged)
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  { const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.06, side: THREE.DoubleSide, depthWrite: false })); gm.renderOrder = 2; group.add(gm); }
  group.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));


  // ---- the LE MANS FAN VILLAGE (rebuilt 9 Dec 2026 from Grok's 6 Dec activities, which stood among the transporters,
  // with signs floating on nothing and a merch tent that was never drawn). Past the big screen, on the far side of
  // the paddock road from nothing at all: s 5078..5176, fronts at lat -86 facing the road, all open to everyone.
  //   lounge (s 5088, in front of the big screen) · store (5108) · autographs (5128) · pit stop practice (5149) ·
  //   tech inspection (5167). Each is cotafans.js's building frame (x in from the open front, z across it).
  function buildFanVillage() {
    const amen = [], ctx = { amenities: amen, labels: o.labels || { item: null, till: null } };
    const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
    const at = (s, lat) => { const f = fr(s), [x, z] = P(s, lat); return siteXY(group, x, ground(s, lat) - 0.06, z, Math.atan2(f.nz, -f.nx)); };
    const OUT = -Math.PI / 2, IN = Math.PI / 2;                       // a person facing the road / facing into the building
    const LM_BLUE = 0x00305f, LM_GOLD = 0xf2c300;
    // paving under the whole village and a kerb along the road, so nothing stands in the grass
    {
      const s0 = 5076, s1 = 5178;
      for (let s = s0; s < s1; s += 6) { const sc = s + 3; put(sc, -94, 27.8, 0.1, 6.05, 0xb9b6ae, ground(sc, -94)); }
      for (let s = s0; s < s1; s += 6) put(s + 3, -80.25, 0.25, 0.16, 6.05, 0xd8d6d0, ground(s + 3, -80.25));
    }
    const showCar = (S, type, color, accent, number, x, z, ry, y = 0.12) => {
      const car = buildRoadCar({ type, color, accent, static: true, number });
      const [wx, wz] = S.W(x, z); car.position.set(wx, S.gy + y, wz); car.rotation.y = S.ry + ry; group.add(car);
      S.block(x, z, 1.0, 2.4, 1.3);
      return car;
    };
    const sites = [];
    // LOUNGE: a deck in front of the big screen, parasols, tables, planters
    {
      const S = at(5088, -86); sites.push(S);
      const w = 16, d = 16;
      S.floor.push({ geo: B(d, 0.2, w), color: 0x8a6a4a, x: d / 2, y: 0.1, z: 0 });
      for (let x = 0.6; x < d; x += 0.6) S.box(0.03, 0.01, w - 0.2, 0x6f553b, x, 0.205, 0);   // the deck boards' joints
      for (const sd of [-1, 1]) for (let x = 1; x < d; x += 2.5) { S.box(0.9, 0.55, 0.9, 0x4a4d52, x, 0.47, sd * (w / 2 - 0.5)); S.parts.push({ geo: new THREE.SphereGeometry(0.5, 14, 10), color: 0x3f7a3a, x, y: 0.95, z: sd * (w / 2 - 0.5) }); }
      [[3.5, -4], [3.5, 3], [9, -4.5], [9, 2.5], [13.5, -1]].forEach(([x, z], k) => {
        S.parts.push({ geo: CY(0.04, 0.04, 2.5, 10), color: 0xd8d8d8, x, y: 1.35, z });
        S.parts.push({ geo: CY(0.06, 1.5, 0.5, 20), color: k % 2 ? LM_BLUE : 0xf4f4f0, x, y: 2.7, z });
        S.parts.push({ geo: CY(0.45, 0.45, 0.04, 20), color: 0xf4f4f0, x, y: 0.94, z }); S.parts.push({ geo: CY(0.05, 0.12, 0.72, 10), color: 0x5a5f66, x, y: 0.56, z });
        for (let c = 0; c < 4; c++) { const a = c * Math.PI / 2 + 0.4; chair(S, x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85, a + Math.PI); }
        S.block(x, z, 0.5, 0.5, 1.0);
      });
      poleSign(S, 'HOSPITALITY LOUNGE  ·  WATCH LIVE', '#00305f', '#f2c300', 6.5, 0.6, -0.6, -4.5, 2.6);
      person(S, { shirt: 0xf4f4f0, pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 4.4, -3.2, IN, 0.64);
      person(S, { shirt: LM_BLUE, pants: 0x35415c, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x2b2b30 }, 9.8, 3.3, IN, 0.62);
      person(S, { shirt: 0xd40000, pants: 0x2b2f38, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 12.6, -0.2, IN, 0.52);
      S.walk(d / 2, 0, d / 2, w / 2, 0.2);
    }
    // STORE: a walk-in shop (the same shell, shelf, till and clerk as the fan-zone stores), a Le Mans car in the window
    {
      const S = at(5108, -86); sites.push(S);
      shell(S, { w: 16, d: 12, h: 4.2, wall: 0xe9ebee, trim: LM_BLUE, name: 'SUPPORT PADDOCK STORE', bg: '#00305f', fg: '#ffffff', door: 6 });
      storeAtBack(S, SUPPORT_MERCH_DEF, 15.5, 12, ctx);
      showCar(S, 'hypercar', 0xd40000, 0xf2c300, 50, 2.6, 4.6, Math.PI, FLOOR);
      showCar(S, 'gt3', 0x0b2a6b, 0x1b9be0, 21, 2.6, -4.6, 0, FLOOR);
    }
    // AUTOGRAPHS: a tent, a long signing table, three drivers in race suits behind it and a roped queue in front
    {
      const S = at(5128, -86); sites.push(S);
      const w = 12, d = 8;
      tent(S, w, d, 0xf4f4f0, LM_BLUE);
      sign(S.group, 'DRIVER AUTOGRAPHS', '#00305f', '#ffffff', 7, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
      S.box(1.0, 0.06, 7.2, 0xf4f4f0, 4.6, 0.78, 0); S.box(0.04, 0.7, 7.2, LM_BLUE, 4.1, 0.4, 0);
      for (const z of [-3.2, 3.2]) S.box(0.9, 0.74, 0.06, 0x8a8f96, 4.6, 0.38, z);
      S.block(4.6, 0, 0.55, 3.7, 0.9);
      for (let k = 0; k < 9; k++) S.box(0.2, 0.012, 0.28, 0xffffff, 4.4, 0.82, -3 + k * 0.75);   // driver cards on the table
      const suits = [[0xd40000, 0xf2c300], [0xeb0a1e, 0xffffff], [0xf2f2f2, 0xd4141e]];
      suits.forEach(([c, a], k) => { const z = -2.4 + k * 2.4; chair(S, 5.6, z, -Math.PI / 2); person(S, { shirt: c, pants: c, skin: SKIN[k], hair: [0x3a2a1c, 0x1a1a1e, 0x6b3a1e][k], shoes: a }, 5.4, z, OUT, 0.64); });
      S.box(1.2, 1.8, 6, LM_BLUE, 7.6, 1.2, 0);                                                    // a backdrop with the series' name
      sign(S.group, '24 HOURS  ·  LE MANS  ·  AT TX Speedway', '#00305f', '#f2c300', 5.6, 0.7, 6.98, 1.6, 0, -Math.PI / 2, { lit: true });
      for (let k = 0; k < 5; k++) { S.parts.push({ geo: CY(0.05, 0.05, 1.0, 10), color: 0xc9a227, x: 1.2 + k * 0.6, y: 0.5, z: -3.2 }); S.parts.push({ geo: CY(0.14, 0.16, 0.04, 14), color: 0x3a3d42, x: 1.2 + k * 0.6, y: 0.02, z: -3.2 }); }
      S.box(2.4, 0.05, 0.05, 0xb01e2a, 2.4, 0.92, -3.2);
      [[2.2, -2.4, 0], [1.4, -2.3, 1], [0.6, -2.5, 2]].forEach(([x, z, k]) => person(S, { shirt: [0x1b9be0, 0xf2c300, 0x2e7d46][k], pants: 0x35415c, skin: SKIN[(k + 1) % 4], hair: 0x3a2a1c, shoes: 0x2b2b30 }, x, z, IN, [0.6, 0.52, 0.48][k]));
    }
    // PIT STOP PRACTICE: a garage bay with a Hypercar on its marks, the crew at the wheels, tyres stacked by the wall
    {
      const S = at(5149, -86); sites.push(S);
      const w = 14, d = 12;
      shell(S, { w, d, h: 4.6, wall: 0x22252b, trim: 0xd4141e, name: 'PIT STOP PRACTICE', bg: '#d4141e', fg: '#ffffff', door: 11, floor: 0x3a3d42 });
      for (const sd of [-1, 1]) S.box(5.6, 0.012, 0.12, LM_GOLD, 6, FLOOR + 0.01, sd * 1.15);
      for (const x of [3.2, 8.8]) S.box(0.12, 0.012, 2.4, LM_GOLD, x, FLOOR + 0.01, 0);
      S.box(0.3, 2.4, w - 1.2, LM_BLUE, d - 0.3, FLOOR + 1.6, 0);                                  // the back wall in Le Mans blue
      sign(S.group, 'BEAT 6 SECONDS  ·  PRESS E', '#00305f', '#ffffff', 6, 0.55, d - 0.47, FLOOR + 2.4, 0, -Math.PI / 2, { lit: true });
      showCar(S, 'hypercar', 0xeb0a1e, 0xffffff, 7, 6, 0, Math.PI / 2, FLOOR);
      for (const [x, z] of [[4.4, -1.3], [7.6, -1.3], [4.4, 1.3], [7.6, 1.3]]) {
        const face = z < 0 ? 0 : Math.PI;
        person(S, { shirt: 0xeb0a1e, pants: 0xeb0a1e, skin: SKIN[(x + z > 6) ? 1 : 2], hair: 0x17181b, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0x17181b }, x, z + (z < 0 ? -0.75 : 0.75), face, 0.64);
        S.box(0.08, 0.08, 0.38, 0x8a8f96, x, FLOOR + 0.62, z + (z < 0 ? -0.35 : 0.35));            // the wheel gun
      }
      for (const z of [-5.8, -5, 5, 5.8]) tyres(S, d - 1.2, z, 4, 0x17181b);
      const [ex, ez] = S.W(2.4, 0);
      amen.push({ x: ex, z: ez, r: 3.2, kind: 'pitstop', label: '🔧 Press E — practise a Le Mans pit stop', use: (c) => pitStopSim(c) });
    }
    // TECH INSPECTION: a canopy over the scales, a GT3 car on the plates, the measuring gantry and the scrutineer's desk
    {
      const S = at(5167, -86); sites.push(S);
      const w = 12, d = 10;
      S.floor.push({ geo: B(d, 0.12, w), color: 0xc8ccd0, x: d / 2, y: 0.06, z: 0 });
      for (const [x, z] of [[1.4, -1.1], [1.4, 1.1], [6.6, -1.1], [6.6, 1.1]]) S.box(0.9, 0.06, 0.6, 0x5a5f66, x + 1, 0.15, z);   // the four scale plates
      for (const sd of [-1, 1]) S.box(8, 0.012, 0.1, LM_GOLD, 5, 0.125, sd * 2.6);
      for (const x of [0, d]) for (const sd of [-1, 1]) S.box(0.2, 3.6, 0.2, 0x8a8f96, x + (x ? -0.1 : 0.1), 1.8, sd * (w / 2 - 0.1));
      S.box(d + 1.4, 0.35, w + 0.6, 0x2b2d31, d / 2 - 0.5, 3.75, 0);
      S.box(0.4, 1.0, w + 0.6, LM_BLUE, -0.2, 3.5, 0);
      sign(S.group, 'TECH INSPECTION  ·  SCRUTINEERING', '#00305f', '#ffffff', 9, 0.6, -0.42, 3.5, 0, -Math.PI / 2, { lit: true });
      for (const sd of [-1, 1]) S.box(0.16, 2.4, 0.16, 0xf2c300, 5, 1.2, sd * 2.9);                  // the gantry the car rolls under
      S.box(0.2, 0.16, 6, 0xf2c300, 5, 2.4, 0);
      S.lights.push({ geo: B(0.04, 0.03, 5.6), color: 0xff3030, x: 5, y: 2.29, z: 0 });
      showCar(S, 'gt3', 0xf2f2f2, 0xd4141e, 92, 5, 0, Math.PI / 2, 0.21);
      S.box(1.6, 0.06, 0.8, 0xf4f4f0, 8.6, 0.8, -4.8); S.box(1.5, 0.76, 0.7, 0x5a5f66, 8.6, 0.38, -4.8);   // the desk
      S.parts.push({ geo: B(0.4, 0.02, 0.3), color: 0x17181b, x: 8.5, y: 0.84, z: -4.8 }); S.parts.push({ geo: B(0.02, 0.28, 0.4), color: 0x17181b, x: 8.68, y: 0.97, z: -4.8 });
      S.block(8.6, -4.8, 0.85, 0.45, 0.9);
      person(S, { shirt: 0xf2c300, pants: 0x232a3a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 9.4, -4.8, OUT, 0.64);
      person(S, { shirt: 0xf4f4f0, pants: 0x232a3a, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 3.2, 3.3, -Math.PI * 0.75, 0.64);
    }
    for (const S of sites) S.finish();
    const c = (() => { const [x, z] = P(5127, -95); return { x, z }; })();
    const spot = (() => { const [x, z] = P(5118, -83); return { x, z }; })();
    return { amenities: amen, center: c, spot, near: (px, pz) => (Math.hypot(px - c.x, pz - c.z) < 120 ? amen : []) };
  }
  // ---- the cars: a full model near, a light one further off (and none in a garage when nobody is near) ----
  const cars = [];
  for (const id of SERIES_ORDER) {
    races[id].cars.forEach((c) => {
      const cls = CLASS[c.cls], [base, accent] = c.colors;
      let full, lod;
      if (cls.model === 'f2' || cls.model === 'f3') {
        full = buildF1Car({ era: cls.model, base, accent, style: c.style ?? 0, number: c.num, code: c.code, helmet: accent, wheels: true });
        lod = buildF1Car({ era: cls.model, base, accent, style: c.style ?? 0, number: c.num, code: c.code, helmet: accent, wheels: 'fixed', lod: true });
      } else {
        full = buildRoadCar({ type: cls.model, color: base, accent, number: c.num, cabin: false });
        lod = buildRoadCar({ type: cls.model, color: base, accent, number: c.num, lod: true, static: true });
      }
      for (const g of [full, lod]) { g.matrixAutoUpdate = false; g.visible = false; g.frustumCulled = false; g.traverse((m) => { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; }); group.add(g); }
      cars.push({ c, id, full, lod, wheels: full.userData.wheels || [] });
    });
  }

  // pit crew for a support stop: four people run out of the garage (further outside) to the wheels, then back
  const CREW_N = 16, CREW_SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
  const crew = [];
  for (let i = 0; i < CREW_N; i++) {
    const rig = makeRig();
    const g = new THREE.Group(); g.add(rig.root); rig.root.scale.setScalar(0.64);
    g.visible = false; g.frustumCulled = false;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.noCull = true; o.__noCull = true; } });
    group.add(g);
    crew.push({ rig, g, job: null, slot: 0, x: 0, z: 0, yaw: 0, team: -1, phase: 'idle', hx: 0, hz: 0, yy: 0 });
  }
  const allCars = () => SERIES_ORDER.flatMap((id) => races[id].cars);
  const supportStopping = (c) => {
    if (c.gone || c.gar || c.toGarage || !c.inPit || c.boxS == null) return false;
    if (c.boxT > 0) return true;
    if (c.boxT !== 0 || c.v > 24) return false;
    const f = fr(c.boxS), bx = f.x + f.nx * -33, bz = f.z + f.nz * -33;
    return Math.hypot(c.x - bx, c.z - bz) < 70;
  };
  const wheelAt = (x, z, yaw, slot) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const front = slot < 2, left = slot % 2 === 0;
    return [x + fx * (front ? 1.45 : -1.55) + rx * (left ? 0.95 : -0.95), z + fz * (front ? 1.45 : -1.55) + rz * (left ? 0.95 : -0.95)];
  };
  function updateCrew(dt) {
    const jobs = [];
    allCars().forEach((c, i) => { if (supportStopping(c)) jobs.push(c); });
    const want = new Set(jobs.slice(0, 4));
    for (const p of crew) if (p.job && p.phase !== 'back' && !want.has(p.job)) p.phase = 'back';
    for (const c of want) {
      const have = crew.filter((p) => p.job === c && p.phase !== 'back');
      for (const p of crew) {
        if (have.length >= 4) break;
        if (p.job) continue;
        p.job = c; p.phase = 'out'; p.slot = have.length; have.push(p);
        const key = (c.team || '') + (c.colors ? c.colors[0] : '');
        if (p.team !== key) {
          const shirt = !c.colors || c.colors[0] === 0xf2f2f2 || c.colors[0] === 0xffffff ? 0x1b1d22 : c.colors[0];
          const cap = c.colors && c.colors[1] !== 0xf2f2f2 && c.colors[1] !== 0xffffff ? c.colors[1] : shirt;
          dressRig(p.rig, { shirt, pants: 0x1a1c20, skin: CREW_SKIN[p.slot % 4], hatStyle: 'cap', hatColor: cap, hair: 0x2a1a10, shoes: 0x111111, shortSleeve: true });
          p.team = key;
        }
        const f = fr(c.boxS), along = (p.slot - 1.5) * 1.1;
        p.hx = f.x + f.nx * -45.2 + f.tx * along; p.hz = f.z + f.nz * -45.2 + f.tz * along; p.yy = f.y;
        if (!p.g.visible) { p.x = p.hx; p.z = p.hz; }
        p.g.visible = true;
      }
    }
    for (const p of crew) {
      if (!p.job) { p.g.visible = false; continue; }
      const c = p.job, back = p.phase === 'back';
      let tx, tz;
      if (back) { tx = p.hx; tz = p.hz; }
      else {
        const f = fr(c.boxS), bx = f.x + f.nx * -33, bz = f.z + f.nz * -33, useCar = Math.hypot(c.x - bx, c.z - bz) < 12;
        [tx, tz] = wheelAt(useCar ? c.x : bx, useCar ? c.z : bz, useCar ? c.yaw : f.yaw, p.slot);
      }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      let speed = 0;
      if (d > 0.4) {
        speed = back ? 4.2 : 6.0;
        const step = Math.min(d, speed * dt);
        p.x += (dx / d) * step; p.z += (dz / d) * step;
        p.yaw = Math.atan2(dx, dz);
      } else if (back) { p.job = null; p.phase = 'idle'; p.g.visible = false; continue; }
      else p.yaw = Math.atan2(c.x - p.x, c.z - p.z);
      let y = heightAt(p.x, p.z);
      if (y < c.y - 0.15) y = c.y;
      p.g.position.set(p.x, y, p.z); p.g.rotation.y = p.yaw;
      if (speed > 0.4) animateHuman(p.rig, { speed }, dt); else settleHuman(p.rig, dt);
    }
  }

  // ---- the big screen: whichever support session is on (or what is next) ----
  function drawScreen(W) {
    const g = screen.c.getContext('2d'), Wd = 1024, H = 576;
    const sup = W && W.support, r = sup ? sup.race : null, sr = sup ? SERIES[sup.series] : null;
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, Wd, H);
    g.fillStyle = sr ? sr.color : '#00305f'; g.fillRect(0, 0, Wd, 64);
    g.fillStyle = '#fff'; g.font = 'bold 32px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    if (!r) {
      const nx = W && W.nextSupport;
      g.fillText('TX Speedway SUPPORT PADDOCK', 24, 33);
      g.font = 'bold 30px "Segoe UI", Verdana, sans-serif';
      g.fillText(nx ? `NEXT: ${nx.name.toUpperCase()}` : 'NO SESSION', 40, 200);
      if (nx) g.fillText(`${nx.inDays ? ['FRIDAY', 'SATURDAY', 'SUNDAY'][nx.day - 1] + ' ' : ''}${W.fmtHour(nx.from % 24 + (nx.from >= 24 ? 0 : 0))}`, 40, 260);
      g.fillStyle = '#9fb0cc'; g.font = '24px "Segoe UI", Verdana, sans-serif';
      g.fillText('F3 · F2 · GT3 · LE MANS: the support races run between the F1 sessions and all night long.', 40, 360);
      screen.tex.needsUpdate = true; return;
    }
    const e = sup.e, st = r.state;
    let status = st === 'togrid' ? 'CARS TO THE GRID' : st === 'grid' ? 'ON THE GRID' : st === 'lights' ? 'LIGHTS…' : st === 'finish' ? 'CHEQUERED FLAG' : st === 'done' ? 'RACE OVER' : st === 'practice' || st === 'quali' ? 'SESSION' : r.flag === 'vsc' ? 'SAFETY CAR' : 'LAP ' + Math.max(1, r.lap);
    if (st === 'race' && r.until != null) { const left = Math.max(0, r.until - (r.clock - r.clock0)) / (7680 / 24) ; status = `${Math.floor(left)}H ${String(Math.floor((left % 1) * 60)).padStart(2, '0')}M TO GO · LAP ${Math.max(1, r.lap)}`; }
    g.fillText(e.name.toUpperCase(), 24, 33); g.textAlign = 'right'; g.fillText(status, Wd - 24, 33); g.textAlign = 'left';
    g.font = 'bold 21px "Segoe UI", Verdana, sans-serif';
    const timed = r.isTimed() || st === 'togrid';
    r.order().slice(0, 20).forEach((c, k) => {
      const x = 24 + (k < 10 ? 0 : 500), y = 96 + (k % 10) * 40;
      g.fillStyle = k % 2 ? '#141a26' : '#101520'; g.fillRect(x - 8, y - 18, 486, 36);
      g.fillStyle = '#fff'; g.fillText(String(k + 1), x, y);
      g.fillStyle = hex(c.colors[0] === 0x15171a || c.colors[0] === 0x16181b ? c.colors[1] : c.colors[0]); g.fillRect(x + 36, y - 13, 6, 26);
      g.fillStyle = '#fff'; g.fillText(c.code, x + 50, y);
      g.fillStyle = '#9fb0cc'; g.fillText((c.car || c.name).slice(0, 22), x + 120, y);
      if (c.cls === 'lmp2') { g.fillStyle = '#1f6fd6'; g.fillRect(x + 360, y - 11, 46, 22); g.fillStyle = '#fff'; g.font = 'bold 14px "Segoe UI", Verdana, sans-serif'; g.fillText('LMP2', x + 365, y + 1); g.font = 'bold 21px "Segoe UI", Verdana, sans-serif'; }
      g.textAlign = 'right';
      const s2 = timed ? (c.qbest != null ? (k === 0 || c.gap == null ? r.fmt(c.qbest) : '+' + c.gap.toFixed(3)) : c.gar ? 'GARAGE' : '') : c.out ? 'OUT' : c.inPit ? 'PIT' : c.finished ? 'FINISHED' : k === 0 ? 'LEADER' : c.gap != null ? '+' + c.gap.toFixed(1) : '';
      g.fillStyle = c.out ? '#ff6b5e' : c.inPit ? '#f2c12e' : '#fff'; g.fillText(s2, x + 470, y); g.textAlign = 'left';
    });
    g.fillStyle = '#1b2a6b'; g.fillRect(0, H - 82, Wd, 82); g.fillStyle = '#fff'; g.font = 'bold 22px "Segoe UI", Verdana, sans-serif';
    r.events.slice(-2).forEach((ev, k) => g.fillText(ev.text, 24, H - 58 + k * 34));
    screen.tex.needsUpdate = true;
  }

  const center = (() => { const [x, z] = P((g0 + g1) / 2, -90); return { x, z }; })();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
  let screenT = 0;
  return {
    races, center, detail, cars, village,
    // the paddock's own measure, for things placed along it (cota-paddocklife.js)
    frame: { fr, P, ground, closestS: (x, z) => track.closestS(x, z), g0, g1 },
    near: (px, pz) => village.near(px, pz),                         // the fan village's E prompts (the store, the pit stop game)
    // where to stand to look at it (the teleport menu): the paddock road at the Le Mans end
    spot: (() => { const s = SUPPORT_BAYS.lemans.s0 + 20, [x, z] = P(s, -73); return { x, z }; })(),
    update(dt, cam, W) {
      const px = cam.x, pz = cam.z, dPad = Math.hypot(px - center.x, pz - center.z);
      detail.visible = dPad < 700;
      for (const k of cars) {
        const c = k.c, parked = c.gar && c.gar.mode === 'parked';
        const d = Math.hypot(px - c.x, pz - c.z);
        const show = !c.gone && (parked ? d < 260 : d < 3000);
        if (!show) { k.full.visible = k.lod.visible = false; continue; }
        const near = d < ((c.inPit || (c.gar && c.gar.mode !== 'parked')) ? 450 : 75), g = near ? k.full : k.lod, other = near ? k.lod : k.full;
        other.visible = false; g.visible = true;
        const lift = c.inPit || c.gar ? 0.28 : 0.15;
        _e.set(0, c.yaw, c.out ? 0.06 : 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(c.x, c.y + lift, c.z), _q, _one); g.matrix.copy(_m); g.matrixWorldNeedsUpdate = true;
        if (near) for (const w of k.wheels) w.rotation.x = c.wheel;
      }
      if (dPad < 800) updateCrew(dt); else { for (const p of crew) { p.g.visible = false; p.job = null; p.phase = 'idle'; } }
      if (dPad < 500) { screenT -= dt; if (screenT <= 0) { screenT = 1; drawScreen(W); } }
    },
  };
}
