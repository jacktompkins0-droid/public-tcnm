// nysubway.js — what the New York subway stands on and stops at.
//   planNySubway(lines)   (when the game loads) finds each station on its line and registers the floors, stairs
//                         and walls the player meets. Returns the stops and the stair wells to cut in the sidewalk.
//   drawNySubway(root, plan)   (the first time the player comes near) builds everything you see:
//       elevated   riveted steel: two plate girders under the track on bents of two columns standing at the
//                  kerbs, walkways and handrails (the way the 1 train crosses 125th Street)
//       ramps      concrete walls up from the street; open cuts with a parapet down to a tunnel mouth
//       tunnels    a concrete box with lamps
//       stations   elevated: a platform on brackets, windscreen, canopy, a steel stair to the sidewalk
//                  underground: tiled walls with the name, columns, a stair well in the sidewalk with green railings
//                  on the ground: a platform with a canopy and steps at each end
// Sizes: platforms 44 m (three 13 m cars), 1.05 m above the rail; stairs 17.5 cm risers, 2 m wide.
import * as THREE from 'three';
import { CityBatch } from './gfx/city.js';
import { DistrictBatch } from './nybatch.js';
import { addLamp } from './gfx/nightlights.js';
import { addWalkable, addInterior, addBlocker } from './world.js';
import { NY, GY, WALK_Y, UG_Y, EL_Y, AG_Y, PLAT_H, PLATFORM_LEN, PLAT_NEAR, PLAT_FAR, NS, trackKind } from './nyplan.js';

const HL = PLATFORM_LEN / 2;
const EL_GREEN = 0x3b4a43, EL_DARK = 0x2a3430, CONC = 0x9a968d, CONC_D = 0x7d7a73, TILE = 0xe6e3da, RAIL_GREEN = 0x1f5a3a;
const YELLOW = 0xdcae2c, PLATC = 0xb4b0a6, WOOD = 0x8a6a48;
const _p = new THREE.Vector3(), _t = new THREE.Vector3();

// the line every 2 m: position, flat direction, slope and what kind of structure carries it there
function frames(T, ds = 2) {
  const n = Math.round(T.L / ds), out = [];
  for (let i = 0; i < n; i++) {
    const s = (i / n) * T.L; T.posAt(s, _p); T.tanAt(s, _t);
    const h = Math.hypot(_t.x, _t.z) || 1;
    out.push({ s, x: _p.x, y: _p.y, z: _p.z, tx: _t.x / h, tz: _t.z / h, grade: _t.y / h, kind: trackKind(_p.y, _t.y / h) });
  }
  out.forEach((f, i) => { const g = out[(i + 1) % n]; f.turn = Math.abs(f.tx * g.tz - f.tz * g.tx); });
  return out;
}

// a station's own measure: along the track (al), sideways toward the platform (la), up (y)
function stationFrame(T, def) {
  const s = T.closestS(NY.x + def.at[0], NY.z + def.at[1]);
  T.posAt(s, _p); T.tanAt(s, _t);
  const h = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / h, tz = _t.z / h, sd = def.side || 1;
  const ux = -tz * sd, uz = tx * sd;                   // toward the platform
  const o = { s, x: _p.x, y: _p.y, z: _p.z, tx, tz, ux, uz, yaw: Math.atan2(tx, tz) };
  o.P = (al, la) => [o.x + tx * al + ux * la, o.z + tz * al + uz * la];
  return o;
}
const STAIR_RUN = 10.4, STAIR_AL0 = 2;                 // the stair well in the sidewalk: from al 2 to al 12.4

