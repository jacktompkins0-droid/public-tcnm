// cota.js — Texas Speedway: the circuit at its real shape (about 1.8 times the real size), and along its
// main straight the pit lane and garages, the paddock behind them with the teams' motorhomes, race control, the
// podium, the main grandstand opposite, a footbridge over the track, and beyond the grandstand the fan zone (big
// screen, team stands, food trucks, a show car, a stage, and the shop with the "lights out" shirt).
// The race itself is cotarace.js; this draws it. Teams and drivers are made up.
// Everything along the straight is placed with cotalayout.js's measure: a along the straight, n across it.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { TrackTable } from './track.js';
import { addWalkable, addBlocker, heightAt } from './world.js';
import { PTS, at as A, trackY, yawAlong, shift } from './cotalayout.js';
import { createRace, TEAMS, TYRES, DRIVERS } from './cotarace.js';
import { createWeekend, fmtHour, RIDE_BUSY, MEET_BUSY } from './cotaweekend.js';
import { buildCircuitExtras } from './cotacircuit.js';
import { COTA_TEAM_STORES, COTA_STORES, COTA_AUTOGRAPHS, COTA_PRIZES, productBaker, makeOf } from './shop.js';
const NT = TEAMS.length, GPITCH = 480 / NT;      // the teams, and how much of the 480 m pit building each garage has
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';
import { buildCotaFans } from './cotafans.js';
import { buildExtraFanZones } from './cota-fanzone-extra.js';
import { buildTurn15Village } from './cota-turn15.js';
import { buildFerrariCooldown } from './cota-ferrari-cooldown.js';
import { buildPaddock3 } from './cota-paddock3.js';
import { buildAlpineSuite, alpinePeaksWeekend } from './cota-alpinesuite.js';
import { buildCotaPark } from './cotapark.js';
import { buildCotaPaddock, toAN, inPaddock } from './cotapaddock.js';
import { buildPaddockLife } from './cota-paddocklife.js';
import { GARAGE_DOORS, GARAGE_DOOR_W, GARAGE_DOOR_H } from './cotagarages.js';
import { buildCotaTrackside } from './cotatrackside.js';
import { buildMoreCota } from './cota-more.js';
import { buildCotaMonorail } from './cotamonorail.js';
import { buildCotaCooldowns } from './cota-cooldowns.js';
import { buildSponsorZones, visaGoldWeekend, addVisaGoldDecals } from './cota-sponsor-zones.js';
import { buildF1Car, breakF1Car, F1_WHEELS as WHEELS, f1WheelGeometry, f1StripeGeometry } from './gfx/f1car.js';
import { buildCotaSafety, MARSHAL_EXITS, BUS_GATES, EXIT_HALF } from './cotasafety.js';
import { buildCotaSupport, makeSupportRaces } from './cotasupport.js';
import { buildCota2026 } from './cota2026.js';
import { SUPPORT_PIT_BASE, SUPPORT_BAYS, SERIES } from './cotaseries.js';
import { buildCotaPitWalk, PIT_WALK_GATE, PIT_WALL_GAPS } from './cotapitwalk.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const _a = new THREE.Vector3(), _t = new THREE.Vector3();
const YAW = yawAlong(), YAW_N = [Math.cos(YAW), -Math.sin(YAW)];      // YAW_N: the +n direction (into the circuit)
const LAPS = 15;                // about 150 km (the owner's choice, 5 Dec 2026): about 48 real minutes, 9 AM to 6 PM game time
// the end of the TX Speedway rail line (main.js builds the line to it from the Utah main), where it was first drawn, moved with the circuit
const STATION = (() => { const [x, z] = shift(9492, -720); return { x, y: 18, z }; })();

function mesh(parts, mat = PART_MAT) { const m = new THREE.Mesh(mergeParts(parts), mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }

// the asphalt: a ribbon with a skirt down each edge, between two lateral offsets of the line
function ribbon(track, s0, s1, edge, step = 6, lift = 0.15) {
  const len = ((s1 - s0) % track.L + track.L) % track.L || track.L, n = Math.max(2, Math.round(len / step));
  const v = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = (s0 + len * i / n) % track.L;
    track.posAt(s, _a); track.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, rx = _t.z / l, rz = -_t.x / l, [e0, e1] = edge(s), yT = _a.y + lift, yB = yT - 3.2;
    v.push(_a.x + rx * e0, yT, _a.z + rz * e0, _a.x + rx * e1, yT, _a.z + rz * e1, _a.x + rx * e0, yB, _a.z + rz * e0, _a.x + rx * e1, yB, _a.z + rz * e1);
  }
  for (let i = 0; i < n; i++) { const a = i * 4, b = (i + 1) * 4; idx.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, b, a + 2, b + 2, a + 3, a + 1, b + 3, b + 3, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// a crowd: simple seated or standing figures merged into one mesh
function crowdParts(spots, rng, seated) {
  const parts = [], shirts = [0xd0021b, 0xf2c12e, 0x1e3a8a, 0xffffff, 0x16a34a, 0xff8000, 0x6b3fa0, 0x111111, 0x0ea5e9, 0xbf0a30];
  for (const [x, y, z, yaw] of spots) {
    const sh = shirts[Math.floor(rng() * shirts.length)], skin = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][Math.floor(rng() * 4)];
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (lx, ly, lz) => ({ x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, ry: yaw });
    if (seated) parts.push({ geo: B(0.46, 0.6, 0.3), color: sh, ...P(0, 0.75, 0) }, { geo: B(0.24, 0.26, 0.24), color: skin, ...P(0, 1.2, 0) }, { geo: B(0.42, 0.18, 0.5), color: 0x2b2f38, ...P(0, 0.42, 0.2) });
    else parts.push({ geo: B(0.46, 0.66, 0.28), color: sh, ...P(0, 1.18, 0) }, { geo: B(0.24, 0.26, 0.24), color: skin, ...P(0, 1.66, 0) }, { geo: B(0.42, 0.85, 0.24), color: [0x2b2f38, 0x3b4a6b, 0x6b5a48][Math.floor(rng() * 3)], ...P(0, 0.43, 0) });
  }
  return parts;
}

function signTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function signMesh(w, h, tex, x, y, z, yaw, lit = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = yaw; m.updateMatrix(); m.matrixAutoUpdate = false;
  return m;
}
function wordsTex(text, bg, fg, w = 1024, h = 160, font = 'bold 96px "Segoe UI", Verdana, sans-serif') {
  return signTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = parseInt(font.match(/(\d+)px/)[1], 10); while (g.measureText(text).width > w * 0.92 && size > 20) { size -= 4; g.font = font.replace(/\d+px/, size + 'px'); } g.fillText(text, w / 2, h / 2 + 4); });
}

