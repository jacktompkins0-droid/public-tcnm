// wayfinding.js — finding your way round a big terminal, and the things in it worth stopping for (terminal.js calls it).
//
//   AIRPORT MAPS   free-standing directory boards (3.4 m x 1.9 m, both sides lit), one inside the front doors and one
//                  just past security, drawn from the terminal's own layout: every gate, the food court, the shops, the
//                  lounges upstairs, the playground, check-in, security, baggage claim, taxis and (where there is one)
//                  the Lower Level shops downstairs. Big plain labels and a red YOU ARE HERE. Each side is drawn
//                  the way you face it: the top of the map is straight ahead of you, left is left.
//   SIGNS          yellow-and-white direction signs hung from the roof over the walkways. What is written on each face
//                  is worked out from where the sign hangs: ↑ for what lies ahead of you, ← → for what is beside you.
//   ADVERTS        lit double-sided panels on slim stands, for the game's own places (the Durango & Silverton, TX Speedway,
//                  the airline, the driverless taxis...). Each picture is the game's own model, drawn with the game's
//                  renderer (storeplay.js snapshot) a moment after you arrive; until then a painted placeholder.
//   PEOPLE         travellers and staff you can talk to (E): the full human rig (gfx/human.js), breathing and turning to
//                  look at you when you come close. Hidden when you are more than 70 m away.
//   DISPLAYS       a red biplane hung over the landside hall, a supersonic delta over the airside concourse, and a grand
//                  prix car on a plinth inside the front doors, with E to read about each.
//
// Everything is placed in the terminal's own frame (metres; +x toward the landside, z along the building, floor at
// FLOOR). Every floor spot is checked against the terminal's blockers and the crowd's keep-out list before it is used,
// and moved along the hall (never dropped silently) until it is clear; things hung from the roof are checked against
// the tall things (roof columns, the lounge deck, the gate numbers, the departures board). What is placed goes into
// blockers (so you cannot walk through it) and into the crowd's keep-out list (so the travellers walk round it).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildLightPlane } from './gfx/lightplane.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildK28, buildK28Tender } from './steamer.js';
import { snapshot, pictureSlot } from './storeplay.js';
import { TEAMS, T_RACING } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const STEEL = 0x4a4f57, ALU = 0xb9bec5, DARK = 0x1d2738, CHROME = 0xc9ced4, BLACK = 0x17181b;
const FONT = '"Segoe UI", Verdana, Arial, sans-serif';
const LIT = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xe6e6e6 });
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// which airports have the Lower Level under the landside hall (lowerlevel.js, main.js), and what is down there.
// Its stairs and lift go down through the terminal floor at o.floorHole [x0, x1, z0, z1] (lowerLevelHole, via terminal.js).
const LOWER = { hub_houston: 'Red Store', hub_austin: 'Big Mart' };
// the grand prix car on the plinth inside the front doors: not the team of the airport's own show car (airside)
const DISPLAY_CAR = { hub_austin: ['T Racing', 16], hub_houston: ['Rosso Racing', 16], hub_sa: ['Blue Bull Racing', 3], hub_telluride: ['Papaya Racing', 81], hub_aspen: ['Silver Arrow', 63] };
const teamNamed = (n) => (n === T_RACING.name ? T_RACING : TEAMS.find((t) => t.name === n)) || T_RACING;

// ---------------------------------------------------------------- where you are facing: a frame for words like "left"
// A face looking along (dx, dz) (the way the reader looks), in the terminal frame. right = d x up = (-dz, 0, dx)
const sideOf = (dx, dz, vx, vz) => {
  const ahead = vx * dx + vz * dz, right = vx * -dz + vz * dx;
  return { ahead, right };
};