export function planNySubway(lines) {
  const holes = [];
  for (const ln of lines) {
    ln.frames = frames(ln.table);
    ln.stops = ln.stations.map((def) => {
      const F = stationFrame(ln.table, def), k = def.kind;
      const rail = F.y, PL = rail + PLAT_H;
      const walk = (al0, al1, la0, la1, top, under = null) => { const [x, z] = F.P((al0 + al1) / 2, (la0 + la1) / 2); addWalkable(x, z, F.yaw, Math.abs(la1 - la0) / 2, Math.abs(al1 - al0) / 2, top, under); };
      const room = (al0, al1, la0, la1, floor, ceil) => { const [x, z] = F.P((al0 + al1) / 2, (la0 + la1) / 2); addInterior(x, z, F.yaw, Math.abs(la1 - la0) / 2, Math.abs(al1 - al0) / 2, floor, ceil); };
      const block = (al0, al1, la0, la1, top, bot) => { const [x, z] = F.P((al0 + al1) / 2, (la0 + la1) / 2); addBlocker(x, z, F.yaw, Math.abs(la1 - la0) / 2, Math.abs(al1 - al0) / 2, top, bot); };
      let foot;
      if (k === 'ug') {
        const lt = def.lat || 6.8, CE = rail + 4.4;
        room(-HL - 2, HL + 2, -2.3, PLAT_FAR, rail - 0.65, CE);
        walk(-HL, HL, PLAT_NEAR, PLAT_FAR, PL);
        room(-1, 2, PLAT_FAR, lt + 1, PL, PL + 2.5);                          // the way from the stair foot to the platform
        const D = WALK_Y - PL;
        for (let i = 0; i < 4; i++) room(STAIR_AL0 + i * STAIR_RUN / 4 - 0.2, STAIR_AL0 + (i + 1) * STAIR_RUN / 4 + 0.2, lt - 1, lt + 1, PL + D * i / 4, PL + D * i / 4 + 3.4);
        for (let i = 0; i < 16; i++) walk(STAIR_AL0 + i * STAIR_RUN / 16, STAIR_AL0 + (i + 1) * STAIR_RUN / 16 + (i === 15 ? 0.35 : 0), lt - 1, lt + 1, PL + D * (i + 1) / 16);   // (the top tread reaches past the last room, so there is no gap to drop through)
        const a = F.P(STAIR_AL0, lt - 1), b = F.P(STAIR_AL0 + STAIR_RUN, lt + 1);
        holes.push([Math.min(a[0], b[0]) - NY.x, Math.max(a[0], b[0]) - NY.x, Math.min(a[1], b[1]) - NY.z, Math.max(a[1], b[1]) - NY.z]);
        for (const la of [lt - 1.08, lt + 1.08]) block(STAIR_AL0 - 0.1, STAIR_AL0 + STAIR_RUN, la - 0.07, la + 0.07, WALK_Y + 1.1, GY + 1.5);
        block(STAIR_AL0 - 0.15, STAIR_AL0 - 0.02, lt - 1.1, lt + 1.1, WALK_Y + 1.1, GY + 1.5);
        foot = F.P(STAIR_AL0 + STAIR_RUN + 1.5, lt);
      } else if (k === 'el') {
        walk(-HL, HL, PLAT_NEAR, PLAT_FAR - 0.35, PL, PL - 2.2);
        walk(-1, 2, PLAT_FAR - 0.4, 7.8, PL, PL - 2.2);
        // sixty steps in two flights with a landing between: 20 walkable treads
        const D = PL - WALK_Y, n = 20;
        for (let i = 0; i < n; i++) {
          const a0 = elStairAl(i * 3), a1 = elStairAl(i * 3 + 3), top = PL - D * (i + 1) * 3 / 60;
          walk(a0, a1, 5.8, 7.8, top + D * 3 / 60 * 0.5, top - 1.3);
        }
        walk(elStairAl(30), elStairAl(30) + 1.4, 5.8, 7.8, PL - D / 2, PL - D / 2 - 1.3);
        foot = F.P(elStairAl(60) + 1.5, 6.8);
        for (const al of [-HL, -HL / 2, 0, HL / 2, HL]) block(al - 0.25, al + 0.25, PLAT_FAR - 0.15, PLAT_FAR + 0.3, PL - 1, GY - 1);
      } else {
        walk(-HL, HL, PLAT_NEAR, PLAT_FAR, PL);
        for (const e of [-1, 1]) for (let i = 0; i < 4; i++) walk(e * (HL + i * 0.6), e * (HL + (i + 1) * 0.6), PLAT_NEAR + 0.4, PLAT_FAR, PL - (PL - WALK_Y) * (i + 1) / 5);
        block(-HL, HL, PLAT_FAR, PLAT_FAR + 0.12, PL + 1.2, GY - 1);
        foot = F.P(HL + 4, 3.4);
      }
      const [px, pz] = F.P(0, (PLAT_NEAR + PLAT_FAR) / 2);
      return { name: def.name, s: F.s, x: px, z: pz, y: PL, kind: k === 'ug' ? 'underground' : k === 'el' ? 'elevated' : 'surface', kiosk: { x: foot[0], z: foot[1] }, def, F };
    });
    // walls beside every ramp and open cut, so nobody walks onto the line
    let run = null;
    const flush = () => { if (run) { const a = run.a, b = run.b, len = Math.hypot(b.x - a.x, b.z - a.z); if (len > 1) for (const sd of [-1, 1]) addBlocker((a.x + b.x) / 2 - a.tz * sd * 2.65, (a.z + b.z) / 2 + a.tx * sd * 2.65, Math.atan2(a.tx, a.tz), 0.35, len / 2 + 1, Math.max(GY + 1.15, Math.max(a.y, b.y) + 1.1), GY - 1); run = null; } };
    for (const f of ln.frames) {
      if (f.kind !== 'ramp' && f.kind !== 'cut') { flush(); continue; }
      if (run && Math.hypot(f.x - run.a.x, f.z - run.a.z) < 16) run.b = f; else { flush(); run = { a: f, b: f }; }
    }
    flush();
  }
  return { lines, holes };
}
// where step i (0 = top, 60 = the sidewalk) of an elevated station's stair is, along the platform
function elStairAl(i) { return 2 + i * 0.28 + (i > 30 ? 1.4 : 0); }