export function buildCota(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const track = new TrackTable(PTS, 4096);
  const L = track.L;
  const S = (a) => ((a % L) + L) % L;                               // along the straight -> along the circuit (the start line is s = 0)
  const footprints = [];                                           // [a, n, halfA, halfN] of everything built beside the track, for the check
  // ---- the circuit: asphalt, kerbs, white lines, the start line and the grid ----
  { const m = new THREE.Mesh(ribbon(track, 0, L, () => [-16, 16]), new THREE.MeshLambertMaterial({ color: 0x2a2a30 })); m.receiveShadow = true; group.add(m); }
  {
    const parts = [];
    const cn = Math.floor(L / 14);
    for (let i = 0; i < cn; i += 2) {
      const s = i * 14;
      track.tanAt(s, _t); const t1x = _t.x, t1z = _t.z; track.tanAt(s + 14, _t);
      if (Math.abs(t1x * _t.z - t1z * _t.x) < 0.05) continue;
      track.posAt(s, _a); track.tanAt(s, _t);
      const yaw = Math.atan2(_t.x, _t.z), l = Math.hypot(_t.x, _t.z) || 1, rx = _t.z / l, rz = -_t.x / l;
      for (const side of [-17, 17]) parts.push({ geo: B(2.2, 0.25, 8), color: (i / 2) % 2 ? 0xd0021b : 0xf4f4f4, x: _a.x + rx * side, y: _a.y + 0.2, z: _a.z + rz * side, ry: yaw });
    }
    for (let s = 0; s < L; s += 8) { track.posAt(s, _a); track.tanAt(s, _t); const yaw = Math.atan2(_t.x, _t.z), l = Math.hypot(_t.x, _t.z) || 1, rx = _t.z / l, rz = -_t.x / l; for (const side of [-15.2, 15.2]) parts.push({ geo: B(0.35, 0.03, 8.1), color: 0xeeeeee, x: _a.x + rx * side, y: _a.y + 0.165, z: _a.z + rz * side, ry: yaw }); }
    // the start line, chequered, and the grid boxes
    for (let k = 0; k < 18; k++) for (const r of [0, 1]) { const [x2, z2] = A(-0.6 + r * 1.2, -15.75 + k * 1.75 + 0.875); parts.push({ geo: B(1.75, 0.03, 1.2), color: (k + r) % 2 ? 0x111111 : 0xffffff, x: x2, y: trackY(0) + 0.17, z: z2, ry: YAW }); }
    for (let slot = 0; slot < NT * 2; slot++) { const a = -(14 + slot * 8.5), lat = slot % 2 ? 3 : -3; const [x, z] = A(a + 2.6, lat); parts.push({ geo: B(2.4, 0.03, 0.3), color: 0xffffff, x, y: trackY(a) + 0.17, z, ry: YAW }); }
    group.add(mesh(parts));
  }

  // ---- the pit lane: asphalt from the track out to the garages, the pit wall, box marks ----
  const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53, box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
  {
    const lat = (s) => { const d = (a, b) => ((b - a) % L + L) % L, sm = (t) => t * t * (3 - 2 * t);
      if (d(PIT.in0, s) <= d(PIT.in0, PIT.in1)) return PIT.lane * sm(d(PIT.in0, s) / d(PIT.in0, PIT.in1));
      if (d(PIT.out0, s) <= d(PIT.out0, PIT.out1)) return PIT.lane * (1 - sm(d(PIT.out0, s) / d(PIT.out0, PIT.out1)));
      return PIT.lane; };
    const boxes = (s) => { const a = ((s - S(-480)) % L + L) % L; return a < 480 ? 17.3 : 4; };     // (in front of the garages the asphalt runs right up to the garage floor)
    { const m = new THREE.Mesh(ribbon(track, PIT.in0, PIT.out1, (s) => [14, Math.max(16.5, lat(s) + boxes(s))], 4, 0.14), new THREE.MeshLambertMaterial({ color: 0x34343b })); m.receiveShadow = true; group.add(m); }
    const wall = [];
    // (three 3 m openings for the pit walk, cotapitwalk.js; the wall is solid to walk into everywhere else)
    const pieces = [];
    for (let a = -560; a < 160; a += 10) { const g = PIT_WALL_GAPS.find((q) => q > a && q < a + 10); if (g == null) pieces.push([a, a + 10]); else pieces.push([a, g - 1.5], [g + 1.5, a + 10]); }
    for (const [p0, p1] of pieces) { const [x, z] = A((p0 + p1) / 2, 19.4); wall.push({ geo: B(0.55, 1.05, p1 - p0), color: 0xd9dadc, x, y: trackY(p0) + 0.525, z, ry: YAW }); }
    { let p0 = -560; for (const g of [...PIT_WALL_GAPS, 161.5]) { const p1 = g - 1.5, [x, z] = A((p0 + p1) / 2, 19.4); addBlocker(x, z, YAW, 0.3, (p1 - p0) / 2, trackY((p0 + p1) / 2) + 1.05); p0 = g + 1.5; } }
    for (let a = -560; a <= 160; a += 5) { if (PIT_WALL_GAPS.some((g) => Math.abs(a - g) < 1.7)) continue; const [x, z] = A(a, 19.4); wall.push({ geo: B(0.08, 0.5, 0.08), color: 0x777a80, x, y: trackY(a) + 1.3, z, ry: YAW }); }
    for (let a = -560; a < 160; a += 6) { const [x, z] = A(a + 3, PIT.lane + 3.6); wall.push({ geo: B(0.25, 0.03, 4), color: 0xffffff, x, y: trackY(a) + 0.16, z, ry: YAW }); }
    for (let t = 0; t < NT; t++) for (const m of [0, 1]) { const a = -480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9), col = TEAMS[t].c[0] === 0x161616 ? 0xffd400 : TEAMS[t].c[0]; for (const [da, dn, w, d] of [[0, 36.2, 6, 0.3], [-2.9, 33, 0.3, 6.4], [2.9, 33, 0.3, 6.4]]) { const [x, z] = A(a + da, dn); wall.push({ geo: B(d, 0.03, w), color: col, x, y: trackY(a) + 0.165, z, ry: YAW }); } }
    group.add(mesh(wall));
    const fence = new THREE.Mesh(new THREE.PlaneGeometry(720, 0.32), new THREE.MeshLambertMaterial({ color: 0xd5dbe3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    { const [x, z] = A(-200, 19.4); fence.position.set(x, trackY(-200) + 1.22, z); fence.rotation.y = YAW + Math.PI / 2; group.add(fence); }
  }

  // ---- the garages: one long building, a garage per team with two bays, a glass floor above ----
  const GN0 = 44, GN1 = 64, G0 = -480, G1 = 0;
  {
    const parts = [], yb = trackY(-240);
    const put = (a, n, geo, col, y) => { const [x, z] = A(a, n); parts.push({ geo, color: col, x, y: trackY(a) + y, z, ry: YAW }); };
    const len = G1 - G0, mid = (G0 + G1) / 2, nm = (GN0 + GN1) / 2;
    // floor, level with the pit lane so the cars drive in: one slab per garage at that garage's own height (the
    // straight climbs 0.8 m along the building; one slab for the lot stood half a metre proud at the west end)
    for (let t = 0; t < NT; t++) { const a = G0 + t * GPITCH + GPITCH / 2; put(a, nm, B(GN1 - GN0, 0.3, GPITCH), 0x8a8d93, 0.0); }
    // back wall, with two doorways into every garage from the paddock street (cotagarages.js builds what is inside)
    { const doors = []; for (let t = 0; t < NT; t++) for (const k of GARAGE_DOORS) doors.push(G0 + t * GPITCH + GPITCH / 2 + k);
      let a = G0; for (const d of [...doors, G1 + GARAGE_DOOR_W / 2]) { const e = d - GARAGE_DOOR_W / 2; if (e > a) { put((a + e) / 2, GN1, B(0.4, 11, e - a), 0xd5d8dc, 5.5); const [x, z] = A((a + e) / 2, GN1); addBlocker(x, z, YAW, 0.4, (e - a) / 2, yb + 11); }
        if (d <= G1) put(d, GN1, B(0.4, 11 - GARAGE_DOOR_H, GARAGE_DOOR_W), 0xd5d8dc, GARAGE_DOOR_H + (11 - GARAGE_DOOR_H) / 2); a = d + GARAGE_DOOR_W / 2; } }
    for (const a of [G0, G1]) put(a, nm, B(GN1 - GN0, 11, 0.4), 0xd5d8dc, 5.5);
    put(mid, nm, B(GN1 - GN0 + 1.5, 0.5, len + 1), 0xc4c7cc, 5.4);              // between the floors
    put(mid, nm - 1.5, B(GN1 - GN0 + 5, 0.6, len + 4), 0x2b2d31, 11.2);         // roof
    for (let t = 0; t < NT; t++) {
      const a0 = G0 + t * GPITCH, H2 = GPITCH / 2, c1 = TEAMS[t].c[0], c2 = TEAMS[t].c[1];
      put(a0 + 0.2, nm, B(GN1 - GN0, 5.4, 0.4), 0xd5d8dc, 2.7);
      if (t > 0) { const [x, z] = A(a0 + 0.2, nm); addBlocker(x, z, YAW, (GN1 - GN0) / 2 - 0.2, 0.25, trackY(a0) + 5.4); }   // (the wall between two garages)
      put(a0 + H2, GN0 - 0.2, B(0.3, 0.9, GPITCH - 0.8), c1, 4.9);
      put(a0 + H2, GN0 + 0.2, B(0.15, 2.6, GPITCH - 1), 0x9fc6e8, 8.2);
      put(a0 + H2, GN0 - 0.1, B(0.2, 0.25, GPITCH - 0.8), c2, 6.9);
    }
    for (let a = G0; a <= G1; a += 6) put(a, GN0 + 0.1, B(0.35, 2.8, 0.25), 0xd5d8dc, 8.2);
    group.add(mesh(parts));
    for (let t = 0; t < NT; t++) {
      const a = G0 + t * GPITCH + GPITCH / 2, [x, z] = A(a, GN0 - 0.4), light = TEAMS[t].c[0] === 0xf4f4f4 || TEAMS[t].c[0] === 0xbfc5cc;
      group.add(signMesh(30, 0.8, wordsTex(TEAMS[t].name.toUpperCase() + ' · ' + TEAMS[t].car, hex(TEAMS[t].c[0]), light ? '#111' : '#fff', 1024, 64, 'bold 46px "Segoe UI", Verdana, sans-serif'), x, trackY(a) + 4.9, z, YAW - Math.PI / 2));
    }
    { const [x, z] = A(-240, GN0 - 1.6); group.add(signMesh(60, 3.4, wordsTex('CIRCUIT OF THE AMERICAS', '#c8102e', '#ffffff', 1024, 60, 'bold 44px "Segoe UI", Verdana, sans-serif'), x, yb + 13.2, z, YAW - Math.PI / 2)); }
    for (const a of [G0, G1]) { const [x, z] = A(a, nm); addBlocker(x, z, YAW, (GN1 - GN0) / 2, 0.3, yb + 11); }
    footprints.push([mid, nm, len / 2, (GN1 - GN0) / 2]);
  }
  // ---- race control: a tower at the end of the garages ----
  {
    const parts = [], a = 30, n = 52, y0 = trackY(a);
    const [x, z] = A(a, n);
    parts.push({ geo: B(9, 22, 9), color: 0xdcdfe3, x, y: y0 + 11, z, ry: YAW }, { geo: B(13, 4, 13), color: 0x8fb8dc, x, y: y0 + 24, z, ry: YAW }, { geo: B(14, 0.6, 14), color: 0x2b2d31, x, y: y0 + 26.3, z, ry: YAW }, { geo: B(0.3, 6, 0.3), color: 0x777a80, x, y: y0 + 29.6, z, ry: YAW });
    group.add(mesh(parts));
    const [sx, sz] = A(a, n - 4.6);
    group.add(signMesh(8, 1.2, wordsTex('RACE CONTROL', '#16181c', '#ffffff', 512, 80, 'bold 50px "Segoe UI", Verdana, sans-serif'), sx, y0 + 19.5, sz, YAW - Math.PI / 2));
    addBlocker(x, z, YAW, 4.5, 4.5, y0 + 26);
    footprints.push([a, n, 6.5, 6.5]);
  }
  // ---- the start gantry over the track: five pairs of red lights ----
  const lamps = [];
  {
    const parts = [], a = 6, y0 = trackY(a);
    for (const n of [-18.5, 18.2]) { const [x, z] = A(a, n); parts.push({ geo: B(0.6, 8.6, 0.6), color: 0x2b2d31, x, y: y0 + 4.3, z, ry: YAW }); }
    { const [x, z] = A(a, 0); parts.push({ geo: B(37, 1.4, 0.9), color: 0x1a1b1e, x, y: y0 + 8.2, z, ry: YAW }); }
    group.add(mesh(parts));
    const off = new THREE.MeshBasicMaterial({ color: 0x2a0606 }), on = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
    for (let k = 0; k < 5; k++) {
      const pair = [];
      for (const dy of [0.32, -0.32]) { const [x, z] = A(a - 0.48, -4 + k * 2); const m = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), off); m.position.set(x, y0 + 8.2 + dy, z); m.rotation.y = YAW + Math.PI; group.add(m); pair.push(m); }
      lamps.push(pair);
    }
    lamps.mats = { off, on };
  }

  // ---- the paddock behind the garages: a wide street, the motorhomes, flags, the podium ----
  {
    const parts = [];
    // (the street's paving follows the straight's climb: cotagarages.js lays it, slabs and joints and all)
    for (let t = 0; t < NT; t++) {
      const a = -480 + GPITCH / 2 + t * GPITCH, c1 = TEAMS[t].c[0], c2 = TEAMS[t].c[1], y0 = trackY(a), n = 101;
      const P = (da, dn, w, h, d, col, y) => { const [px, pz] = A(a + da, n + dn); parts.push({ geo: B(w, h, d), color: col, x: px, y: y0 + y, z: pz, ry: YAW }); };
      // (the motorhome itself, walk-in with its strategy room, is built by cotapaddock.js on this same spot)
      P(0, -15, 8, 0.1, 10, c1, 0.06);
      for (const da of [-12, 12]) { P(da, -16, 0.15, 7, 0.15, 0xdddddd, 3.5); P(da + 0.7, -16, 1.2, 2.4, 0.04, c1, 5.6); }
    }
    { const a = 60, y0 = trackY(a);
      for (const [da, h] of [[0, 1.6], [-3, 1.1], [3, 0.7]]) { const [px, pz] = A(a + da, 76); parts.push({ geo: B(3, h, 3), color: 0xf4f4f4, x: px, y: y0 + h / 2, z: pz, ry: YAW }); addWalkable(px, pz, YAW, 1.5, 1.5, y0 + h); }
      const [bx, bz] = A(a, 79); parts.push({ geo: B(0.4, 4, 14), color: 0x1b2a6b, x: bx, y: y0 + 2, z: bz, ry: YAW }); footprints.push([a, 77, 7, 3]); }
    group.add(mesh(parts));
    const [px, pz] = A(60, 78.7); group.add(signMesh(12, 1.4, wordsTex('PODIUM', '#1b2a6b', '#f2c12e', 512, 70, 'bold 50px "Segoe UI", Verdana, sans-serif'), px, trackY(60) + 3.2, pz, YAW - Math.PI / 2));
  }
  // ---- the main grandstand, opposite the garages ----
  let mainStand = null;
  {
    const parts = [], spots = [], rng = mulberry32(2026), a0 = -440, a1 = 20, len = a1 - a0, mid = (a0 + a1) / 2, y0 = trackY(mid);
    for (let r = 0; r < 12; r++) {
      const n = -32 - r * 2.4, y = 0.6 + r * 1.05, [x, z] = A(mid, n), [fx, fz] = A(mid, n + 1.05);
      parts.push({ geo: B(2.4, 0.5, len), color: r % 2 ? 0x8d939c : 0x7a818b, x, y: y0 + y, z, ry: YAW });
      parts.push({ geo: B(0.25, 0.5, len), color: [0xc8102e, 0xf4f4f4, 0x1b2a6b][r % 3], x: fx, y: y0 + y + 0.45, z: fz, ry: YAW });
      addWalkable(x, z, YAW, 1.2, len / 2, y0 + y + 0.25);
      for (let k = 0; k < 70; k++) { const aa = a0 + 3 + rng() * (len - 6); if (rng() < 0.35) continue; const [px, pz] = A(aa, n - 0.3); spots.push([px, y0 + y + 0.1, pz, YAW - Math.PI / 2]); }
    }
    { const [x, z] = A(mid, -46); parts.push({ geo: B(22, 0.6, len + 6), color: 0xe6e6e6, x, y: y0 + 20, z, ry: YAW }); }
    for (let aa = a0; aa <= a1; aa += 40) { const [x, z] = A(aa, -58); parts.push({ geo: B(0.8, 20, 0.8), color: 0xbfc3c8, x, y: y0 + 10, z, ry: YAW }); }
    { const [x, z] = A(mid, -59); parts.push({ geo: B(0.4, 13, len), color: 0x5a5f66, x, y: y0 + 6.5, z, ry: YAW }); addBlocker(x, z, YAW, 0.3, len / 2, y0 + 13); }
    for (const aa of [a0 - 3, a1 + 3]) for (let k = 0; k < 12; k++) { const n = -58.5 + k * 2.4, y = 0.6 + (11 - k) * 1.05, [x, z] = A(aa, n); parts.push({ geo: B(2.4, 0.4, 4), color: 0x9aa0a8, x, y: y0 + y, z, ry: YAW }); addWalkable(x, z, YAW, 1.2, 2, y0 + y + 0.2); }
    parts.push(...crowdParts(spots, rng, true));
    group.add(mesh(parts));
    { const [x0, z0] = A(mid, 0); mainStand = { x0, z0, al: [Math.sin(YAW), Math.cos(YAW)], out: [-Math.cos(YAW), Math.sin(YAW)], len, yaw: YAW + Math.PI / 2, rows: Array.from({ length: 12 }, (_, r) => ({ w: 32 + r * 2.4, top: y0 + 0.85 + r * 1.05 })) }; }
    const [sx, sz] = A(mid, -31.0); group.add(signMesh(120, 1.0, wordsTex('MAIN GRANDSTAND', '#c8102e', '#ffffff', 2048, 40, 'bold 30px "Segoe UI", Verdana, sans-serif'), sx, y0 + 0.5, sz, YAW + Math.PI / 2));
    footprints.push([mid, -46, len / 2 + 5, 14]);
  }

  // ---- round the lap (cotacircuit.js): fences, footbridges, more grandstands, the Observation Tower ----
  const extras = buildCircuitExtras(group, { track, pit: PIT, A, trackY, YAW, crowdParts, mainStand, garage: { a0: G0, a1: G1 },
    pit2: SUPPORT_PIT_BASE, garage2: { s0: SUPPORT_PIT_BASE.g0, s1: SUPPORT_BAYS.g1 },        // the support pit lane and garages on the back straight (cotasupport.js)
    tower: { a: 80, n: -175, face: Math.atan2(YAW_N[0], YAW_N[1]) },
    fenceGaps: [{ side: -1, a0: PIT_WALK_GATE.a0, a1: PIT_WALK_GATE.a1, id: 'pitwalk' },       // the pit walk gate by the start line
      ...[...MARSHAL_EXITS, ...BUS_GATES].map((e) => ({ side: e.side, a0: e.s - (e.half || EXIT_HALF), a1: e.s + (e.half || EXIT_HALF), id: e.id }))] });   // the marshals' and the shuttle bus's gates (cotasafety.js)
  extras.footbridge(96, 38, 46, 'PADDOCK  ·  CIRCUIT OF THE AMERICAS');      // the main one: grandstand side to the paddock
  for (const s of [1320, 3660, 5750, 8240]) extras.footbridge(s, 37, 37);
  extras.footbridge(5050, 48, 37, 'SUPPORT PADDOCK  ·  GT3  ·  LE MANS');       // (over the support pit lane too: its outside stairs land past the pit fence)
  extras.grandstand('TURN 1 GRANDSTAND', 560, 0, 120, 24);
  extras.grandstand('TURN 12 GRANDSTAND', 6560, 0, 100, 18);
  extras.grandstand('TURN 15 GRANDSTAND', 7650, 0, 90, 16);
  extras.grandstand('BACK STRAIGHT GRANDSTAND', 4700, 0, 110, 14);

  // ---- the fan zone, beyond the grandstand toward the station ----
  // what there is to do in the fan zone (main.js offers the nearest with E): the stalls' things and tills, and the games
  const amenities = [], labels = { item: null, till: null };
  const games = {
    // a signed photo of a driver you do not have yet (ctx.owns), until you have all 22
    autograph(ctx) { const left = COTA_AUTOGRAPHS.filter((p) => !ctx.owns(p.id)); if (!left.length) { ctx.toast('🖊️ You have all 22 signed photos. The whole grid!', 5000); return; }
      const p = left[Math.floor(Math.random() * left.length)]; ctx.give(p.id); ctx.toast(`🖊️ ${p.name.replace('Signed Photo · ', '')} signed a photo for you! (${23 - left.length} of 22)`, 5000); },
    // four presses, one a wheel; the clock runs from the first to the fourth
    pitstop(ctx) { const g = games._pit || (games._pit = { k: 0, t0: 0, best: Infinity }), now = performance.now();
      if (g.k === 0 || now - g.last > 4000) { g.k = 1; g.t0 = now; g.last = now; ctx.toast('🔧 Front left on! Three to go: press E, E, E!', 2500); return; }
      g.k++; g.last = now;
      if (g.k < 4) { ctx.toast(['', '', '🔧 Front right on!', '🔧 Rear left on!'][g.k], 1500); return; }
      const sec = (now - g.t0) / 1000; g.k = 0; const win = sec < 2.5, first = win && !g.won; if (win) g.won = true; g.best = Math.min(g.best, sec);
      if (win) ctx.addCoins(10); if (first) ctx.give(COTA_PRIZES[0].id);
      ctx.toast(win ? `🏁 ${sec.toFixed(2)} seconds: a real pit stop! +10 🪙${first ? ' and a pair of Pit Crew Gloves' : ''}` : `🔧 ${sec.toFixed(2)} seconds. The crews do it in under 2.5: try again.`, 6000); },
    // five lights come on, then go out after a wait nobody can guess: press when they do
    lights(ctx) { const g = games._lt || (games._lt = { state: 'idle' }), now = performance.now();
      if (g.state === 'idle' || (g.state !== 'idle' && now - g.t0 > 12000)) { g.state = 'on'; g.t0 = now; g.out = now + 2600 + Math.random() * 3200; ctx.toast('🔴🔴🔴🔴🔴 Lights on… wait for them to go out, then press E!', 2200);
        clearTimeout(g.timer); g.timer = setTimeout(() => { if (g.state === 'on') { g.state = 'go'; g.out = performance.now(); ctx.toast('⚫⚫⚫⚫⚫ LIGHTS OUT!', 1500); } }, g.out - now); return; }
      if (g.state === 'on') { g.state = 'idle'; clearTimeout(g.timer); ctx.toast('🚩 Jump start! Wait for the lights to go out. Press E to try again.', 4000); return; }
      const ms = Math.round(now - g.out); g.state = 'idle'; const win = ms < 450, first = win && !g.won; if (win) g.won = true;
      if (win) ctx.addCoins(10); if (first) ctx.give(COTA_PRIZES[1].id);
      ctx.toast(win ? `🏁 ${ms} ms off the line! +10 🪙${first ? ' and the Lights Out Medal' : ''}` : `🚦 ${ms} ms. A driver takes about 200: press E to go again.`, 6000); },
  };
  const FZ = { a0: 135, a1: 480, n0: -232, n1: -92 };
  const shop = { a: 300, n: -205 };
  let screen = null;
  {
    const parts = [], rng = mulberry32(77), spots = [];
    const aM = (FZ.a0 + FZ.a1) / 2, nM = (FZ.n0 + FZ.n1) / 2, y = (a) => trackY(a);
    const P = (a, n, w, h, d, col, yy) => { const [x, z] = A(a, n); parts.push({ geo: B(w, h, d), color: col, x, y: y(a) + yy, z, ry: YAW }); };
    // ---- stalls ----
    // A stall is a counter with things on it that you can buy (shop.js: E at a thing puts it in your cart, E at the
    // till end pays). o: { a, n: its middle, f: which way it faces (+1 toward the track), axis: 'a' (the counter
    // runs along the straight) or 'n', len, def: the store, roof + wall: colours of a roofed booth, or table: how far
    // in front of a tent or truck the table stands }. Everything is at the plaza's one level, and the walls and
    // counters are blockers only: nothing here is a floor, so there is nothing to fall through or get lifted onto.
    const Y0 = y(aM), fzDetail = new THREE.Group(); group.add(fzDetail); const baker = productBaker(fzDetail);
    const hex = (c) => '#' + c.toString(16).padStart(6, '0');
    const frame = (o) => { const ax = o.axis === 'n'; return { ax, pt: (s2, t) => (ax ? [o.a + o.f * t, o.n + s2] : [o.a + s2, o.n + o.f * t]), yawF: ax ? (o.f > 0 ? YAW : YAW + Math.PI) : YAW + o.f * Math.PI / 2 }; };
    // a box given along the counter (s2), out to the front (t), its length, depth, height and where its bottom is
    const SB = (fr, s2, t, len, dep, h, col, y0 = 0) => { const [a, n] = fr.pt(s2, t), [x, z] = A(a, n); parts.push({ geo: fr.ax ? B(len, h, dep) : B(dep, h, len), color: col, x, y: Y0 + y0 + h / 2, z, ry: YAW }); };
    const SBlock = (fr, s2, t, len, dep, top) => { const [a, n] = fr.pt(s2, t), [x, z] = A(a, n); if (fr.ax) addBlocker(x, z, YAW, len / 2, dep / 2, Y0 + top); else addBlocker(x, z, YAW, dep / 2, len / 2, Y0 + top); };
    const faceYaw = (fr) => { const [x0, z0] = A(...fr.pt(0, 0)), [x1, z1] = A(...fr.pt(0, 1)); return Math.atan2(x1 - x0, z1 - z0); };
    const SSign = (fr, text, bg, fg, w, h, s2, t, yy, px = 512) => { const [x, z] = A(...fr.pt(s2, t)); fzDetail.add(signMesh(w, h, wordsTex(text, bg, fg, px, Math.round(px * h / w), `bold ${Math.round(px * h / w * 0.62)}px "Segoe UI", Verdana, sans-serif`), x, Y0 + yy, z, fr.yawF, true)); };
    function stall(o) {
      const fr = frame(o), { len, def } = o, fy = faceYaw(fr), tb = o.table;          // tb: a bare table this far out; otherwise a roofed booth
      const ct = tb ?? 2.0;                                                           // the counter's distance out from the middle
      if (!tb) {
        footprints.push([o.a, o.n, len / 2 + 0.5, 3.4]);
        SB(fr, 0, -2.1, len, 0.3, 3.2, o.wall); SBlock(fr, 0, -2.1, len, 0.3, 3.4);                                   // back wall
        for (const sd of [-1, 1]) { SB(fr, sd * (len / 2 - 0.15), 0, 0.3, 4.2, 3.2, o.wall); SBlock(fr, sd * (len / 2 - 0.15), -0.1, 0.3, 4.0, 3.4); }
        SB(fr, 0, 0.3, len + 0.8, 5.8, 0.3, o.roof, 3.2);                                                              // roof, out over the counter
        SB(fr, 0, -1.9, len - 0.8, 0.12, 2.0, 0xf4f4f4, 0.9);                                                          // a light panel on the back wall
        for (let k = 0; k < 5; k++) SB(fr, -len / 2 + 1.4 + k * (len - 2.8) / 4, -1.8, 1.1, 0.08, 1.3, k % 2 ? def.col : (def.col === 0xf4f4f4 ? 0x17181b : 0xf4f4f4), 1.3);   // shirts hung up behind
        SSign(fr, def.name, hex(def.col), def.fg, Math.min(len - 0.6, def.name.length * 0.42 + 1.2), 0.8, 0, 3.22, 2.85, 1024);
        if (o.big) { for (const sd of [-1, 1]) SB(fr, sd * (len / 2 - 1), 0, 0.3, 0.3, 4.6, 0x2b2d31, 3.5); SB(fr, 0, 0, len, 0.3, 3.0, 0xc8102e, 6.3); SSign(fr, o.big, '#c8102e', '#ffffff', len - 0.6, 2.4, 0, 0.17, 7.8, 1024); SSign(fr, o.big, '#c8102e', '#ffffff', len - 0.6, 2.4, 0, -0.17, 7.8, 1024); fzDetail.children[fzDetail.children.length - 1].rotation.y += Math.PI; }
        spots.push([...(([x, z]) => [x, Y0 + 0.05, z])(A(...fr.pt(len / 2 - 2.2, 0.6))), fy]);                          // someone serving
      } else SSign(fr, def.name, hex(def.col), def.fg, Math.min(len, def.name.length * 0.42 + 1.2), 0.8, 0, o.signAt ?? 5.06, o.signY ?? 1.75, 1024);
      SB(fr, 0, ct, len - 0.6, 0.75, 0.95, 0xf4f2ee); SB(fr, 0, ct, len - 0.55, 0.8, 0.05, 0x2b2f36, 0.95); SB(fr, 0, ct + 0.39, len - 0.6, 0.04, 0.5, def.col, 0.25);
      SBlock(fr, 0, ct, len - 0.6, 0.75, 1.25);
      footprints.push(fr.ax ? [o.a + o.f * ct / 2, o.n, Math.abs(ct) / 2 + 1, len / 2] : [o.a, o.n + o.f * ct / 2, len / 2, Math.abs(ct) / 2 + 1]);
      // the things, along the counter, and the till at its far end
      const s0 = -len / 2 + 0.8, s1 = len / 2 - 2.0, n = def.items.length, pitch = Math.min(1.25, (s1 - s0) / n);
      const [wx, wz] = A(...fr.pt(0, ct + 2)), where = { def, x: wx, z: wz, r: len / 2 + 9 }, st = { def };
      def.items.forEach((item, i) => {
        const s2 = s0 + (i + 0.5) * pitch, [x, z] = A(...fr.pt(s2, ct)), [bx, bz] = A(...fr.pt(s2, ct + 1.05));
        baker.show(makeOf(item)(), x, Y0 + 1.0, z, fy + (item.look === 'f1' || item.look === 'car' ? Math.PI / 2 : 0), item.look === 'f1' ? 1.5 : 1.25);
        amenities.push({ x: bx, z: bz, r: 0.95, kind: 'shopitem', item, store: st, get label() { return labels.item ? labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (ctx) => ctx.shop.add(item, def, where) });
      });
      { const s2 = len / 2 - 1.1, [x, z] = A(...fr.pt(s2, ct)), [bx, bz] = A(...fr.pt(s2, ct + 1.05));
        SB(fr, s2, ct - 0.05, 0.36, 0.3, 0.26, 0x23262a, 1.0); const [ax2, az2] = A(...fr.pt(s2 + 0.45, ct + 0.1)); parts.push({ geo: new THREE.SphereGeometry(0.075, 14, 10), color: 0xc8ccd0, x: ax2, y: Y0 + 1.09, z: az2 });
        amenities.push({ x: bx, z: bz, r: 1.5, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(def) : `🧾 Press E — pay at ${def.name}`; }, use: (ctx) => ctx.shop.checkout(def, where) }); }
    }
    // a tent with a game or a give-away: a sign on the tent, a table with some things on show, and one prompt
    function booth(a, n, f, name, bg, fg, act, showItems) {
      const o = { a, n, f, len: 8 }, fr = frame(o), fy = faceYaw(fr);
      SSign(fr, name, bg, fg, Math.min(8.6, name.length * 0.46 + 1.2), 0.9, 0, 5.06, 1.8, 1024);
      SB(fr, 0, 6.3, 6, 0.75, 0.95, 0xf4f2ee); SB(fr, 0, 6.3, 6.05, 0.8, 0.05, 0x2b2f36, 0.95); SBlock(fr, 0, 6.3, 6, 0.75, 1.25);
      footprints.push([a, n + f * 3.2, 4, 4.5]);
      showItems.forEach((item, i) => { const [x, z] = A(...fr.pt(-2 + i * (4 / Math.max(1, showItems.length - 1 || 1)), 6.3)); baker.show(makeOf(item)(), x, Y0 + 1.0, z, fy, 1.3); });
      const [x, z] = A(...fr.pt(0, 7.5)); amenities.push({ x, z, r: 2.6, kind: act.kind, label: act.label, use: (ctx) => games[act.kind](ctx) });
    }
    P(aM, nM, FZ.n1 - FZ.n0, 0.06, FZ.a1 - FZ.a0, 0xb3ab9b, 0.03);
    for (let a = FZ.a0 + 10; a < FZ.a1; a += 20) P(a, nM, FZ.n1 - FZ.n0, 0.065, 0.4, 0x9c9586, 0.035);
    for (const n of [FZ.n0, FZ.n1]) P(aM, n, 1.2, 0.08, FZ.a1 - FZ.a0, 0xc8102e, 0.05);
    for (const [a, n] of [[170, -112], [250, -112], [350, -112], [430, -112], [170, -230], [430, -230]]) P(a, n, 8, 0.25, 14, 0x4d7a3a, 0.12);
    // the big screen on its frame, facing into the plaza
    { const a = 300, n = -96; P(a, n, 1.2, 3, 26, 0x2b2d31, 1.5); for (const da of [-12, 12]) P(a + da, n, 0.8, 18, 0.8, 0x2b2d31, 9); P(a, n, 1.0, 15, 26, 0x16181c, 10.5);
      const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const [sx, sz] = A(a, n - 0.55); group.add(signMesh(24, 13.5, tex, sx, y(a) + 10.5, sz, YAW - Math.PI / 2, true));
      screen = { canvas: c, tex }; footprints.push([a, n, 14, 1.5]); }
    // the stage, with a truss and speakers
    { const a = 455, n = -165; P(a, n, 16, 1.4, 30, 0x2b2d31, 0.7); for (const dn of [-14, 14]) for (const da of [-7, 7]) P(a + da, n + dn, 0.5, 9, 0.5, 0x9aa0a8, 4.5); for (const da of [-7, 7]) P(a + da, n, 0.5, 0.5, 28, 0x9aa0a8, 9); P(a + 7.5, n, 0.3, 7, 28, 0x1b2a6b, 5); for (const dn of [-13, 13]) P(a - 4, n + dn, 2, 4, 2, 0x111111, 3.4); footprints.push([a, n, 9, 15]); }
    // a stand per team in its colours, two rows facing a walk between them
    for (let t = 0; t < NT; t++) {
      const a = 150 + (t % 6) * 22, n = t < 6 ? -132 : -170, c1 = TEAMS[t].c[0], c2 = TEAMS[t].c[1], f = t < 6 ? -1 : 1;
      stall({ a, n, f, len: 9, def: COTA_TEAM_STORES[t], roof: c2, wall: c1 });
      footprints.push([a, n, 4.5, 4.5]);
      for (let k = 0; k < 3; k++) { const [px, pz] = A(a - 2 + k * 2, n + f * 6); spots.push([px, y(a) + 0.05, pz, YAW + (f > 0 ? Math.PI : 0) + Math.PI / 2 * 0]); }
    }
    for (const [a, n, col] of [[380, -132, 0xf2c12e], [405, -132, 0x0ea5e9], [380, -205, 0xe8322b], [405, -205, 0x16a34a]]) { P(a, n, 7, 3.2, 3, col, 1.9); P(a, n, 7.1, 0.6, 3.1, 0xf4f4f4, 3.8); for (const da of [-2.4, 2.4]) P(a + da, n, 0.7, 0.7, 3.1, 0x111111, 0.35); footprints.push([a, n, 4, 2]); }
    for (let k = 0; k < 12; k++) { const a = 340 + (k % 4) * 12, n = -150 - Math.floor(k / 4) * 12; P(a, n, 2.6, 0.08, 1.6, 0x8a6a48, 0.75); P(a, n, 2.6, 0.08, 0.5, 0x8a6a48, 0.45); P(a, n, 0.12, 2.4, 0.12, 0xdddddd, 1.6); P(a, n, 3.2, 0.12, 3.2, k % 2 ? 0xc8102e : 0xf4f4f4, 2.8); }
    for (let k = 0; k < 20; k++) { const a = FZ.a0 + 6 + k * 18.5; P(a, FZ.n1 - 2, 0.15, 8, 0.15, 0xdddddd, 4); P(a + 0.7, FZ.n1 - 2, 1.3, 1.6, 0.04, TEAMS[k % NT].c[k % 2 ? 1 : 0], 7.1); }
    // white marquees with peaked roofs, trees round the edge, poles with strings of lights
    for (const [a, n] of [[175, -205], [205, -205], [235, -222], [330, -222], [440, -120], [440, -210]]) {
      P(a, n, 10, 2.6, 10, 0xf4f4f4, 1.3);
      const [x, z] = A(a, n); parts.push({ geo: new THREE.ConeGeometry(7.6, 3.2, 4), color: 0xffffff, x, y: y(a) + 4.2, z, ry: YAW + Math.PI / 4 });
      footprints.push([a, n, 5.5, 5.5]);
    }
    // what the tents and trucks are for: a table of things to buy in front of four tents, a game at two, food at the trucks
    stall({ a: 175, n: -205, f: 1, len: 8, def: COTA_STORES.diecast, table: 6.3 });
    stall({ a: 440, n: -120, f: -1, len: 8, def: COTA_STORES.souvenirs, table: 6.3 });
    stall({ a: 440, n: -210, f: 1, len: 8, def: COTA_STORES.trophies, table: 6.3 });
    [[380, -132], [405, -132], [380, -205], [405, -205]].forEach(([a, n], k) => stall({ a, n, f: -1, axis: 'n', len: 4, def: COTA_STORES.food[k], table: 2.5, signY: 2.2, signAt: 1.58 }));
    booth(205, -205, 1, 'AUTOGRAPH TENT', '#1d2738', '#ffd23b', { kind: 'autograph', label: '🖊️ Press E — ask for a signed photo (free: collect all 22 drivers)' }, COTA_AUTOGRAPHS.slice(0, 6));
    booth(235, -222, 1, 'PIT STOP CHALLENGE', '#c8102e', '#ffffff', { kind: 'pitstop', label: '🔧 Press E — Pit Stop Challenge: press E four times, one for each wheel, as fast as you can' }, [COTA_STORES.souvenirs.items[1], COTA_STORES.souvenirs.items[2], COTA_STORES.souvenirs.items[3], COTA_STORES.souvenirs.items[1]]);
    booth(330, -222, 1, 'REACTION LIGHTS', '#17181b', '#ff3b30', { kind: 'lights', label: '🚦 Press E — Reaction Lights: press E again the moment the lights go out' }, [COTA_PRIZES[1]]);
    // the shop: hats on the long counter, shirts next door, under the tallest sign in the fan zone
    stall({ a: shop.a, n: shop.n, f: 1, len: 13, def: COTA_STORES.hats, roof: 0xc8102e, wall: 0x16181c, big: 'SHIRTS & HATS' });
    stall({ a: shop.a + 14.5, n: shop.n, f: 1, len: 9.5, def: COTA_STORES.shirts, roof: 0xc8102e, wall: 0x16181c });
    for (let a = FZ.a0 + 4; a < FZ.a1; a += 14) for (const n of [FZ.n0 + 3, FZ.n1 - 6]) { if (Math.abs(a - 300) < 16 && n > -100) continue; const [x, z] = A(a, n); parts.push({ geo: new THREE.CylinderGeometry(0.18, 0.25, 2.4, 6), color: 0x6b4f35, x, y: y(a) + 1.2, z }, { geo: new THREE.IcosahedronGeometry(2.2, 0), color: [0x3f6b34, 0x4a7a3c, 0x557f3f][Math.floor(rng() * 3)], x, y: y(a) + 3.6, z }); }
    for (let a = FZ.a0 + 20; a < FZ.a1 - 10; a += 30) for (const n of [-140, -184]) { P(a, n, 0.12, 6, 0.12, 0x444444, 3); }
    // what you can stand on and what is solid: the paved plaza itself, the stage, and every stand, shop, food
    // truck and marquee (walls you cannot walk through, a roof you can stand on if you get up there)
    { const [x, z] = A(aM, nM); addWalkable(x, z, YAW, (FZ.n1 - FZ.n0) / 2, (FZ.a1 - FZ.a0) / 2, y(aM) + 0.06); }
    const solid = (a, n, w, d, top) => { const [x, z] = A(a, n); addBlocker(x, z, YAW, w / 2, d / 2, y(a) + top); addWalkable(x, z, YAW, w / 2, d / 2, y(a) + top); };
    { const [x, z] = A(455, -165); addWalkable(x, z, YAW, 8, 15, y(455) + 1.4); }                              // the stage: step up onto it
    for (const [a, n] of [[380, -132], [405, -132], [380, -205], [405, -205]]) solid(a, n, 7.1, 3.1, 4.1);
    for (const [a, n] of [[175, -205], [205, -205], [235, -222], [330, -222], [440, -120], [440, -210]]) solid(a, n, 10, 10, 2.6);
    { const [x, z] = A(300, -96); addBlocker(x, z, YAW, 0.6, 13, y(300) + 18); }                               // the big screen
    for (let k = 0; k < 16; k++) { const a = FZ.a0 + 18 + rng() * (FZ.a1 - FZ.a0 - 36), n = FZ.n0 + 10 + rng() * (FZ.n1 - FZ.n0 - 20); P(a, n, 0.6, 0.9, 0.6, 0x2e6b3a, 0.45); }
    for (let k = 0; k < 360; k++) { const a = FZ.a0 + 10 + rng() * (FZ.a1 - FZ.a0 - 20), n = FZ.n0 + 8 + rng() * (FZ.n1 - FZ.n0 - 16); if (footprints.some(([fa, fn, ha, hn]) => Math.abs(a - fa) < ha + 1.5 && Math.abs(n - fn) < hn + 1.5)) continue; const [px, pz] = A(a, n); spots.push([px, y(a) + 0.05, pz, rng() * Math.PI * 2]); }
    parts.push(...crowdParts(spots, rng, false));
    group.add(mesh(parts));
    baker.finish();
    { const pos = []; for (let a = FZ.a0 + 20; a < FZ.a1 - 40; a += 30) for (const n of [-140, -184]) for (let k = 0; k <= 12; k++) { const t = k / 12, [x, z] = A(a + 30 * t, n); pos.push(x, y(a) + 5.6 - Math.sin(t * Math.PI) * 1.2, z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe2a0, size: 0.35, toneMapped: false }))); }
    // the gate at the station end
    { const a = 480, n = -164, p2 = []; for (const dn of [-12, 12]) { const [px, pz] = A(a, n + dn); p2.push({ geo: B(1.4, 9, 1.4), color: 0xc8102e, x: px, y: y(a) + 4.5, z: pz, ry: YAW }); } const [gx, gz] = A(a, n); p2.push({ geo: B(26, 2.6, 1.0), color: 0xc8102e, x: gx, y: y(a) + 9.6, z: gz, ry: YAW }); group.add(mesh(p2));
      const [lx, lz] = A(a + 0.55, n); group.add(signMesh(22, 2.0, wordsTex('TX Speedway FAN ZONE', '#c8102e', '#ffffff', 1024, 96, 'bold 70px "Segoe UI", Verdana, sans-serif'), lx, y(a) + 9.6, lz, YAW)); }
    for (const dn of [-12, 12]) footprints.push([480, -164 + dn, 1, 1]);
  }
  // ---- the fan zone's row of buildings (Brick Blocks, TX Speedway store, sims) and the paddock's helmet and ice cream shops: cotafans.js ----
  const fans = buildCotaFans(group, { amenities, labels, footprints });
  const extraFans = buildExtraFanZones(group, { amenities, labels, footprints });
  const turn15 = buildTurn15Village(group);                         // the Turn 15 Fan Village: team shops, Brick Blocks, Choco Bar, Duracell x Blue Team (cota-turn15.js)
  // the fast horse statue and the Rosso Racing Cool-Down Room at the village's west end (cota-ferrari-cooldown.js); weekend: the pass lasts one race weekend
  const ferrariRoom = buildFerrariCooldown(group, { weekend: () => weekend, labels });
  const paddock3 = buildPaddock3(group, { weekend: () => weekend, labels });   // the Turn 15 Paddock (cota-paddock3.js)
  const alpineSuite = buildAlpineSuite(group, { weekend: () => weekend, labels });   // the Blue Pink Racing Hospitality Suite at Turns 19-20 (cota-alpinesuite.js)
  // ---- TX Speedway Park behind the main grandstand: the plaza, TX Speedway Karting, the TX Speedway Wheel, the Passport stamps: cotapark.js ----
  const park = buildCotaPark(group, { amenities, footprints, tower: extras.tower });
  // ---- poster shops and Turbo Attacks trading card stores: in the fan zone row and trackside behind the grandstand's west end: cotatrackside.js ----
  const trackside = buildCotaTrackside(group, { amenities, labels, footprints });
  const more = buildMoreCota(group, { amenities, labels, footprints });
  // ---- the TX Speedway Express monorail, fan zone to the support paddock (main.js runs it and lets you ride): cotamonorail.js ----
  const monorail = buildCotaMonorail(group);
  const cooldowns = buildCotaCooldowns(group, { amenities, labels, footprints });
  // ---- the AMEX RACING CLUB (Recovery Room upstairs) and the Junior Bull FAN ZONE behind the Turn 15 grandstand: cota-sponsor-zones.js ----
  const sponsor = buildSponsorZones(group, { amenities, labels, extras });
  // ---- from the 2026 race map: The Circuit at Turn 1 + gondola, cabanas, hat bar, support plaza, COTALAND, amphitheater: cota2026.js ----
  const y26 = buildCota2026(group, { labels, weekend: () => weekend });

  // ---- the race cars: bodies merged per car, wheels in one instanced mesh ----
  const wheelMesh = new THREE.InstancedMesh(f1WheelGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 }), (DRIVERS.length + 1) * 4);
  wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wheelMesh.castShadow = true; wheelMesh.frustumCulled = false;
  group.add(wheelMesh);
  const stripeMesh = new THREE.InstancedMesh(f1StripeGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), (DRIVERS.length + 1) * 4);
  stripeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stripeMesh.frustumCulled = false;
  group.add(stripeMesh);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _col = new THREE.Color();
  const NUMS = DRIVERS.map((d) => d[2]);
  const bodies = TEAMS.flatMap((tm, t) => [0, 1].map((k) => { const g = buildF1Car({ base: tm.c[0], accent: tm.c[1], style: tm.style, helmet: k ? tm.c[1] : tm.helmet, number: NUMS[t * 2 + k] }); g.matrixAutoUpdate = false; g.frustumCulled = false; g.traverse((m) => { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; }); group.add(g); return g; }));   // (never hidden as "too far", and never culled when the car is off the racing line in the pit lane)
  // the Junior Bull in the gold Blue Card livery: they race in it every 10th race weekend (cota-sponsor-zones.js)
  const goldBodies = new Map();
  TEAMS.forEach((tm, t) => { if (tm.name !== 'Junior Bull') return; [0, 1].forEach((k) => { const i = t * 2 + k, d = DRIVERS[i] || [];
    const g = addVisaGoldDecals(buildF1Car({ model: 'vcarbgold', number: NUMS[i], code: typeof d[1] === 'string' ? d[1] : null })); g.matrixAutoUpdate = false; g.frustumCulled = false; g.visible = false;
    g.traverse((m) => { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; }); group.add(g); goldBodies.set(i, g); }); });
  // Blue Pink Racing in the one-in-ten 'Peaks' livery (snow white over blue mountain ridges): races in it every 10th weekend, 5 weekends after the gold Blue Card one
  const peaksBodies = new Map();
  TEAMS.forEach((tm, t) => { if (tm.name !== 'Blue Pink Racing') return; [0, 1].forEach((k) => { const i = t * 2 + k, d = DRIVERS[i] || [];
    const g = buildF1Car({ model: 'alpinepeaks', number: NUMS[i], code: typeof d[1] === 'string' ? d[1] : null }); g.matrixAutoUpdate = false; g.frustumCulled = false; g.visible = false;
    g.traverse((m) => { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; }); group.add(g); peaksBodies.set(i, g); }); });
  // the show car in the fan zone: the red one
  const FER = TEAMS.find((t) => t.name === 'Rosso Racing') || TEAMS[0]; const show = buildF1Car({ base: FER.c[0], accent: FER.c[1], style: FER.style, helmet: FER.helmet, number: 16 }); group.add(show);
  const showAt = A(230, -190), showY = trackY(230) + 0.5;
  { const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.5, 32), new THREE.MeshLambertMaterial({ color: 0x2b2d31 })); disc.position.set(showAt[0], trackY(230) + 0.25, showAt[1]); group.add(disc); footprints.push([230, -190, 4.5, 4.5]); }
  const placeWheels = (k, x, y, z, yaw, spin, steer, tyreCol) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let w = 0; w < 4; w++) {
      const [wx, r, wz, wd] = WHEELS[w];
      _p.set(x + wx * c + wz * s, y + r, z - wx * s + wz * c);
      _e.set(spin, yaw + (w < 2 ? steer : 0), 0, 'YXZ'); _q.setFromEuler(_e);
      _s.set(wd, r, r); _m.compose(_p, _q, _s); wheelMesh.setMatrixAt(k * 4 + w, _m);
      stripeMesh.setMatrixAt(k * 4 + w, _m);
      stripeMesh.setColorAt(k * 4 + w, _col.set(tyreCol));
    }
  };

  // ---- the race ----
  const listeners = [];
  const race = createRace({ L, at: (s) => { track.posAt(s, _a); track.tanAt(s, _t); return { x: _a.x, y: _a.y, z: _a.z, tx: _t.x, tz: _t.z }; } }, {
    laps: LAPS, pit: PIT, seed: 2026, gridWait: 25, cooldown: 80, scheduled: true,
    onEvent: (text, kind) => { for (const f of listeners) f(text, kind); },
  });
  // the support series (F3, F2, GT3, Le Mans): their own races, pit lane, garages and paddocks on the back straight
  const supportRaces = makeSupportRaces({ L, at: (s) => { track.posAt(s, _a); track.tanAt(s, _t); return { x: _a.x, y: _a.y, z: _a.z, tx: _t.x, tz: _t.z }; } },
    (text, kind, id) => { for (const f of listeners) f(text, kind, id); });
  const support = buildCotaSupport(group, { track, races: supportRaces, labels });
  // the weekend runs on the game's clock (cotaweekend.js): Friday practice, Saturday qualifying, Sunday the race.
  // Until main.js hands over the clock (setClock) the race runs on by itself, a weekend a day of nothing but racing.
  const dayStore = { get() { try { return parseInt(localStorage.getItem('tcnm_cota_day'), 10); } catch (e) { return null; } }, set(n) { try { localStorage.setItem('tcnm_cota_day', String(n)); } catch (e) { /* no storage */ } } };
  let weekend = null, gameClock = null;
  // the words on top of the big screen and the board: what session, and what is going on in it
  function headline() {
    const st = race.state, W = weekend, day = W ? W.dayName.toUpperCase() : '';
    if (st === 'idle' && W && W.pitWalk && W.pitWalk.open) return { title: 'TX Speedway · PIT WALK', status: 'OPEN UNTIL ' + fmtHour(W.pitWalk.e.to) };
    if (st === 'idle') {
      const nx = W && W.next;
      return { title: 'TX Speedway · ' + (day || 'RACE WEEKEND'), status: nx ? `NEXT: ${nx.name.toUpperCase()} ${nx.inDays ? DAYNAME(nx.day) : fmtHour(nx.from)}` : '' };
    }
    if (st === 'practice') return { title: 'TX Speedway ' + race.session.toUpperCase(), status: race.timer < race.sessionMax ? clock(Math.max(0, race.sessionMax - race.timer)) : 'CHEQUERED FLAG' };
    if (st === 'quali' || st === 'parc') return { title: 'TX Speedway QUALIFYING', status: st === 'quali' ? clock(Math.max(0, 900 - race.timer)) : 'QUALIFYING OVER' };
    const status = st === 'togrid' ? 'CARS TO THE GRID' : st === 'grid' ? 'ON THE GRID' : st === 'lights' ? 'LIGHTS…' : st === 'done' ? 'RACE OVER' : race.flag === 'vsc' ? 'VIRTUAL SAFETY CAR' : race.flag === 'chequered' ? 'CHEQUERED FLAG' : 'LAP ' + Math.max(1, race.lap) + ' / ' + LAPS;
    return { title: 'TX Speedway GRAND PRIX', status };
  }
  const DAYNAME = (d) => ['FRIDAY', 'SATURDAY', 'SUNDAY'][d - 1];
  // smoke from locked wheels, spins and crashes: a pool of soft puffs
  const puffTex = signTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(235,235,235,0.9)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const puffs = [];
  for (let k = 0; k < 60; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; group.add(sp); puffs.push({ sp, t: 0 }); }
  let puffAt = 0;
  const puff = (x, y, z, dark) => { const p = puffs[puffAt++ % puffs.length]; p.t = dark ? 2.6 : 1.4; p.dark = dark; p.sp.position.set(x, y + 0.4, z); p.sp.material.color.set(dark ? 0x555555 : 0xeeeeee); p.sp.visible = true; };

  // ---- the drivers in the paddock: each walks between the team's motorhome and garage ----
  const walkers = [], rngW = mulberry32(31);
  race.cars.forEach((c, i) => {
    const rig = makeRig(), t = c.teamIndex;
    dressRig(rig, { shirt: c.colors[0], pants: c.colors[0] === 0xf4f4f4 ? 0x1d1d1d : c.colors[0], skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][i % 4], hatStyle: 'cap', hatColor: c.colors[1], hair: 0x3a2a1c, shoes: 0x1d1d1d, shortSleeve: false });
    const g = new THREE.Group(); g.add(rig.root); group.add(g);
    rig.root.scale.setScalar(0.65 + (i % 5) * 0.012);     // real-life size
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // motorhome door -> the paddock street -> the garage's back door -> beside the car in the garage, and back
    // (the car stands in its bay at centre +/- 9, n 50 to 56; the driver waits clear of it, at +/- 4.5, n 57.1, between its nose
    // and the glass of the engineers' room; in and out through the garage's back door and the doorway in the glass)
    const mid = -480 + GPITCH / 2 + t * GPITCH, sd = i % 2 ? 1 : -1, door = mid + sd * 7;
    const route = [[mid + sd * 5, 88.5], [mid + sd * 5 + (rngW() - 0.5) * 16, 76], [door, 67], [door, 61.2], [mid + sd * 4.5, 57.1], [door, 61.2], [door, 67], [mid - (rngW() - 0.5) * 24, 72]];
    const w = { car: c, rig, g, route, k: Math.floor(rngW() * route.length), wait: rngW() * 8, x: 0, z: 0, yaw: 0, name: c.name, team: c.team };
    [w.x, w.z] = A(...route[w.k]);
    walkers.push(w);
  });
  // the pit crew: 24 of them per team, on chairs in their garage, run out when the car is called in (cotagarages.js)
  // ---- the Safety Car and its bay, the marshals' walkway and gates, the crane trucks, debris (cotasafety.js) ----
  const safety = buildCotaSafety(group, { race, extras, A, YAW, trackY, weekendNo: () => (weekend ? weekend.weekendNo : 0) });
  // ---- the pit walk (cotapitwalk.js): Friday midday, the gate by the start line, ropes, pit stop practice ----
  const pitWalk = buildCotaPitWalk(group, { A, trackY, YAW, GPITCH, race, gap: extras.fences.gaps.find((g) => g.id === 'pitwalk'), fanZone: (() => { const [x, z] = A(300, -160); return { x, z }; })() });
  const LINES = (w) => [
    `I'm ${w.name}, car ${w.car.num} for ${w.team}. Turn 1 is the big one: brake too late and you lock up.`,
    `Our plan today: ${w.car.plan ? w.car.plan.tyres.map((t) => TYRES[t].name).join(' tyres, then ') + ' tyres' : 'a secret'}. They wear out fast here.`,
    'The big screen in the fan zone shows who is where, who is in the pits, and who is out.',
    'Want the shirt? The Lights Out Shop is in the fan zone, over the bridge and past the grandstand.',
  ];
  const drivers = walkers.map((w) => ({ get x() { return w.hidden ? 1e9 : w.x; }, get z() { return w.z; }, name: w.name, team: w.team, get lines() { return LINES(w); }, i: 0 }));
  drivers.push(...park.staff);                                     // (and the people in TX Speedway Park: same E to talk)

  const mapPts = [];
  for (let s = 0; s <= L; s += 80) { track.posAt(s, _a); mapPts.push([_a.x, _a.z]); }

  // ---- the paddock (cotapaddock.js): its fence and pass gate, walk-in motorhomes, the Paddock Club over the garages, demos, stores ----
  const paddock = buildCotaPaddock(group, { amenities, labels, footprints, race, mapPts, GPITCH, garage: { a0: G0, a1: G1, n0: GN0, n1: GN1 } });
  // ---- paddock life in all three paddocks (cota-paddocklife.js): scooters to ride, Pirelli tyre fitting, the live media pen,
  //      arrival photographers, freight and a fork-lift, coffee carts, the physio's warm-up corner, F1 TV at Turn 15
  const paddockLife = buildPaddockLife(group, { weekend: () => weekend, sites: {
    main: { A, gy: (a) => trackY(Math.max(-560, Math.min(520, a))) - 0.06, toA: (x, z) => toAN(x, z)[0], inside: inPaddock },
    support: support.frame, t15: paddock3.frame } });

  // ---- the big screen: the running order, the lap, the flag, the last news ----
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  // where a car is in a session, in a word for the screens
  const carWhere = (c) => (c.gar ? (c.gar.mode === 'parked' ? 'GARAGE' : c.gar.mode === 'in' ? 'IN' : 'LEAVING') : c.inPit ? 'PIT LANE' : c.q === 'out' ? 'OUT LAP' : c.q === 'fly' ? 'FLYING LAP' : c.q === 'in' ? 'IN LAP' : '');
  function drawScreen() {
    const g = screen.canvas.getContext('2d'), W = 1024, H = 576;
    g.fillStyle = '#0b0f17'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, W, 64);
    g.fillStyle = '#fff'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const hl = headline();
    g.fillText(hl.title, 24, 33); g.textAlign = 'right'; g.fillText(hl.status, W - 24, 33); g.textAlign = 'left';
    g.font = 'bold 22px "Segoe UI", Verdana, sans-serif';
    race.order().forEach((c, k) => {
      const x = 24 + (k < 11 ? 0 : 500), y = 96 + (k % 11) * 38;        // (eleven a column: 22 cars)
      g.fillStyle = k % 2 ? '#141a26' : '#101520'; g.fillRect(x - 8, y - 17, 486, 34);
      g.fillStyle = '#fff'; g.fillText(String(k + 1), x, y);
      g.fillStyle = hex(c.colors[0] === 0x161616 ? 0xffd400 : c.colors[0]); g.fillRect(x + 40, y - 13, 6, 26);
      g.fillStyle = '#fff'; g.fillText(c.code, x + 56, y); g.fillStyle = '#9fb0cc'; g.fillText(c.team, x + 120, y);
      g.textAlign = 'right';
      const q = race.isTimed() || race.state === 'togrid' || (race.state === 'idle' && c.qbest != null), where = carWhere(c);
      const status = q ? (c.qbest != null && (k === 0 || c.gap != null) ? (k === 0 ? race.fmt(c.qbest) : '+' + c.gap.toFixed(3)) : where) : race.state === 'grid' || race.state === 'lights' ? 'GRID ' + c.grid : c.out ? 'OUT' : c.inPit ? 'PIT' : c.finished ? (c.gar ? 'IN GARAGE' : 'FINISHED') : k === 0 ? 'LEADER' : c.gap != null ? '+' + c.gap.toFixed(1) : '';
      g.fillStyle = c.out ? '#ff6b5e' : c.inPit || (q && c.qbest == null) ? '#f2c12e' : '#fff'; g.fillText(status, x + 430, y);
      g.fillStyle = TYRES[c.tyre].col; g.beginPath(); g.arc(x + 460, y, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 14px "Segoe UI", Verdana, sans-serif'; g.fillText(c.tyre, x + 460, y + 1); g.font = 'bold 22px "Segoe UI", Verdana, sans-serif';
      g.textAlign = 'left';
    });
    g.fillStyle = '#1b2a6b'; g.fillRect(0, H - 82, W, 82);
    g.fillStyle = '#fff'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif';
    race.events.slice(-2).forEach((e, k) => g.fillText(e.text, 24, H - 58 + k * 34));
    if (race.state === 'done' && race.podium) { g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(180, 120, 664, 300); g.fillStyle = '#f2c12e'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText('PODIUM', W / 2, 170); g.fillStyle = '#fff'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; race.podium.forEach((p, k) => g.fillText(`${k + 1}.  ${p.name}  ·  ${p.team}`, W / 2, 230 + k * 56)); g.textAlign = 'left'; }
    screen.tex.needsUpdate = true;
  }

  // for anyone changing the layout: nothing beside the track may stand on the asphalt (the bridge deck is over it)
  function checkClear() {
    const bad = extras.check();
    for (const [a, n, ha, hn] of footprints) for (const [da, dn] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1]]) {
      const [x, z] = A(a + da * ha, n + dn * hn), q = track.closestS(x, z);
      track.posAt(q, _a); const d = Math.hypot(_a.x - x, _a.z - z);
      if (d < 18.5) bad.push({ a, n, d: +d.toFixed(1) });
    }
    return bad;
  }

  let screenT = 0;
  return {
    race, drivers, checkClear, at: (a, n) => A(a, n), extras, carWhere, clock,
    // the E prompts round the lap (the tower's lifts, a seat in any grandstand) near where the player is
    trackAmenities: (px, pz, py) => extras.near(px, pz, py),      // (at: a point given along and across the pit straight, for checks)
    onEvent(f) { listeners.push(f); },
    shop: (() => { const [x, z] = A(shop.a - 4.5, shop.n + 4.6); return { x, z }; })(),       // (where the free Lights Out shirt is handed over: the left end of the hat counter)
    amenities, setShopLabels(item, till) { labels.item = item; labels.till = till; }, fanZone: FZ, games, fans, park, trackside, paddock, monorail,
    bodies,                                                         // the race cars' bodies (for cameras that follow a car)
    // walk up to the red show car in the fan zone and the team's own train is yours
    unlockZones: [(() => { const [x, z] = A(230, -190); return { defId: 'racing team', x, z, r: 9, toast: '🏁 You earned the racing team Switcher — the red and white team train! Find it in the train menu.' }; })(), ...paddock.unlockZones],
    get weekend() { return weekend; }, headline, sponsor,
    screenCanvas: () => screen && screen.canvas,                 // (tests: the big screen's picture)
    // main.js: the game's clock (0..1 a day, from 6 AM) and the real seconds in a game day
    setClock(fn, cycle) { gameClock = fn; weekend = createWeekend(race, { cycle, store: dayStore, support: supportRaces }); },
    support, turn15, extraFans, pitWalk, ferrariRoom, paddock3, alpineSuite, paddockLife,
    // E prompts away from the fan zone: the Turn 15 village, the corner pop-ups, the support paddock's fan village
    farAmenities: (px, pz) => [...paddockLife.near(px, pz), ...turn15.near(px, pz), ...ferrariRoom.near(px, pz), ...paddock3.near(px, pz), ...alpineSuite.near(px, pz), ...extraFans.near(px, pz), ...support.near(px, pz), ...y26.near(px, pz), ...safety.amenities(px, pz)],
    safety,                                                         // the Safety Car, marshals, crane trucks (cotasafety.js)
    y26,
    // what the race board shows: the F1 session, or (the F1 cars all in) the support session on now
    live() { const sp = weekend && weekend.support; if (race.state === 'idle' && sp) { const st = sp.race.state, sr = SERIES[sp.series]; return { race: sp.race, series: sp.series, headline: { title: sp.e.name.toUpperCase(), status: st === 'togrid' ? 'TO THE GRID' : st === 'grid' ? 'ON THE GRID' : st === 'lights' ? 'LIGHTS…' : st === 'finish' ? 'CHEQUERED FLAG' : st === 'done' ? 'FINISHED' : st === 'race' ? 'LAP ' + Math.max(1, sp.race.lap) : st === 'parc' ? 'OVER' : 'ON TRACK' }, color: sr.color }; } return { race, series: 'f1', headline: headline() }; },
    update(dt, near = true, cam = null) {
      if (weekend) weekend.update(gameClock(), dt); else race.step(dt);
      support.update(dt, cam || support.center, weekend);
      y26.update(dt, cam, gameClock ? (6 + gameClock() * 24) % 24 : 12);
      ferrariRoom.update(dt);
      paddock3.update(dt, cam);
      paddockLife.update(dt, cam);
      alpineSuite.update(dt, cam);
      for (let k = 0; k < 5; k++) { const m = race.state === 'lights' && race.lights > k ? lamps.mats.on : lamps.mats.off; for (const l of lamps[k]) if (l.material !== m) l.material = m; }
      const wkNo = weekend ? weekend.weekendNo : 0, goldNow = visaGoldWeekend(wkNo), peaksNow = alpinePeaksWeekend(wkNo);
      if (sponsor) sponsor.setWeekend(wkNo);
      race.cars.forEach((c, k) => {
        const gb = goldBodies.get(k) || peaksBodies.get(k), alt = goldBodies.has(k) ? goldNow : peaksNow, b = gb && alt ? gb : bodies[k], vis = !c.gone;
        if (gb) (b === gb ? bodies[k] : gb).visible = false;
        b.visible = vis;
        if (!vis) { _m.makeScale(0, 0, 0); for (let w = 0; w < 4; w++) { wheelMesh.setMatrixAt(k * 4 + w, _m); stripeMesh.setMatrixAt(k * 4 + w, _m); } return; }
        const pw = pitWalk.pose(c);                                  // (pushed out of the garage for pit stop practice)
        if (pw) {
          b.position.set(pw.x, pw.y + 0.28 + pw.lift, pw.z); b.rotation.set(0, pw.yaw, 0); b.updateMatrix();
          placeWheels(k, pw.x, pw.y + 0.28 + pw.lift, pw.z, pw.yaw, 0, 0, c.tyre === 'S' ? 0xe8322b : c.tyre === 'M' ? 0xf2c12e : 0xffffff);
          return;
        }
        // (bits come off in a tap or a crash; a car can end up on its back; the crane lifts a wreck onto its truck)
        breakF1Car(b, c.lost);
        const cp = safety.carPose(c), flip = cp ? cp.roll : c.flip ? Math.PI : 0;
        const bx = cp ? cp.x : c.x, by = cp ? cp.y : c.y + (c.inPit || c.gar ? 0.28 : 0.15) + (flip ? 0.95 : 0), bz = cp ? cp.z : c.z, byaw = cp ? cp.yaw : c.yaw;
        b.rotation.order = 'YXZ';
        b.position.set(bx, by + (cp && flip ? 0.95 * flip / Math.PI : 0), bz); b.rotation.set(0, byaw, flip || (c.out ? 0.06 : 0)); b.updateMatrix();
        if (gb) { const o = b === gb ? bodies[k] : gb; o.position.copy(b.position); o.rotation.copy(b.rotation); o.updateMatrix(); }   // (a camera following bodies[k] keeps up on a gold weekend)
        if (flip > Math.PI / 2) placeWheels(k, bx, b.position.y - 0.72, bz, byaw, 0, 0, c.tyre === 'S' ? 0xe8322b : c.tyre === 'M' ? 0xf2c12e : 0xffffff);
        else placeWheels(k, bx, cp ? by : c.y + (c.inPit || c.gar ? 0.28 : 0.15), bz, byaw, cp ? 0 : c.wheel, cp ? 0 : c.steer * 3, c.tyre === 'S' ? 0xe8322b : c.tyre === 'M' ? 0xf2c12e : 0xffffff);
        if (c.lost && c.lost.wheel >= 0) { _m.makeScale(0, 0, 0); wheelMesh.setMatrixAt(k * 4 + c.lost.wheel, _m); stripeMesh.setMatrixAt(k * 4 + c.lost.wheel, _m); }
        if (near && c.smoke > 0 && Math.random() < dt * (c.out ? 8 : 18)) puff(c.x + (Math.random() - 0.5) * 2, c.y, c.z + (Math.random() - 0.5) * 2, c.out);
      });
      show.rotation.y += dt * 0.25; show.position.set(showAt[0], showY, showAt[1]);
      placeWheels(DRIVERS.length, showAt[0], showY, showAt[1], show.rotation.y, 0, 0, 0xe8322b);
      wheelMesh.instanceMatrix.needsUpdate = true; stripeMesh.instanceMatrix.needsUpdate = true; if (stripeMesh.instanceColor) stripeMesh.instanceColor.needsUpdate = true;
      for (const p of puffs) if (p.t > 0) { p.t -= dt; const life = p.dark ? 2.6 : 1.4, k = 1 - p.t / life; p.sp.scale.setScalar(1.5 + k * (p.dark ? 7 : 4)); p.sp.material.opacity = Math.max(0, 0.6 * (1 - k)); p.sp.position.y += dt * 0.8; if (p.t <= 0) p.sp.visible = false; }
      park.update(dt, near);
      pitWalk.update(dt, near, weekend, cam);
      safety.update(dt, near, cam);
      if (more && more.update) more.update(dt);
      if (sponsor) sponsor.update(dt);
      if (turn15.update && (!cam || Math.hypot(cam.x - turn15.center.x, cam.z - turn15.center.z) < 600)) turn15.update(dt, weekend, cam); else if (turn15.far) turn15.far();
      if (!near) return;
      // the people in the paddock; after a race the top three stand on the podium
      const pod = race.state === 'done' && race.podium ? race.podium : null;
      for (const w of walkers) {
        let tx, tz, ty = null;
        const k3 = pod ? pod.findIndex((p) => p.code === w.car.code) : -1;
        // a driver whose car is out on track is in it; back in the garage beside it when it is parked again
        // and only while the drivers are at the circuit: nights (and breakfast) are at the Four Seasons in Austin
        const away = (weekend && weekend.drivers !== 'circuit') || RIDE_BUSY.has(w.car.code) || MEET_BUSY.has(w.car.code);   // (or walking to / from the team car: driverrides.js)
        if (k3 < 0 && (away || !(w.car.gar && w.car.gar.mode === 'parked'))) { if (!w.hidden) { w.hidden = true; w.g.visible = false; } continue; }
        if (w.hidden) { w.hidden = false; w.g.visible = true; w.k = 4; [w.x, w.z] = A(...w.route[4]); w.wait = 4 + rngW() * 6; }
        if (k3 >= 0) { [tx, tz] = A(60 + [0, -3, 3][k3], 76); ty = trackY(60) + [1.6, 1.1, 0.7][k3]; }
        else [tx, tz] = A(...w.route[w.k]);
        const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
        let speed = 0;
        if (k3 >= 0 && d > 30) { w.x = tx; w.z = tz; }
        else if (d > 0.3) { if (w.wait > 0 && k3 < 0) w.wait -= dt; else { speed = 1.35; w.x += dx / d * Math.min(d, speed * dt); w.z += dz / d * Math.min(d, speed * dt); w.yaw = Math.atan2(dx, dz); } }
        else if (k3 < 0) { w.wait = 3 + rngW() * 9; w.k = (w.k + 1) % w.route.length; }
        else w.yaw = YAW - Math.PI / 2;
        w.g.position.set(w.x, ty != null && d < 0.5 ? ty : heightAt(w.x, w.z), w.z); w.g.rotation.y = w.yaw;
        if (speed > 0) animateHuman(w.rig, { speed }, dt); else settleHuman(w.rig, dt);
      }
      screenT -= dt;
      if (screenT <= 0) { screenT = 1; drawScreen(); }
    },
    center: (() => { const [x, z] = shift(10000, -2100); return { x, z }; })(),
    spawn: (() => { const [x, z] = A(300, -160); return { x, z }; })(),
    station: STATION,
    marker: (() => { const [x, z] = A(300, -160); return { name: 'Texas Speedway', x, z }; })(),
    mapPts,
    places: [[10000, -2100], [9000, -1600], [11200, -1800]].map(([x0, z0]) => { const [x, z] = shift(x0, z0); return { x, z }; }).concat([ (() => { const [x, z] = A(-240, 76); return { x, z }; })()]),
  };
}