// ================================================================ the builder
// o = { group, detail, AX, SX, BX, ZL, FLOOR, gatesZ, GL (gate label), city, airportName, hubId, team, satellite,
//       blockers, avoid, spots, claims, lounges (buildLounges' result), stores (count),
//       landBays (landside stores' bays: [{ x0, x1, z0, z1, name }], shown on the maps and signs) }
export function buildWayfinding(o) {
  const { detail, AX, SX, BX, ZL, FLOOR, gatesZ, GL, blockers, avoid, spots } = o;
  const hubId = o.hubId || '', city = o.city || 'AIRPORT', airport = o.airportName || (city + ' AIRPORT');
  const parts = [], lights = [], placed = [], newAvoid = [], log = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const RX0 = AX - 7, RX1 = BX + 12, RH = (x) => 12.5 + 4.2 * Math.sin(Math.PI * (x - RX0) / (RX1 - RX0));   // the roof (terminal.js)
  const deck = o.lounges && o.lounges.deck, play = o.lounges && o.lounges.playground;
  const claims = o.claims || [];
  const lower = (o.floorHole && LOWER[hubId]) || null;
  const LH = o.floorHole || [BX - 16, BX - 12, -112, -100], LHX = (LH[0] + LH[1]) / 2, LHZ = (LH[2] + LH[3]) / 2;   // the stair well down

  // ---------------------------------------------------------------- is a floor rectangle free?
  const hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
  const floorFree = (r) => {
    for (const b of blockers) {
      if (b.top <= FLOOR + 0.12) continue;                                        // a mat on the floor
      if (b.bot != null && b.bot > FLOOR + 2.4) continue;                         // something overhead (the lounge deck's rails)
      if (hit(r, [b.x - b.hw, b.x + b.hw, b.z - b.hl, b.z + b.hl])) return false;
    }
    for (const a of avoid) if (hit(r, a)) return false;
    for (const a of newAvoid) if (hit(r, a)) return false;
    return r[0] > AX + 0.8 && r[1] < BX - 0.8 && r[2] > -ZL + 0.8 && r[3] < ZL - 0.8;
  };
  // the tall things a hung sign or plane must keep clear of (terminal-frame rects, with the lowest height they reach)
  const tall = [];
  for (const b of blockers) if (b.top > FLOOR + 5) tall.push({ r: [b.x - b.hw, b.x + b.hw, b.z - b.hl, b.z + b.hl], y: b.bot != null ? b.bot : FLOOR });
  for (let z = -ZL + 30; z < ZL; z += 36) { if (Math.abs(z) < 26) continue; for (const x of [AX + 20, BX - 4.5]) tall.push({ r: [x - 5.5, x + 5.5, z - 6.5, z + 6.5], y: FLOOR + 6.4 }); }   // the tree columns' struts
  for (const gz of gatesZ) tall.push({ r: [AX + 14.6, AX + 17.4, gz - 1.4, gz + 1.4], y: FLOOR + 6.5 });                                  // the gate numbers
  tall.push({ r: [AX + 14.6, AX + 17.4, -3.6, 3.6], y: FLOOR + 5.9 });                                                                  // the show car's sign
  tall.push({ r: [SX - 1.2, SX + 1.2, -7.4, 7.4], y: FLOOR + 4.2 });                                                                    // departures board, security sign
  for (const c of claims) tall.push({ r: [c.x - 3, c.x + 3, c.z - 4, c.z + 4], y: FLOOR + 4.2 });                                       // the claim signs
  tall.push({ r: [AX + 33.5, AX + 66.5, 28.5, 51.5], y: FLOOR });                                                                       // the model railroad shop's shell
  if (deck) tall.push({ r: [deck.X0 - 1.2, SX, deck.ZS - 6, deck.ZN + 14], y: FLOOR + 4.6 });                                             // the lounge level and its stair
  if (play) tall.push({ r: [play.PX0 - 1, play.PX1 + 1, play.PZ0 - 1, play.PZ1 + 1], y: FLOOR });                                         // the playground and its slide
  if (o.satellite) tall.push({ r: [AX - 1, AX + 6, -4, 4], y: FLOOR });                                                                  // the Skyway link door
  const airFree = (r, yLow) => {
    if (r[0] < AX + 1 || r[1] > BX - 1 || r[2] < -ZL + 2 || r[3] > ZL - 2) return false;
    for (const t of tall) if (t.y < yLow + 0.3 && hit(r, t.r)) return false;
    return true;
  };
  // try a spot, then move it along the hall (z) in growing steps until it is clear; null if nowhere within reach
  const findSpot = (x, z, hx, hz, test, { step = 2, reach = 40, xs = [0] } = {}) => {
    for (let k = 0; k <= reach / step; k++) for (const s of k ? [1, -1] : [1]) for (const dx of xs) {
      const zz = z + s * k * step, xx = x + dx;
      const r = [xx - hx, xx + hx, zz - hz, zz + hz];
      if (test(r)) return { x: xx, z: zz, moved: Math.hypot(xx - x, zz - z) };
    }
    return null;
  };
  // claim a floor rect: solid (a blocker, top height) and kept clear by the crowd
  const claim = (x, z, hx, hz, top, solid = true) => {
    const r = [x - hx, x + hx, z - hz, z + hz];
    newAvoid.push([r[0] - 0.4, r[1] + 0.4, r[2] - 0.4, r[3] + 0.4]);
    if (solid) blockers.push({ x, z, hw: hx, hl: hz, top: FLOOR + top });
  };
  const place = (what, x, z, hx, hz, opts = {}) => {
    const at = findSpot(x, z, hx + 0.3, hz + 0.3, floorFree, opts);
    if (!at) { log.push(`${what}: no clear spot near ${x.toFixed(0)}, ${z.toFixed(0)} (left out)`); return null; }
    if (at.moved > 0.01) log.push(`${what}: moved ${at.moved.toFixed(1)} m to stay clear`);
    placed.push({ what, x: at.x, z: at.z });
    return at;
  };

  // ================================================================ destinations (for the signs and the map)
  const gates = gatesZ.map((gz, k) => ({ label: GL(k), x: AX + 1.6, z: gz - 8 }));
  const air = [];
  const land = [];
  air.push({ key: 'food', name: 'Food court', icon: '🍔', x: SX - 4, z: -42 });
  air.push({ key: 'shops', name: 'Shops', icon: '🛍', x: SX - 4.5, z: 72 });
  if (deck) air.push({ key: 'lounge', name: 'Lounges ⬆', icon: '⭐', x: deck.X0 - 1, z: deck.ZN + 6 });
  if (play) air.push({ key: 'play', name: 'Playground', icon: '🛝', x: (play.PX0 + play.PX1) / 2, z: play.PZ1 });
  air.push({ key: 'exit', name: 'Exit · Baggage claim', icon: '🚪', x: SX - 1, z: -80 });
  if (o.satellite) air.push({ key: 'sky', name: 'Skyway to Concourse B', icon: '🚝', x: AX + 1, z: 0 });
  land.push({ key: 'checkin', name: 'Check-in · Bag drop', icon: '🧳', x: SX + 20, z: 107 });
  land.push({ key: 'security', name: 'Security · All gates', icon: '🛂', x: SX + 14, z: 0 });
  if (claims.length) land.push({ key: 'claim', name: 'Baggage claim', icon: '🧳', x: claims[0].x, z: claims.reduce((s, c) => s + c.z, 0) / claims.length });
  land.push({ key: 'taxi', name: 'Taxis · Rental cars', icon: '🚕', x: BX - 3.5, z: -172 });
  land.push({ key: 'info', name: 'Information', icon: 'ℹ', x: BX - 9, z: 24 });
  for (const b of o.landBays || []) land.push({ key: 'lemans', name: 'Le Mans car store', icon: '🏁', x: b.x0 - 1, z: (b.z0 + b.z1) / 2 });
  if (lower) land.push({ key: 'lower', name: `Lower Level shops ⬇ (${lower})`, icon: '🛒', x: LHX, z: LHZ });

  // the words for a sign face at (x, z) read by someone looking along (dx, dz)
  const faceWords = (x, z, dx, dz, list, withGates) => {
    const ahead = [], left = [], right = [], aheadGates = [];
    const near = 16;
    if (withGates) for (const g of gates) { const s = sideOf(dx, dz, g.x - x, g.z - z); if (s.ahead > near) aheadGates.push(g.label); else if (s.ahead > -near && Math.abs(s.right) > 3) (s.right > 0 ? right : left).push('Gate ' + g.label); }
    for (const d of list) {
      const s = sideOf(dx, dz, d.x - x, d.z - z);
      if (s.ahead > near && Math.abs(s.right) < s.ahead * 1.5) ahead.push(d.name);
      else if (s.ahead > -near && s.ahead <= near) (s.right > 0 ? right : left).push(d.name);
    }
    const gatesText = aheadGates.length ? (aheadGates.length === 1 ? 'Gate ' + aheadGates[0] : `Gates ${aheadGates[0]}–${aheadGates[aheadGates.length - 1]}`) : null;
    return { ahead: [gatesText, ...ahead].filter(Boolean), left, right };
  };

  // ================================================================ HANGING DIRECTION SIGNS (one atlas, one material)
  const SW = 6.4, SH = 1.15, SY = FLOOR + 6.25, CW = 1024, CH = 184;
  const signDefs = [];
  const signAt = (x, z, along, side) => {   // along: the face normal runs along z (true) or x (false)
    const at = findSpot(x, z, along ? SW / 2 + 0.3 : 0.4, along ? 0.4 : SW / 2 + 0.3, (r) => airFree(r, SY - SH / 2), { step: 3, reach: 30, xs: along ? [0, -9, -12, 4] : [0] });
    if (!at) { log.push(`sign near ${x.toFixed(0)}, ${z.toFixed(0)}: no clear air (left out)`); return; }
    const list = side === 'air' ? air : land;
    const faces = along ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];             // the reader's look direction for each face
    for (const s of signDefs) if (Math.hypot(s.x - at.x, s.z - at.z) < 14) return;   // (two moved onto each other)
    signDefs.push({ x: at.x, z: at.z, along, faces: faces.map(([dx, dz]) => ({ dx, dz, words: faceWords(at.x, at.z, dx, dz, list, side === 'air') })) });
  };
  // airside: down the middle of the concourse, and one facing you as you come out of the security lanes
  for (const z of [-205, -150, -100, -45, 35, 95, 150, 205]) signAt(AX + 25, z, true, 'air');
  signAt(SX - 9, 0, false, 'air');
  // landside: down the hall
  for (const z of [-150, -100, -40, 30, 75, 135]) signAt(SX + 24, z, true, 'land');
  const drawSign = (g, ox, oy, w) => {
    g.fillStyle = '#1d2738'; g.fillRect(ox, oy, CW, CH);
    g.fillStyle = '#f2c12e'; g.fillRect(ox, oy + CH - 10, CW, 10);
    const rows = [];
    if (w.ahead.length) rows.push(['↑', w.ahead.slice(0, 3).join('  ·  ')]);
    const side = [];
    if (w.left.length) side.push('← ' + w.left.slice(0, 2).join(' · '));
    if (w.right.length) side.push(w.right.slice(0, 2).join(' · ') + ' →');
    if (side.length) rows.push([null, side.join('     ')]);
    if (!rows.length) rows.push([null, city + ' · Welcome']);
    const rh = (CH - 14) / rows.length;
    rows.forEach(([arrow, text], i) => {
      const cy = oy + rh * (i + 0.5);
      let x0 = ox + 26;
      if (arrow) { g.fillStyle = '#f2c12e'; g.font = `900 ${Math.round(rh * 0.78)}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(arrow, x0, cy + 2); x0 += rh * 0.75; }
      let fs = Math.round(rh * 0.62); g.font = `700 ${fs}px ${FONT}`;
      while (g.measureText(text).width > CW - (x0 - ox) - 24 && fs > 18) { fs -= 2; g.font = `700 ${fs}px ${FONT}`; }
      g.fillStyle = '#ffffff'; g.textAlign = arrow ? 'left' : 'center'; g.textBaseline = 'middle';
      g.fillText(text, arrow ? x0 : ox + CW / 2, cy + 2);
    });
  };
  if (signDefs.length) {
    const n = signDefs.length * 2, cols = 2, rows = Math.ceil(n / cols);
    const cv = canvas(CW * cols, CH * rows), g = cv.getContext('2d');
    const pos = [], uv = [], idx = [];
    let k = 0;
    for (const s of signDefs) {
      box(s.along ? SW + 0.16 : 0.26, SH + 0.16, s.along ? 0.26 : SW + 0.16, DARK, s.x, SY, s.z);                 // the housing
      for (const t of [-1, 1]) {                                                                                  // two rods up to the roof
        const rx = s.x + (s.along ? t * SW * 0.36 : 0), rz = s.z + (s.along ? 0 : t * SW * 0.36), top = RH(rx) - 0.05;
        P(CYL(0.022, 0.022, top - SY - SH / 2, 6), STEEL, rx, (top + SY + SH / 2) / 2, rz);
      }
      for (const f of s.faces) {
        const col = k % cols, row = (k / cols) | 0; k++;
        drawSign(g, col * CW, row * CH, f.words);
        // a quad facing the reader (normal = -look), just proud of the housing
        // a quad facing the reader (normal = -look); its +u runs along the reader's right, (-dz, dx)
        const cx = s.x - f.dx * 0.135, cz = s.z - f.dz * 0.135, hw = SW / 2, hh = SH / 2;
        const ux = -f.dz, uz = f.dx;
        const base = pos.length / 3;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          pos.push(cx + ux * a * hw, SY + b * hh, cz + uz * a * hw);
          uv.push((col + (a + 1) / 2) / cols, 1 - (row + (1 - b) / 2) / rows);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(cv), toneMapped: false, side: THREE.FrontSide }));
    detail.add(m);
    // which way round the quads face: (computed winding) — make both sides safe in case a reader stands behind a housing gap
    m.material.side = THREE.DoubleSide;
  }

  // ================================================================ AIRPORT MAPS (directory boards)
  const MW = 3.4, MH = 1.9, MY = FLOOR + 1.85, MAPW = 1280, MAPH = 720;
  const mapRanges = { x0: AX - 30, x1: BX + 26, z0: -ZL - 4, z1: ZL + 4 };
  const drawMap = (g, you, dx) => {
    // dx = +1: the reader looks toward +x (stands on the airside of the board), -1 toward -x
    const W = MAPW, H = MAPH, top = 92, bot = 70, mx = 20, mw = W - 40, mh = H - top - bot;
    const { x0, x1, z0, z1 } = mapRanges;
    // ahead = +x*dx is up the map; the reader's right = (-dz, dx) with look (dx, 0) -> right = (0, dx) -> +z*dx to the right
    const U = (z) => mx + (dx > 0 ? (z - z0) / (z1 - z0) : (z1 - z) / (z1 - z0)) * mw;
    const V = (x) => top + (dx > 0 ? (x1 - x) / (x1 - x0) : (x - x0) / (x1 - x0)) * mh;
    const rect = (xa, xb, za, zb) => { const u0 = U(za), u1 = U(zb), v0 = V(xa), v1 = V(xb); return [Math.min(u0, u1), Math.min(v0, v1), Math.abs(u1 - u0), Math.abs(v1 - v0)]; };
    const fillR = (xa, xb, za, zb, col, stroke) => { const [u, v, w, h] = rect(xa, xb, za, zb); g.fillStyle = col; g.fillRect(u, v, w, h); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.strokeRect(u, v, w, h); } return [u, v, w, h]; };
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, W, H);
    // title
    g.fillStyle = '#1d2738'; g.fillRect(0, 0, W, 78);
    g.fillStyle = '#f2c12e'; g.fillRect(0, 74, W, 6);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `800 40px ${FONT}`; g.fillText('AIRPORT MAP', 28, 40);
    g.font = `600 26px ${FONT}`; g.fillStyle = '#c9d6e6'; g.textAlign = 'right'; g.fillText(airport.toUpperCase(), W - 28, 40);
    // the ground: apron, airside, landside, the curb and road, the plaza
    fillR(x0, AX, z0, z1, '#9aa1aa');
    fillR(AX, SX, -ZL, ZL, '#cfe3f5', '#5b7da6');
    fillR(SX, BX, -ZL, ZL, '#f3e6c8', '#a88a4f');
    fillR(BX, BX + 8.5, -ZL - 4, ZL + 4, '#d6d2c8');
    fillR(BX + 8.5, BX + 24, z0, z1, '#5d6068');
    // the security wall, its four lanes, the exit
    { const [u, v, w, h] = rect(SX - 0.6, SX + 0.6, -ZL, ZL); g.fillStyle = '#41556e'; g.fillRect(u, v, w, h); }
    const labels = [];
    const label = (text, x, z, { size = 30, col = '#1d2738', bg = 'rgba(255,255,255,.88)', icon = '' } = {}) => labels.push({ text: (icon ? icon + ' ' : '') + text, u: U(z), v: V(x), size, col, bg });
    const zone = (xa, xb, za, zb, col, text, icon, size = 30) => { fillR(xa, xb, za, zb, col, 'rgba(0,0,0,.35)'); label(text, (xa + xb) / 2, (za + zb) / 2, { size, icon }); };
    // gates: a yellow disc with the number for each, a line for its jet bridge
    for (const gt of gates) {
      const u = U(gt.z), v = V(AX - 17);
      g.strokeStyle = '#4a4f57'; g.lineWidth = 6; g.beginPath(); g.moveTo(U(gt.z), V(AX)); g.lineTo(U(gt.z), V(AX - 10)); g.stroke();
      g.fillStyle = '#f2c12e'; g.beginPath(); g.arc(u, v, 24, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1d2738'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#1d2738'; g.textAlign = 'center'; g.font = `800 ${gt.label.length > 2 ? 19 : 26}px ${FONT}`; g.fillText(gt.label, u, v + 1);
    }
    label('GATES · AEROPLANES', AX - 27, dx > 0 ? z1 - 70 : z0 + 70, { size: 25, bg: 'rgba(29,39,56,.75)', col: '#ffffff' });
    // airside
    zone(SX, SX + 18, -12.7, 12.7, '#9ec1e8', 'Security', '🛂');
    zone(SX - 9, SX, -54, -27, '#f2a65a', 'Food court', '🍔');
    zone(SX - 9, SX, 50, 88 + 17 * (o.stores || 0), '#c39bd3', 'Shops', '🛍');
    fillR(SX - 9, SX, -24, -14, '#c39bd3', 'rgba(0,0,0,.35)');
    if (deck) zone(deck.X0, deck.X1, deck.ZS, deck.ZN, '#f2d27a', 'Lounges (upstairs)', '⭐');
    if (play) zone(play.PX0, play.PX1, play.PZ0, play.PZ1, '#8fd18a', 'Playground', '🛝');
    zone(AX + 34, Math.min(SX - 0.5, AX + 66), 29, 51, '#d7b48c', 'Model trains', '🚂', 24);
    fillR(AX + 14, AX + 30, 49, 61, '#bcc6d3', 'rgba(0,0,0,.35)');
    fillR(AX + 8.5, AX + 15.5, 66.5, 73.5, '#ffb3d1', 'rgba(0,0,0,.35)');
    { const u = U(0), v = V(AX + 16); g.fillStyle = '#d4141e'; g.beginPath(); g.arc(u, v, 13, 0, Math.PI * 2); g.fill(); label('Show car', AX + 16, 0, { size: 24, icon: '🏎' }); }
    if (o.satellite) label('Skyway to Concourse B', AX - 10, 0, { size: 25, icon: '🚝', bg: 'rgba(255,255,255,.92)' });
    // landside
    zone(SX + 8, BX - 7, 58, 156, '#a8dcd1', 'Check-in · Bag drop', '✈');
    zone(SX, SX + 9, 14, 48, '#f19a9a', 'Team store · Souvenirs', '👕', 24);
    claims.forEach((c, i) => zone(c.x - 3.2, c.x + 3.2, c.z - (c.S || 6.5) - 2.6, c.z + (c.S || 6.5) + 2.6, '#ffd59a', claims.length > 1 ? `Bags ${i + 1}` : 'Baggage claim', '🧳', 24));
    zone(BX - 11, BX - 7, 21, 27, '#7fb2e6', 'Info', 'ℹ', 23);
    zone(BX - 5, BX - 2, -179, -165, '#f7e17a', 'Taxis', '🚕', 23);
    for (const b of o.landBays || []) zone(b.x0, b.x1, b.z0, b.z1, '#9db8f0', 'Le Mans car store', '🏁', 23);
    // exit (one way) and the doors
    { const u = U(-80), v = V(SX); g.fillStyle = '#e8432f'; g.beginPath(); g.arc(u, v, 9, 0, Math.PI * 2); g.fill(); label('Exit (one way)', SX - 6, -80, { size: 22 }); }
    for (const z of [-150, -96, 44, 100, 156]) { const u = U(z), v = V(BX); g.fillStyle = '#2e7d46'; g.fillRect(u - 12, v - 5, 24, 10); }
    label('Doors · Curb · Taxis', BX + 15, dx > 0 ? z0 + 80 : z1 - 80, { size: 23, bg: 'rgba(29,39,56,.75)', col: '#ffffff' });
    if (lower) zone(LH[0] - 1, LH[1] + 4, LH[2] - 1, LH[3] + 1, '#f7b6c2', `Lower Level ⬇ ${lower} · F1 Sim`, '🛒', 23);
    label('AIRSIDE (after security)', (AX + SX) / 2, dx > 0 ? -ZL + 60 : ZL - 60, { size: 23, col: '#24466e', bg: 'rgba(207,227,245,.9)' });
    label('LANDSIDE', (SX + BX) / 2, dx > 0 ? -ZL + 40 : ZL - 40, { size: 23, col: '#6b5220', bg: 'rgba(243,230,200,.9)' });
    // labels, nudged so none sits on another, nor on the YOU ARE HERE tag (drawn last, but its place kept first)
    const boxes = [];
    const youU = U(you.z), youV = V(you.x), youTV = youV < top + 60 ? youV + 44 : youV - 42;
    boxes.push([youU - 120, youTV - 19, 240, 38], [youU - 28, youV - 28, 56, 56]);
    for (const L of labels) {
      g.font = `700 ${L.size}px ${FONT}`;
      const w = g.measureText(L.text).width + 14, h = L.size + 10;
      let best = null;
      for (const [ou, ov] of [[0, 0], [0, -h - 4], [0, h + 4], [w * 0.6, 0], [-w * 0.6, 0], [0, -2 * h - 8], [0, 2 * h + 8]]) {
        const r = [L.u + ou - w / 2, L.v + ov - h / 2, w, h];
        r[0] = Math.max(6, Math.min(W - 6 - w, r[0])); r[1] = Math.max(top + 2, Math.min(H - bot - h - 2, r[1]));
        if (!boxes.some((q) => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1])) { best = r; break; }
      }
      if (!best) { best = [L.u - w / 2, L.v - h / 2, w, h]; }
      boxes.push(best);
      g.fillStyle = L.bg; g.fillRect(best[0], best[1], best[2], best[3]);
      g.fillStyle = L.col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.text, best[0] + best[2] / 2, best[1] + best[3] / 2 + 1);
    }
    // YOU ARE HERE
    { const u = U(you.z), v = V(you.x);
      g.fillStyle = 'rgba(212,20,30,.25)'; g.beginPath(); g.arc(u, v, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d4141e'; g.beginPath(); g.arc(u, v, 13, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
      const tv = v < top + 60 ? v + 44 : v - 42;
      g.font = `900 24px ${FONT}`; const w = g.measureText('YOU ARE HERE').width + 20;
      const tu = Math.max(8 + w / 2, Math.min(W - 8 - w / 2, u));
      g.fillStyle = '#d4141e'; g.fillRect(tu - w / 2, tv - 17, w, 34); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText('YOU ARE HERE', tu, tv + 1); }
    // footer
    g.fillStyle = '#1d2738'; g.fillRect(0, H - bot + 8, W, bot - 8);
    g.fillStyle = '#ffffff'; g.font = `700 24px ${FONT}`; g.textAlign = 'left';
    g.fillText('↑  The top of the map is straight ahead of you', 26, H - bot / 2 + 4);
    g.textAlign = 'right'; g.fillStyle = '#f2c12e'; g.fillText('Blue = airside (after security)   ·   Sand = landside', W - 26, H - bot / 2 + 4);
  };
  const maps = [];
  const mapBoard = (what, x, z) => {
    const at = place(what, x, z, 0.5, MW / 2 + 0.2, { step: 2, reach: 40 });
    if (!at) return;
    const { x: bx, z: bz } = at;
    // two square steel legs, a dark frame, a lit header strip, a little roof
    for (const s of [-1, 1]) { box(0.12, MY + MH / 2 + 0.35 - FLOOR, 0.12, STEEL, bx, (MY + MH / 2 + 0.35 + FLOOR) / 2, bz + s * (MW / 2 + 0.05)); box(0.5, 0.06, 0.3, STEEL, bx, FLOOR + 0.03, bz + s * (MW / 2 + 0.05)); }
    box(0.1, MH + 0.12, MW + 0.12, DARK, bx, MY, bz);
    box(0.16, 0.34, MW + 0.24, DARK, bx, MY + MH / 2 + 0.24, bz);
    lights.push({ geo: B(0.17, 0.08, MW + 0.1), color: 0xf2c12e, x: bx, y: MY + MH / 2 + 0.1, z: bz });
    box(0.5, 0.05, MW + 0.4, STEEL, bx, MY + MH / 2 + 0.44, bz);
    claim(bx, bz, 0.25, MW / 2 + 0.12, 2.6);
    const faces = [];
    for (const dx of [1, -1]) {                       // dx: the way the reader looks
      const cv = canvas(MAPW, MAPH); faces.push(cv); drawMap(cv.getContext('2d'), { x: bx, z: bz }, dx);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), LIT(tex(cv)));
      m.position.set(bx - dx * 0.056, MY, bz); m.rotation.y = dx > 0 ? -HALF : HALF;   // facing the reader (normal = -look)
      detail.add(m);
    }
    maps.push({ x: bx, z: bz, faces });   // (faces: the two drawn canvases, for tests)
    const tip = (c) => c.toast('🗺 The red dot is you. The top of the map is straight ahead of you. Blue is airside (after security), sand is landside.', 6500);
    for (const s of [1, -1]) spots.amenities.push({ x: bx + s * 1.6, z: bz, r: 2.2, kind: 'airportmap', label: '🗺 Press E — how to read the airport map', use: tip });
  };
  // inside the main doors (between the check-in islands), and just past security on the airside
  mapBoard('landside map', SX + 31, 107);
  mapBoard('landside map (arrivals)', SX + 30, -110);
  mapBoard('airside map', SX - 13, 19);
  mapBoard('airside map (gates)', AX + 26, 120);

  // ================================================================ ADVERTS: lit panels on stands, pictures of the game's own things
  const ADS = [
    { title: 'DURANGO & SILVERTON', line: 'Narrow gauge steam through the San Juan Mountains', bg: ['#3b2a1c', '#d9a520'], model: () => { const g = new THREE.Group(); const e = buildK28('473'), t = buildK28Tender('473'); e.group.position.z = 0; t.group.position.z = -(e.length / 2 + t.length / 2 + 0.6); g.add(e.group, t.group); return g; }, view: { yaw: 2.4, pitch: 0.18 } },
    { title: 'RACE WEEKEND AT TX Speedway', line: 'Qualifying · grandstands · the tower · Austin', bg: ['#2a2d31', '#d4141e'], model: () => buildF1Car({ base: T_RACING.c[0], accent: T_RACING.c[1], style: T_RACING.style, number: 16, wheels: 'fixed', helmet: T_RACING.helmet }), view: { yaw: 0.75, pitch: 0.22 } },
    { title: 'FLY TCNM AIRWAYS', line: 'Five cities · window seats · free snacks', bg: ['#0e3a66', '#9fd0f4'], model: () => buildJetliner(JET_TYPES[0].spec, { body: 0xf4f4f2, belly: 0xc9ccd2, cheat: 0x1f4d7a, tail: 0x1f4d7a, label: '', emblem: '', fg: '#ffffff' }), view: { yaw: 2.3, pitch: 0.12 } },
    { title: 'DRIVERLESS TAXIS', line: 'Nobody at the wheel · ask at the curb', bg: ['#0b3b38', '#20a090'], model: () => buildRoadCar({ type: 'electric', color: 0xe9e9e6, static: true }), view: { yaw: 0.8, pitch: 0.2 } },
    lower
      ? { title: 'THE LOWER LEVEL', line: `${lower} · F1 Sim Centre · Volt Motors test drives`, bg: ['#30343a', '#c8161c'], model: () => buildRoadCar({ type: 'suv', color: 0xf2f2f2, static: true }), view: { yaw: 0.8, pitch: 0.2 } }
      : { title: 'RIDE THE SKYWAY', line: 'Trains every half a minute at the big airports', bg: ['#123247', '#5ec8e8'], model: () => buildRoadCar({ type: 'van', color: 0xf4f4f4, static: true }), view: { yaw: 0.8, pitch: 0.2 } },
    { title: 'BUILD IT!', line: 'Brick sets at Brick Toys, just past security', bg: ['#b8121c', '#f2c12e'], model: null, bricks: true },
  ];
  const AW = 1.2, AH = 1.8, AY = FLOOR + 1.35, ACW = 384, ACH = 576;
  const adCv = canvas(ACW * 3, ACH * 2), adG = adCv.getContext('2d'), adTex = tex(adCv);
  const paintAd = (k, pic) => {
    const a = ADS[k], ox = (k % 3) * ACW, oy = ((k / 3) | 0) * ACH, w = ACW, h = ACH, g = adG;
    g.save(); g.beginPath(); g.rect(ox, oy, w, h); g.clip();
    const gr = g.createLinearGradient(0, oy, 0, oy + h); gr.addColorStop(0, a.bg[0]); gr.addColorStop(1, a.bg[1]); g.fillStyle = gr; g.fillRect(ox, oy, w, h);
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 10; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(ox + w / 2, oy + h * 0.38, 40 + i * 34, 0, Math.PI * 2); g.stroke(); }
    if (pic) { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 22; g.shadowOffsetY = 12; g.drawImage(pic, ox, oy + h * 0.1, w, w * 0.82); g.restore(); }
    else if (a.bricks) {
      const cols = ['#c8102e', '#2a5bd7', '#f2c12e', '#2e9e4f', '#f4f4f4'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 4 - (r % 2); c++) {
        const bx = ox + 52 + c * 74 + (r % 2) * 37, by = oy + 330 - r * 46; g.fillStyle = cols[(r * 3 + c) % cols.length]; g.fillRect(bx, by, 70, 42);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx, by + 34, 70, 8); g.fillStyle = 'rgba(255,255,255,.35)'; for (const sx of [0.25, 0.75]) { g.beginPath(); g.ellipse(bx + 70 * sx, by - 2, 12, 5, 0, 0, Math.PI * 2); g.fill(); }
      }
    } else { g.fillStyle = 'rgba(255,255,255,.16)'; g.font = `200px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', ox + w / 2, oy + h * 0.36); }
    g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(ox, oy + h * 0.7, w, h * 0.3);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    let fs = 44; g.font = `900 ${fs}px ${FONT}`; while (g.measureText(a.title).width > w * 0.9 && fs > 20) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; }
    g.fillText(a.title, ox + w / 2, oy + h * 0.8);
    // the line, wrapped to two rows if it needs to
    g.font = `600 21px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.9)';
    const words = a.line.split(' '), rows = ['']; for (const wd of words) { const t = (rows[rows.length - 1] + ' ' + wd).trim(); if (g.measureText(t).width > w * 0.88) rows.push(wd); else rows[rows.length - 1] = t; }
    rows.slice(0, 2).forEach((r, i) => g.fillText(r, ox + w / 2, oy + h * 0.87 + i * 26));
    g.font = `700 13px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(`${city} · TCNM RAILWAY`, ox + w / 2, oy + h * 0.975);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 5; g.strokeRect(ox + 10, oy + 10, w - 20, h - 20);
    g.restore();
    adTex.needsUpdate = true;
  };
  ADS.forEach((_, k) => paintAd(k, null));
  const adJobs = ADS.map((a, k) => (a.model ? k : -1)).filter((k) => k >= 0);
  const adMat = new THREE.MeshBasicMaterial({ map: adTex, toneMapped: false, color: 0xe0e0e0 });
  const adPos = [], adUv = [], adIdx = [];
  const adQuad = (cx, cy, cz, ux, uz, k) => {       // a quad centred at c, its +u along (ux, uz), showing atlas cell k
    const col = k % 3, row = (k / 3) | 0, base = adPos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      adPos.push(cx + ux * a * AW / 2, cy + b * AH / 2, cz + uz * a * AW / 2);
      adUv.push((col + (a + 1) / 2) / 3, 1 - (row + (1 - b) / 2) / 2);
    }
    adIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  let adN = 0;
  const adStand = (x, z, along) => {               // along: the panels face ±z (true) or ±x (false)
    const at = place('advert', x, z, along ? 0.75 : 0.3, along ? 0.3 : 0.75, { step: 2, reach: 24 });
    if (!at) return;
    const ax = at.x, az = at.z;
    box(along ? 1.5 : 0.5, 0.12, along ? 0.5 : 1.5, STEEL, ax, FLOOR + 0.06, az);
    box(along ? AW + 0.14 : 0.24, AH + 0.14, along ? 0.24 : AW + 0.14, ALU, ax, AY, az);
    box(along ? AW + 0.2 : 0.3, 0.1, along ? 0.3 : AW + 0.2, ALU, ax, AY + AH / 2 + 0.12, az);
    claim(ax, az, along ? 0.72 : 0.2, along ? 0.2 : 0.72, AY + AH / 2 + 0.2 - FLOOR);
    const k1 = adN++ % ADS.length, k2 = adN++ % ADS.length;
    // each face's +u along its reader's right (-dz, dx), so the picture is not mirrored
    if (along) { adQuad(ax, AY, az + 0.125, 1, 0, k1); adQuad(ax, AY, az - 0.125, -1, 0, k2); }
    else { adQuad(ax + 0.125, AY, az, 0, -1, k1); adQuad(ax - 0.125, AY, az, 0, 1, k2); }
  };
  // landside: along the hall between the doors and security; airside: between the gate lounges and down the middle
  for (const z of [-60, -20, 60, 135, 170]) adStand(SX + 31, z, false);
  for (const z of [-125, -65, 15, 125, 175]) adStand(AX + 27, z, true);
  if (adPos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(adPos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(adUv, 2)); g.setIndex(adIdx);
    const m = new THREE.Mesh(g, adMat); adMat.side = THREE.DoubleSide; detail.add(m);
  }

  // ================================================================ DISPLAYS: two hanging aeroplanes and a grand prix car
  const hangPlane = (what, x, z, yHang, build, roll, pitch, yaw, note) => {
    const pl = build();
    const bb = new THREE.Box3().setFromObject(pl.group), sz = bb.getSize(new THREE.Vector3());
    const c = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
    const hx = (c * sz.x + sn * sz.z) / 2 + 0.6, hz = (sn * sz.x + c * sz.z) / 2 + 0.6;   // its footprint turned by yaw
    const at = findSpot(x, z, hx, hz, (r) => airFree(r, yHang - 0.5), { step: 3, reach: 45 });
    if (!at) { log.push(`${what}: no clear air (left out)`); return null; }
    if (at.moved > 0.01) log.push(`${what}: moved ${at.moved.toFixed(1)} m to stay clear`);
    const hold = new THREE.Group(); hold.position.set(at.x, yHang, at.z); hold.rotation.set(0, yaw, 0);
    const tilt = new THREE.Group(); tilt.rotation.set(pitch, 0, roll); hold.add(tilt); tilt.add(pl.group);
    pl.group.position.y = -bb.min.y;                                   // (its wheels at the hold's height)
    detail.add(hold); hold.updateMatrixWorld(true);
    // four cables to the roof: from the wing tips and the nose and tail, in the plane's own frame
    const half = sz.x / 2 * 0.85, len = sz.z / 2 * 0.8, up = sz.y * 0.55;
    for (const [lx, lz] of [[half, 0], [-half, 0], [0, len], [0, -len]]) {
      const p = new THREE.Vector3(lx, up - bb.min.y, lz); tilt.localToWorld(p);
      const top = RH(p.x) - 0.05;
      P(CYL(0.012, 0.012, top - p.y, 5), 0x8a8f96, p.x, (top + p.y) / 2, p.z);
    }
    tall.push({ r: [at.x - hx, at.x + hx, at.z - hz, at.z + hz], y: FLOOR });
    spots.amenities.push({ x: at.x, z: at.z, r: 3.2, kind: 'display', label: `✈ Press E — about the ${what} overhead`, use: (c) => c.toast(note, 7500) });
    placed.push({ what, x: at.x, z: at.z });
    return { hold, prop: pl.props || [] };
  };
  const props = [];
  const biplane = hangPlane('red biplane', SX + 22, -45, FLOOR + 8.8,
    () => buildLightPlane({ type: 'biplane', color: 0xc8161c, accent: 0xf2f1ec, checker: true }), -0.26, -0.06, 0.35,
    '✈ A 1930s-style open-cockpit biplane: a round radial engine, two wings held apart by struts and wires, 7.6 m long and 9.2 m across. Planes like this carried the first air mail.');
  if (biplane) props.push(...biplane.prop);
  hangPlane('supersonic delta', AX + 33, 88, FLOOR + 8.0,
    () => buildLightPlane({ type: 'delta', color: 0xf4f4f2, accent: (o.team && o.team.c && o.team.c[0]) || 0x1f4d9a }), 0.18, 0.05, Math.PI,
    '✈ A needle-nosed delta-wing supersonic plane, 24 m long. Delta wings like this let a plane fly at twice the speed of sound, faster than a rifle bullet.');

  // the grand prix car on a plinth inside the front doors
  {
    const [tn, num] = DISPLAY_CAR[hubId] || ['T Racing', 16];
    const tm = teamNamed(tn);
    const at = place('grand prix car', SX + 30, 34, 2.0, 3.8, { step: 2, reach: 30, xs: [0, -3, 3] });
    if (at) {
      const { x, z } = at;
      box(3.0, 0.32, 6.6, 0x2a2d33, x, FLOOR + 0.16, z); box(2.9, 0.01, 6.5, 0x3a3e46, x, FLOOR + 0.325, z);                                    // the plinth, its lit edge
      for (const s of [-1, 1]) { lights.push({ geo: B(0.02, 0.06, 6.6), color: tm.c[0], x: x + s * 1.51, y: FLOOR + 0.24, z }); lights.push({ geo: B(3.0, 0.06, 0.02), color: tm.c[0], x, y: FLOOR + 0.24, z: z + s * 3.31 }); }
      box(0.3, 3.0, 7.4, 0x1d1f23, x - 1.85, FLOOR + 1.5, z);                                 // the wall behind it
      lights.push({ geo: B(0.02, 0.06, 7.2), color: tm.c[1] === 0xf4f4f4 || tm.c[1] === 0xf2f2f2 ? tm.c[0] : tm.c[1], x: x - 1.69, y: FLOOR + 2.4, z });
      for (const dz of [-3.6, 0, 3.6]) {                                                    // posts and a rope along the front
        P(CYL(0.04, 0.04, 0.95, 10), CHROME, x + 1.9, FLOOR + 0.48, z + dz); P(CYL(0.15, 0.15, 0.04, 14), CHROME, x + 1.9, FLOOR + 0.02, z + dz);
      }
      for (const z0 of [-3.6, 0]) box(0.04, 0.04, 3.6, 0x9b1b1e, x + 1.9, FLOOR + 0.85, z + z0 + 1.8);
      claim(x + 0.05, z, 2.0, 3.75, 1.0);
      const car = buildF1Car({ base: tm.c[0], accent: tm.c[1], style: tm.style, number: num, team: tm.name, wheels: 'fixed', helmet: tm.helmet });
      car.position.set(x + 0.1, FLOOR + 0.32, z); car.rotation.y = 0; detail.add(car);
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), LIT(signCanvas(tm.name.toUpperCase(), `GRAND PRIX CAR #${num} · ON DISPLAY`, '#' + tm.c[0].toString(16).padStart(6, '0'))));
      lbl.position.set(x - 1.69, FLOOR + 2.0, z); lbl.rotation.y = HALF; detail.add(lbl);
      spots.amenities.push({ x: x + 2.6, z, r: 2.6, kind: 'display', label: `🏎 Press E — the ${tm.name} grand prix car`,
        use: (c) => c.toast(`🏎 The ${tm.name} car, number ${num}. A grand prix car is about 5.6 m long and weighs about 800 kg with its driver. It can go from 0 to 100 km/h in under 2.6 seconds!`, 8000) });
    }
  }

  // ================================================================ PEOPLE TO TALK TO
  const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
  const folk = [];
  const otherHubs = ['Austin', 'Galveston Island', 'San Antonio', 'Telluride', 'Aspen'].filter((c) => c.toUpperCase().indexOf(city.split(' ')[0]) < 0);
  const lineFor = { lower: lower ? ` The Lower Level shops (${lower}, the F1 Sim Centre, Volt Motors) are right under this hall: take the stairs or the glass lift down, between baggage claim and the doors, under the hanging LOWER LEVEL sign.` : '' };
  const PEOPLE = [
    { who: 'the airport ambassador', side: 'land', near: () => maps[0] ? [maps[0].x + 2.2, maps[0].z + 2.6] : [SX + 31, 110], face: HALF,
      look: { shirt: 0xc8102e, pants: 0x232a3c, skin: SKIN[2], hair: 0x1a1a1e, hatStyle: 'cap', hatColor: 0xc8102e, shortSleeve: false },
      lines: [`Welcome to ${airport}! Check in at the desks, drop your big bag, then go through security to the gates.`,
        'Upstairs, over the concourse past the food court, are the lounges. Look for the big stair.' + lineFor.lower,
        'Lost? Every map has a red YOU ARE HERE dot, and the top of the map is the way you are facing.',
        'Little ones love the train playground at the far end of the concourse. There is a spiral slide!',
        ...((o.landBays || []).length ? ['Like race cars? The Le Mans car store is along the front windows by the south doors. There is a real-size Rosso Racing 499P outside it!'] : [])] },
    { who: 'a dad flying with his son', side: 'land', near: () => [SX + 24, 77], face: -HALF,
      look: { shirt: 0x2e7d46, pants: 0x35415c, skin: SKIN[0], hair: 0x6b3a1e, dress: false },
      kid: { shirt: 0xf2c12e, pants: 0x2a5bd7, skin: SKIN[0], hair: 0x6b3a1e, hatStyle: 'cap', hatColor: 0x2a5bd7 },
      lines: [`We are flying to see Grandma in ${otherHubs[0] || 'Telluride'}! He wants the window seat.`,
        'He packed three toy trains in his backpack. I said one was plenty!',
        'Our bag is checked in. Now for the best bit: watching the aeroplanes at the gate.'] },
    { who: 'a pilot', side: 'land', near: () => [SX + 21, -22], face: HALF,
      look: { shirt: 0xffffff, pants: 0x232a3c, skin: SKIN[3], hair: 0x1a1a1e, hatStyle: 'cap', hatColor: 0x1d3f8f, shortSleeve: false },
      lines: [`Good morning! I am flying the ${otherHubs[1] || 'Aspen'} trip today. Clear skies all the way.`,
        'Before every flight we walk all the way round the aeroplane and check it: tyres, lights, flaps, everything.',
        'The best seat? Mine, of course! But a window seat over the mountains comes close.',
        'Look up when you get to the baggage hall: there is a little red biplane hanging from the roof.'] },
    { who: 'a cleaner', side: 'land', near: () => [SX + 27, claims.length ? claims[0].z + 13 : -110], face: Math.PI,
      look: { shirt: 0x46587a, pants: 0x2b2b30, skin: SKIN[1], hair: 0x3a2a1c, hatStyle: 'none' },
      lines: ['I keep these floors shining! You would not believe how many lost teddy bears I find.',
        'If you lose something, ask at the information desk. They keep it safe.',
        'My favourite part of the day? When the first aeroplane of the morning takes off.'] },
    { who: 'a plane spotter', side: 'air', near: () => [AX + 1.8, gatesZ[Math.min(2, gatesZ.length - 1)] + 22], face: -HALF, kidSize: true,
      look: { shirt: 0xff6fb5, pants: 0x35415c, skin: SKIN[2], hair: 0x1a1a1e, hatStyle: 'cap', hatColor: 0xf2c12e },
      lines: ['That one is a regional jet: its engines are at the back, by the tail!',
        'The big ones with four engines are jumbo jets. I have seen two today!',
        'Watch the baggage tugs. They pull a whole train of little carts to the aeroplane.',
        'When I grow up I want to fly one. Or drive the fuel truck. Or both!'] },
    { who: 'a grand prix fan', side: 'air', near: () => [AX + 22.6, 4.5], face: -HALF + 0.5,
      look: { shirt: (o.team && o.team.c && o.team.c[0]) || 0xd4141e, pants: 0x2b2b30, skin: SKIN[1], hair: 0xd8b36a, hatStyle: 'cap', hatColor: (o.team && o.team.c && o.team.c[1]) || 0xffffff },
      lines: [`Isn't the ${(o.team && o.team.name) || 'show'} car amazing? Look at the wings: they push the car down so it grips in the corners.`,
        'At TX Speedway, near Austin, you can watch qualifying and then the race from the grandstands, or from the top of the tower.',
        'A pit stop takes under three seconds. Four new tyres, faster than you can say "pit stop"!'] },
    { who: 'a flight attendant', side: 'air', near: () => [AX + 14, gatesZ[Math.min(3, gatesZ.length - 1)] + 21], face: -HALF,
      look: { shirt: 0x1f4d7a, pants: 0x1f4d7a, skin: SKIN[0], hair: 0x3a2a1c, hatStyle: 'none', shortSleeve: false, dress: true },
      lines: ['Have your boarding pass ready at the gate. The jet bridge takes you right to the aeroplane door.',
        'Keep your seat belt fastened while the sign is on. When it goes off you can stretch your legs.',
        'The toilet is at the front of the cabin. It only opens while we are parked or cruising!'] },
    { who: 'a train fan', side: 'air', near: () => play ? [play.PX0 - 2.2, play.PZ1 - 4] : [AX + 20, -200], face: HALF,
      look: { shirt: 0x6b4f2a, pants: 0x35415c, skin: SKIN[3], hair: 0x2b1d14, hatStyle: 'cap', hatColor: 0x1d3f8f },
      lines: ['See the steam engine in the playground? It is a K-28, just like the ones on the Durango & Silverton.',
        'You can walk right through the old wooden coach behind it. Mind the step!',
        'From here I am taking the train to Durango. It is the best ride in the whole game.'] },
    { who: 'a traveller', side: 'air', near: () => deck ? [deck.X0 - 3, deck.ZN + 18] : [AX + 26, -80], face: HALF,
      look: { shirt: 0xe0e0e0, pants: 0x46587a, skin: SKIN[2], hair: 0x6b3a1e, hatStyle: 'none' },
      lines: ['The lounges are up those stairs. The Sky Lounge has free lemonade and comfy chairs.',
        'Somebody told me there is a secret promo code in the Store. Worth a try!',
        `I come through ${city.charAt(0) + city.slice(1).toLowerCase()} every week. The food court tacos are the best.`] },
  ];
  for (const pd of PEOPLE) {
    const [px, pz] = pd.near();
    const at = place(pd.who, px, pz, pd.kid ? 0.9 : 0.4, pd.kid ? 0.9 : 0.4, { step: 1.5, reach: 18, xs: [0, 1.5, -1.5] });
    if (!at) continue;
    const scale = pd.kidSize ? 0.44 : 0.64;
    const add = (look, sc, dx, dz) => {
      const rig = makeRig(); dressRig(rig, { shoes: 0x2b2b30, ...look }); rig.root.scale.setScalar(sc);
      const h = new THREE.Group(); h.add(rig.root); h.position.set(at.x + dx, FLOOR, at.z + dz); h.rotation.y = pd.face;
      animateHuman(rig, { speed: 0 }, 0);
      h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); detail.add(h);
      return { rig, h, base: pd.face, yaw: pd.face };
    };
    const main = add(pd.look, scale, 0, 0);
    const extra = pd.kid ? [add(pd.kid, 0.42, 0.55, 0.55)] : [];
    claim(at.x + (pd.kid ? 0.25 : 0), at.z + (pd.kid ? 0.25 : 0), pd.kid ? 0.7 : 0.3, pd.kid ? 0.7 : 0.3, 1.8);
    const person = { ...main, extra, who: pd.who, i: 0, lines: pd.lines };
    folk.push(person);
    spots.amenities.push({ x: at.x, z: at.z, r: 2.4, kind: 'talk', label: `💬 Press E — talk to ${pd.who}`,
      use: (c) => { c.toast(`💬 ${pd.who.charAt(0).toUpperCase() + pd.who.slice(1)}: "${person.lines[person.i % person.lines.length]}"`, 7500); person.i++; } });
  }

  // ---------------------------------------------------------------- one mesh for the static parts, one for the lights
  if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; detail.add(m); }
  if (lights.length) detail.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));

  // ---------------------------------------------------------------- moving: people breathe and look at you; pictures; props
  let pic = 0, picWait = 1.5;
  function update(dt, viewer) {
    for (const p of props) p.rotation.z += dt * 0.6;                                 // (a gentle breeze from the air vents)
    if (picWait > 0) picWait -= dt;
    else if (pic < adJobs.length && pictureSlot()) {
      const k = adJobs[pic++];
      try { const m = ADS[k].model(); const shot = snapshot(m, 384, 315, { ...ADS[k].view, fill: 0.9 }); m.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); if (shot) paintAd(k, shot); } catch (e) { /* the painted placeholder stays */ }
    }
    for (const p of folk) {
      const d = viewer ? Math.hypot(viewer.x - p.h.position.x, viewer.z - p.h.position.z) : 999;
      const show = d < 70;
      p.h.visible = show; for (const e of p.extra) e.h.visible = show;
      if (!show) continue;
      // turn to look at you when you come close, back to what they were doing when you go
      const want = d < 5 ? Math.atan2(viewer.x - p.h.position.x, viewer.z - p.h.position.z) : p.base;
      let dy = want - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      p.yaw += dy * Math.min(1, dt * 3); p.h.rotation.y = p.yaw;
      animateHuman(p.rig, { speed: 0 }, dt);
      for (const e of p.extra) { animateHuman(e.rig, { speed: 0 }, dt); e.h.rotation.y = p.yaw; }
    }
  }

  return { update, avoid: newAvoid, placed, log, maps, signs: signDefs.length, people: folk.length, ads: adN };
}

// a lit name board: the team's colour band, the name and a line under it
function signCanvas(title, sub, col) {
  const cv = canvas(1024, 170), g = cv.getContext('2d');
  g.fillStyle = '#17181b'; g.fillRect(0, 0, 1024, 170);
  g.fillStyle = col; g.fillRect(0, 0, 18, 170); g.fillRect(1006, 0, 18, 170);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 78; g.font = `900 ${fs}px ${FONT}`; while (g.measureText(title).width > 940 && fs > 30) { fs -= 4; g.font = `900 ${fs}px ${FONT}`; }
  g.fillText(title, 512, 66);
  g.font = `600 32px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(sub, 512, 134);
  return tex(cv);
}