// ---------------------------------------------------------------------------------------------
function nameTexture(name, css, bullet) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 88;
  const g = c.getContext('2d');
  g.fillStyle = '#111214'; g.fillRect(0, 0, 512, 88); g.fillStyle = '#ffffff'; g.fillRect(0, 9, 512, 3);
  g.fillStyle = css; g.beginPath(); g.arc(44, 52, 26, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText(bullet, 44, 54);
  g.textAlign = 'left'; let size = 40; g.font = `bold ${size}px Helvetica, Arial, sans-serif`;
  while (g.measureText(name).width > 418 && size > 18) { size -= 2; g.font = `bold ${size}px Helvetica, Arial, sans-serif`; }
  g.fillText(name, 84, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// several flat boards sharing one picture: [x, y, z, yaw (the way the board faces), w, h]
function boards(tex, list) {
  const pos = [], uv = [], nor = [];
  for (const [x, y, z, yaw, w, h] of list) {
    const c = Math.cos(yaw), s = Math.sin(yaw), hx = c * w / 2, hz = -s * w / 2;
    const q = [[x - hx, y - h / 2, z - hz, 0, 0], [x + hx, y - h / 2, z + hz, 1, 0], [x + hx, y + h / 2, z + hz, 1, 1], [x - hx, y + h / 2, z - hz, 0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], q[k][1], q[k][2]); uv.push(q[k][3], q[k][4]); nor.push(s, 0, c); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'ny-station-signs';
  return m;
}

export function drawNySubway(root, plan) {
  const B = new DistrictBatch();      // everything out of doors (by district: what is behind you is not drawn)
  const U = new CityBatch();          // underground rooms (their own softly lit material)
  const G = new CityBatch();          // lamps that burn all day underground
  const box = (b, kind, w, h, d, x, y, z, yaw, color, o) => b.box(kind, w, h, d, x, y, z, { yaw, color, ...(o || {}) });

  for (const ln of plan.lines) {
    const fr = ln.frames, n = fr.length;
    const inMedian = (f) => NS.some((a) => a.median && Math.abs(f.x - NY.x - a.x) < 4 && f.z - NY.z > a.median[0] - 4 && f.z - NY.z < a.median[1] + 4);
    // ---------- elevated steel ----------
    let sinceBent = 99;
    for (let i = 0; i < n; i++) {
      const a = fr[i], b = fr[(i + 1) % n];
      if (a.kind !== 'el') { sinceBent = 99; continue; }
      const len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
      const rx = -Math.cos(yaw), rz = Math.sin(yaw), pitch = -Math.atan2(b.y - a.y, len);
      for (const sd of [-1, 1]) {
        box(B, 'matte', 0.2, 1.3, len + 0.02, mx + rx * sd * 1.3, y - 1.4, mz + rz * sd * 1.3, yaw, EL_GREEN, { rx: pitch });           // plate girder
        box(B, 'matte', 0.42, 0.06, len + 0.02, mx + rx * sd * 1.3, y - 0.74, mz + rz * sd * 1.3, yaw, EL_GREEN, { rx: pitch });        // its flanges
        box(B, 'matte', 0.42, 0.06, len + 0.02, mx + rx * sd * 1.3, y - 2.06, mz + rz * sd * 1.3, yaw, EL_GREEN, { rx: pitch });
        box(B, 'matte', 0.3, 1.2, 0.05, a.x + rx * sd * 1.3, a.y - 1.4, a.z + rz * sd * 1.3, yaw, EL_DARK);                              // stiffener
        box(B, 'matte', 0.05, 0.05, len + 0.02, mx + rx * sd * 2.55, y + 0.5, mz + rz * sd * 2.55, yaw, EL_DARK, { rx: pitch });        // handrail
        box(B, 'matte', 0.05, 0.05, len + 0.02, mx + rx * sd * 2.55, y - 0.05, mz + rz * sd * 2.55, yaw, EL_DARK, { rx: pitch });
        box(B, 'matte', 0.05, 1.15, 0.05, a.x + rx * sd * 2.55, a.y - 0.08, a.z + rz * sd * 2.55, yaw, EL_DARK);
      }
      box(B, 'matte', 5.3, 0.1, len + 0.02, mx, y - 0.66, mz, yaw, 0x4a4f4c, { rx: pitch });                                             // deck under the ballast
      box(B, 'matte', 0.14, 0.5, 2.6, a.x, a.y - 1.3, a.z, yaw + Math.PI / 2, EL_DARK);                                                  // cross frame between the girders
      sinceBent += len;
      if (sinceBent >= 12 && a.turn < 1e-4 && fr[(i + n - 1) % n].turn < 1e-4) {
        sinceBent = 0;
        const cl = inMedian(a) ? 2.5 : 5.35, top = a.y - 2.1;
        box(B, 'matte', cl * 2 + 0.9, 1.0, 0.5, a.x, top - 0.5, a.z, yaw, EL_GREEN);                                                     // cross girder
        for (const sd of [-1, 1]) {
          const cx = a.x + rx * sd * cl, cz = a.z + rz * sd * cl;
          box(B, 'matte', 0.42, top - 1 - WALK_Y, 0.42, cx, (top - 1 + WALK_Y) / 2, cz, yaw, EL_GREEN);
          box(B, 'matte', 0.75, 0.45, 0.75, cx, WALK_Y + 0.2, cz, yaw, CONC);
          box(B, 'matte', 0.14, 1.9, 0.3, a.x + rx * sd * (cl - 0.75), top - 1.55, a.z + rz * sd * (cl - 0.75), yaw, EL_GREEN, { rz: -sd * 0.72 });   // knee brace
          addBlocker(cx, cz, yaw, 0.3, 0.3, top, GY - 1);
        }
      }
    }
    // ---------- ramps and open cuts: two concrete walls and a floor ----------
    for (let i = 0; i < n; i++) {
      const a = fr[i], b = fr[(i + 1) % n];
      const wall = a.kind === 'ramp' || a.kind === 'cut';
      const prev = fr[(i + n - 1) % n].kind;
      if (wall && (prev === 'el' || prev === 'ug' || prev === 'ag') || !wall && (a.kind === 'el' || a.kind === 'ug') && (prev === 'ramp' || prev === 'cut')) {
        const yaw = Math.atan2(a.tx, a.tz), kEnd = wall ? prev : a.kind;
        if (kEnd === 'el') box(B, 'matte', 6.0, a.y - 0.6 - GY + 0.3, 0.8, a.x, (a.y - 0.6 + GY - 0.3) / 2, a.z, yaw, CONC);             // the abutment the steel lands on
        if (kEnd === 'ug') {                                                                                                             // the tunnel mouth
          // (going into the tunnel the headwall is a thick block reaching back to where the open cut ends,
          // so no strip of the median's lawn is left hanging over the track)
          const th = wall ? 0.9 : 3.0, back = wall ? 0 : -1.05, hx = a.x + a.tx * back, hz = a.z + a.tz * back, y0 = a.y + (wall ? 4.3 : 3.9);
          box(B, 'matte', 6.0, GY + 1.15 - y0, th, hx, (GY + 1.15 + y0) / 2, hz, yaw, CONC); box(B, 'matte', 6.3, 0.2, th + 0.3, hx, GY + 1.25, hz, yaw, CONC_D);
        }
      }
      if (!wall) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z), slen = Math.hypot(len, b.y - a.y), yaw = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
      const rx = -Math.cos(yaw), rz = Math.sin(yaw), pitch = -Math.atan2(b.y - a.y, len), lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y);
      box(B, 'matte', 5.3, 0.3, slen + 0.05, mx, y - 0.82, mz, yaw, CONC_D, { rx: pitch });
      for (const sd of [-1, 1]) {
        const wx = mx + rx * sd * 2.65, wz = mz + rz * sd * 2.65;
        box(B, 'matte', 0.7, 2.1, slen + 0.05, wx, y + 0.1, wz, yaw, CONC, { rx: pitch });                                               // the band that follows the track
        if (a.kind === 'ramp') {
          if (lo - 0.6 > GY - 0.2) box(B, 'matte', 0.7, lo - 0.6 - (GY - 0.3), len + 0.02, wx, (lo - 0.6 + GY - 0.3) / 2, wz, yaw, CONC);
          box(B, 'matte', 0.82, 0.12, slen + 0.05, wx, y + 1.2, wz, yaw, CONC_D, { rx: pitch });
        } else {
          if (hi + 0.9 < GY + 1.1) box(B, 'matte', 0.7, GY + 1.1 - (hi + 0.9), len + 0.02, wx, (GY + 1.1 + hi + 0.9) / 2, wz, yaw, CONC);
          if (hi + 1.15 < GY + 1.2) box(B, 'matte', 0.82, 0.12, len + 0.02, wx, GY + 1.16, wz, yaw, CONC_D);
          else box(B, 'matte', 0.82, 0.12, slen + 0.05, wx, y + 1.2, wz, yaw, CONC_D, { rx: pitch });
        }
      }
    }
    // ---------- on the ground: a wire fence on the land side ----------
    for (let i = 0; i < n; i += 2) {
      const a = fr[i];
      if (a.kind !== 'ag') continue;
      const yaw = Math.atan2(a.tx, a.tz);
      for (const sd of [-1, 1]) box(B, 'metal', 0.06, 1.5, 0.06, a.x - a.tz * sd * 3.6, WALK_Y + 0.75, a.z + a.tx * sd * 3.6, yaw, 0x8c9296);
      const b = fr[(i + 2) % n];
      if (b.kind === 'ag') for (const sd of [-1, 1]) for (const hy of [0.5, 1.45]) {
        const x0 = a.x - a.tz * sd * 3.6, z0 = a.z + a.tx * sd * 3.6, x1 = b.x - b.tz * sd * 3.6, z1 = b.z + b.tx * sd * 3.6;
        box(B, 'metal', 0.04, 0.04, Math.hypot(x1 - x0, z1 - z0), (x0 + x1) / 2, WALK_Y + hy, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), 0x8c9296);
      }
    }
    // ---------- tunnels: a concrete box, a lamp every 14 m ----------
    const stSpans = ln.stops.filter((st) => st.kind === 'underground').map((st) => st.s);
    const inStation = (s) => stSpans.some((ss) => { let d = Math.abs(s - ss); d = Math.min(d, ln.table.L - d); return d < HL + 2.5; });
    for (let i = 0; i < n; i++) {
      const a = fr[i], b = fr[(i + 1) % n];
      if (a.kind !== 'ug' || inStation(a.s + 1)) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.25, yaw = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
      const rx = -Math.cos(yaw), rz = Math.sin(yaw);
      box(U, 'matte', 6.2, 0.3, len, mx, y - 0.8, mz, yaw, 0x55524c);
      box(U, 'matte', 6.2, 0.3, len, mx, y + 4.45, mz, yaw, 0x6a6760);
      for (const sd of [-1, 1]) box(U, 'matte', 0.3, 5.0, len, mx + rx * sd * 2.95, y + 1.85, mz + rz * sd * 2.95, yaw, 0x77736b);
      if (i % 7 === 0) box(G, 'glow', 0.12, 0.12, 0.5, mx + rx * 2.7, y + 3.2, mz + rz * 2.7, yaw, 0xfff0cc);
    }

    // ---------- stations ----------
    for (const st of ln.stops) {
      const F = st.F, def = st.def, rail = F.y, PL = rail + PLAT_H, yaw = F.yaw, col = ln.hex;
      // a box given by its extent along the track, sideways and up
      const bx = (b, kind, al0, al1, la0, la1, y0, y1, color) => { const [x, z] = F.P((al0 + al1) / 2, (la0 + la1) / 2); b.box(kind, Math.abs(la1 - la0), y1 - y0, Math.abs(al1 - al0), x, (y0 + y1) / 2, z, { yaw, color }); };
      const lamp = (al, la, y, floor, o = {}) => { const [x, z] = F.P(al, la); addLamp(x, y, z, { floor, ...o }); };
      const tex = nameTexture(def.name, ln.css, ln.bullet), signs = [];
      const faceIn = Math.atan2(-F.ux, -F.uz), faceOut = Math.atan2(F.ux, F.uz);     // toward the track / away from it
      const sign = (al, la, y, face, w = 3.4) => { const [x, z] = F.P(al, la); signs.push([x, y, z, face, w, w * 88 / 512]); };

      if (def.kind === 'ug') {
        const lt = def.lat || 6.8, CE = rail + 4.4, FL = rail - 0.65, E = HL + 2;
        bx(U, 'matte', -E, E, -2.6, PLAT_NEAR, FL - 0.3, FL, 0x4b4843);                                   // track bed
        bx(U, 'matte', -HL, HL, PLAT_NEAR, PLAT_FAR, FL, PL, PLATC);                                       // platform
        bx(U, 'matte', -HL, HL, PLAT_NEAR, PLAT_NEAR + 0.45, PL, PL + 0.012, YELLOW);
        for (const e of [-1, 1]) bx(U, 'matte', e * HL, e * E, PLAT_NEAR, PLAT_FAR + 0.3, FL, CE, TILE);   // end walls beside the tunnel mouth
        for (const [a0, a1] of [[-E, -1], [2, E]]) { bx(U, 'matte', a0, a1, PLAT_FAR, PLAT_FAR + 0.3, PL, CE, TILE); bx(U, 'matte', a0, a1, PLAT_FAR - 0.02, PLAT_FAR, PL + 1.95, PL + 2.2, col); bx(U, 'matte', a0, a1, PLAT_FAR - 0.03, PLAT_FAR, PL, PL + 0.25, 0x3a3a3c); }
        bx(U, 'matte', -1, 2, PLAT_FAR, PLAT_FAR + 0.3, PL + 2.5, CE, TILE);
        bx(U, 'matte', -E, E, -2.9, -2.6, FL - 0.3, CE, TILE); bx(U, 'matte', -E, E, -2.6, -2.58, PL + 1.95, PL + 2.2, col);
        bx(U, 'matte', -E, E, -2.9, PLAT_FAR + 0.3, CE, CE + 0.3, 0xd4d1c8);                               // ceiling
        for (let al = -HL + 2.5; al < HL; al += 5) { bx(U, 'matte', al - 0.13, al + 0.13, 2.05, 2.31, PL, CE, col); bx(U, 'matte', al - 0.2, al + 0.2, 1.98, 2.38, CE - 0.25, CE, 0x2b2d30); }
        for (let al = -HL + 3; al < HL; al += 6.3) bx(G, 'glow', al - 1.2, al + 1.2, 3.5, 3.7, CE - 0.09, CE - 0.01, 0xfff3d6);
        for (const al of [-16, 0, 16]) lamp(al, 3.6, CE - 0.3, PL, { radius: 10, power: 1.3 });
        for (const al of [-17, -6, 10, 19]) { sign(al, PLAT_FAR - 0.04, PL + 1.55, faceIn); sign(al, -2.57, PL + 1.55, faceOut); }
        for (const al of [-12, 14]) { bx(U, 'matte', al - 1.1, al + 1.1, PLAT_FAR - 0.5, PLAT_FAR - 0.08, PL + 0.4, PL + 0.46, WOOD); bx(U, 'matte', al - 1.1, al + 1.1, PLAT_FAR - 0.12, PLAT_FAR - 0.06, PL + 0.46, PL + 0.9, WOOD); for (const e of [-1, 1]) bx(U, 'matte', al + e - 0.04, al + e + 0.04, PLAT_FAR - 0.48, PLAT_FAR - 0.1, PL, PL + 0.4, 0x2b2d30); }
        // the way out: a short passage, then the stair up to the sidewalk
        bx(U, 'matte', -1.3, 2, PLAT_FAR + 0.3, lt + 1.15, PL - 0.3, PL, PLATC);
        bx(U, 'matte', -1.3, 2, PLAT_FAR + 0.3, lt + 1.15, PL + 2.5, WALK_Y - 0.25, 0xd4d1c8);
        bx(U, 'matte', -1.3, -1, PLAT_FAR + 0.3, lt + 1.15, PL, PL + 2.5, TILE);
        if (lt - 1 > PLAT_FAR + 0.4) bx(U, 'matte', 2, 2.3, PLAT_FAR + 0.3, lt - 1, PL, PL + 2.5, TILE);
        bx(U, 'matte', -1.3, 2, lt + 1, lt + 1.15, PL, PL + 2.5, TILE);
        bx(G, 'glow', 0, 1, (PLAT_FAR + lt + 1) / 2 - 0.3, (PLAT_FAR + lt + 1) / 2 + 0.3, PL + 2.42, PL + 2.5, 0xfff3d6);
        const D = WALK_Y - PL, A1 = STAIR_AL0 + STAIR_RUN;
        for (let i = 0; i < 32; i++) { const a0 = STAIR_AL0 + i * STAIR_RUN / 32, top = PL + D * (i + 1) / 32; bx(U, 'matte', a0, a0 + STAIR_RUN / 32, lt - 1, lt + 1, top - 0.5, top, i % 2 ? 0x8f8c85 : 0x9a978f); bx(U, 'matte', a0, a0 + 0.05, lt - 1, lt + 1, top - 0.02, top + 0.004, YELLOW); }
        for (const sd of [-1, 1]) {
          bx(U, 'matte', STAIR_AL0, A1, lt + sd * 1, lt + sd * 1.15, PL, WALK_Y + 0.16, TILE);
          bx(U, 'matte', STAIR_AL0, A1, lt + sd * 0.9, lt + sd * 1.0, PL + 0.9, WALK_Y - 0.2, col);          // (a band of the line's colour down the wall)
          // the green railing round the well
          bx(B, 'matte', STAIR_AL0, A1, lt + sd * 1.05, lt + sd * 1.1, WALK_Y + 1.0, WALK_Y + 1.06, RAIL_GREEN); bx(B, 'matte', STAIR_AL0, A1, lt + sd * 1.05, lt + sd * 1.1, WALK_Y + 0.55, WALK_Y + 0.6, RAIL_GREEN);
          for (let al = STAIR_AL0; al <= A1 + 0.01; al += 1.3) bx(B, 'matte', al - 0.03, al + 0.03, lt + sd * 1.04, lt + sd * 1.1, WALK_Y + 0.16, WALK_Y + 1.06, RAIL_GREEN);
          // a lamp post with a green globe either side of the top step
          bx(B, 'matte', A1 + 0.1, A1 + 0.22, lt + sd * 1.02, lt + sd * 1.14, WALK_Y, WALK_Y + 2.6, RAIL_GREEN);
          const [gx, gz] = F.P(A1 + 0.16, lt + sd * 1.08);
          B.geo('glow', GLOBE, gx, WALK_Y + 2.82, gz, { color: 0x3fbf6c });
          addLamp(gx, WALK_Y + 2.8, gz, { color: 0xbfffd0, radius: 6, power: 0.7, ground: GY });
        }
        bx(U, 'matte', STAIR_AL0 - 0.15, STAIR_AL0, lt - 1.15, lt + 1.15, PL + 2.5, WALK_Y + 0.16, TILE);
        bx(B, 'matte', STAIR_AL0 - 0.1, STAIR_AL0 - 0.04, lt - 1.1, lt + 1.1, WALK_Y + 1.0, WALK_Y + 1.06, RAIL_GREEN);
        bx(B, 'matte', STAIR_AL0 - 0.1, STAIR_AL0 - 0.05, lt - 1.1, lt + 1.1, WALK_Y + 0.16, WALK_Y + 0.75, EL_DARK);
        // the name over the stair, read as you walk up to it
        const up = Math.atan2(F.tx, F.tz);
        { const [x, z] = F.P(STAIR_AL0 - 0.12, lt); signs.push([x - F.tx * 0.04, WALK_Y + 1.42, z - F.tz * 0.04, up + Math.PI, 2.2, 0.38]); signs.push([x + F.tx * 0.04, WALK_Y + 1.42, z + F.tz * 0.04, up, 2.2, 0.38]); }
        bx(B, 'matte', STAIR_AL0 - 0.15, STAIR_AL0 - 0.09, lt - 1.12, lt + 1.12, WALK_Y + 1.2, WALK_Y + 1.64, 0x111214);
      } else if (def.kind === 'el') {
        const far = PLAT_FAR, STEEL = EL_GREEN;
        bx(B, 'matte', -HL, HL, PLAT_NEAR, far, PL - 0.2, PL, PLATC);
        bx(B, 'matte', -HL, HL, PLAT_NEAR, PLAT_NEAR + 0.45, PL, PL + 0.012, YELLOW);
        bx(B, 'matte', -HL, HL, far - 0.45, far - 0.25, PL - 0.75, PL - 0.2, STEEL);                      // edge beam
        for (let al = -HL; al <= HL + 0.01; al += 2.5) bx(B, 'matte', al - 0.08, al + 0.08, 1.4, far - 0.25, PL - 0.5, PL - 0.2, STEEL);   // brackets from the el
        for (const al of [-HL, -HL / 2, 0, HL / 2, HL]) { bx(B, "matte", al - 0.2, al + 0.2, far - 0.15, far + 0.25, WALK_Y + 0.4, PL - 0.2, STEEL); bx(B, "matte", al - 0.36, al + 0.36, far - 0.31, far + 0.41, WALK_Y, WALK_Y + 0.4, CONC); }
        // windscreen along the back: steel below, glazed under the canopy
        for (const [a0, a1] of [[-HL, -1], [2, HL]]) { bx(B, 'matte', a0, a1, far - 0.06, far, PL, PL + 1.15, STEEL); bx(B, 'matte', a0, a1, far - 0.09, far + 0.03, PL + 1.15, PL + 1.21, EL_DARK); }
        const C = 15;
        for (const [a0, a1] of [[-C, -1], [2, C]]) { bx(B, 'glass', a0, a1, far - 0.04, far - 0.01, PL + 1.21, PL + 2.5, 0x9db4b8); bx(B, 'matte', a0, a1, far - 0.07, far + 0.01, PL + 2.5, PL + 2.9, STEEL); }
        for (let al = -C; al <= C + 0.01; al += 2.5) bx(B, 'matte', al - 0.06, al + 0.06, far - 0.1, far + 0.02, PL, PL + 2.9, STEEL);
        bx(B, 'matte', -C - 0.6, C + 0.6, 0.9, far + 0.5, PL + 2.9, PL + 3.0, 0x2f3b36);                   // canopy
        bx(B, 'matte', -C - 0.6, C + 0.6, 0.9, 0.96, PL + 2.72, PL + 2.9, STEEL);
        for (let al = -C; al <= C + 0.01; al += 5) { bx(B, 'matte', al - 0.07, al + 0.07, 1.0, far, PL + 2.76, PL + 2.9, STEEL); bx(G, 'glow', al + 1.2, al + 2.2, 3.0, 3.16, PL + 2.8, PL + 2.88, 0xfff3d6); }
        for (const al of [-10, 0, 10]) lamp(al, 3.2, PL + 2.6, PL, { radius: 9 });
        for (const al of [-11, 6, 12]) sign(al, far - 0.12, PL + 1.75, faceIn);
        for (const al of [-7, 9]) { bx(B, 'matte', al - 1.1, al + 1.1, far - 0.6, far - 0.18, PL + 0.42, PL + 0.48, WOOD); bx(B, 'matte', al - 1.1, al + 1.1, far - 0.22, far - 0.16, PL + 0.48, PL + 0.92, WOOD); for (const e of [-1, 1]) bx(B, 'matte', al + e - 0.04, al + e + 0.04, far - 0.58, far - 0.2, PL, PL + 0.42, EL_DARK); }
        for (const e of [-1, 1]) bx(B, 'matte', e * HL - 0.03, e * HL + 0.03, PLAT_NEAR + 0.5, far, PL, PL + 1.1, STEEL);    // end rails
        // the stair: a landing behind the platform, then sixty steps down to the sidewalk in two flights
        const D = PL - WALK_Y, rise = D / 60;
        bx(B, 'matte', -1, 2, far - 0.06, 7.86, PL - 0.14, PL, PLATC);
        bx(B, 'matte', -1.06, -1, far, 7.86, PL, PL + 1.1, STEEL); bx(B, 'matte', -1, 2, 7.8, 7.86, PL, PL + 1.1, STEEL); bx(B, 'matte', -1, 2, far, 5.8, PL - 0.5, PL - 0.14, STEEL);
        for (let i = 0; i < 60; i++) {
          const a0 = elStairAl(i), top = PL - rise * (i + 1);
          bx(B, 'matte', a0, a0 + 0.3, 5.86, 7.8, top - 0.05, top, 0x565d5a);
          for (const la of [5.8, 7.8]) { bx(B, 'matte', a0, a0 + 0.28, la, la + 0.06, top - 0.32, top + 0.02, STEEL); if (i % 4 === 0) bx(B, 'matte', a0, a0 + 0.05, la, la + 0.05, top, top + 1.0 + rise * 2, STEEL); bx(B, 'matte', a0, a0 + 0.29, la, la + 0.05, top + 0.95 + rise, top + 1.0 + rise, STEEL); }
        }
        const lm = elStairAl(30) + 0.28, ly = PL - rise * 31;
        bx(B, 'matte', lm, lm + 1.4, 5.8, 7.86, ly - 0.08, ly, 0x565d5a);
        for (const la of [5.8, 7.8]) bx(B, 'matte', lm, lm + 1.4, la, la + 0.05, ly + 0.95, ly + 1.0, STEEL);
        for (const [al, yy] of [[2.3, PL - 0.5], [lm + 0.7, ly - 0.1], [elStairAl(15), PL - rise * 16 - 0.3], [elStairAl(46), PL - rise * 47 - 0.3]]) for (const la of [5.9, 7.7]) bx(B, 'matte', al - 0.09, al + 0.09, la - 0.09, la + 0.09, WALK_Y, yy, STEEL);
        { const [x, z] = F.P(elStairAl(60) + 0.3, 6.83); signs.push([x, WALK_Y + 2.75, z, Math.atan2(F.tx, F.tz), 2.4, 0.41]); }
        for (const la of [5.83, 7.83]) bx(B, 'matte', elStairAl(60) + 0.22, elStairAl(60) + 0.32, la - 0.05, la + 0.05, WALK_Y, WALK_Y + 2.98, STEEL);
        bx(B, 'matte', elStairAl(60) + 0.24, elStairAl(60) + 0.3, 5.6, 8.06, WALK_Y + 2.52, WALK_Y + 2.98, 0x111214);
        lamp(elStairAl(60) + 1, 6.8, WALK_Y + 2.6, GY, { radius: 6, power: 0.7 });
      } else {
        // on the ground: a concrete platform, a fence along the back, a canopy over the middle, steps at each end
        const far = PLAT_FAR;
        bx(B, 'matte', -HL, HL, PLAT_NEAR, far, WALK_Y - 0.1, PL, PLATC);
        bx(B, 'matte', -HL, HL, PLAT_NEAR, PLAT_NEAR + 0.45, PL, PL + 0.012, YELLOW);
        bx(B, 'matte', -HL, HL, far - 0.05, far, PL, PL + 1.15, EL_GREEN);
        for (const e of [-1, 1]) for (let i = 0; i < 5; i++) bx(B, 'matte', e * (HL + i * 0.48), e * (HL + (i + 1) * 0.48), PLAT_NEAR + 0.4, far, WALK_Y - 0.1, PL - (PL - WALK_Y) * (i + 1) / 6, 0x9a978f);
        const C = 11;
        bx(B, 'matte', -C - 0.6, C + 0.6, 0.9, far + 0.4, PL + 2.9, PL + 3.0, 0x2f3b36);
        for (let al = -C; al <= C + 0.01; al += 5.5) { bx(B, 'matte', al - 0.07, al + 0.07, far - 0.14, far, PL, PL + 2.9, EL_GREEN); bx(B, 'matte', al - 0.07, al + 0.07, 1.0, far, PL + 2.76, PL + 2.9, EL_GREEN); bx(G, 'glow', al + 1.2, al + 2.2, 3.0, 3.16, PL + 2.8, PL + 2.88, 0xfff3d6); }
        for (const al of [-8, 8]) lamp(al, 3.2, PL + 2.6, PL, { radius: 9 });
        for (const al of [-8, 0, 8]) sign(al, far - 0.07, PL + 1.75, faceIn);
        for (const al of [-5, 5]) { bx(B, 'matte', al - 1.1, al + 1.1, far - 0.6, far - 0.18, PL + 0.42, PL + 0.48, WOOD); for (const e of [-1, 1]) bx(B, 'matte', al + e - 0.04, al + e + 0.04, far - 0.58, far - 0.2, PL, PL + 0.42, EL_DARK); }
      }
      const sm = boards(tex, signs);
      root.add(sm);
    }
  }
  const g1 = B.build(); g1.name = 'ny-subway'; root.add(g1);
  const g2 = U.build(); g2.name = 'ny-subway-under';
  const under = CityBatch.MATTE.clone(); under.emissive = new THREE.Color(0x3a3834); under.name = 'ny-under';
  g2.traverse((m) => { if (m.isMesh) { m.material = under; m.castShadow = false; } });
  root.add(g2);
  const g3 = G.build(); g3.name = 'ny-subway-lamps';
  const lit = new THREE.MeshBasicMaterial({ color: 0xfff1d2, toneMapped: false });
  g3.traverse((m) => { if (m.isMesh) { m.material = lit; m.castShadow = false; } });
  root.add(g3);
}
const GLOBE = new THREE.SphereGeometry(0.2, 12, 8);
