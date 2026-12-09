// cotagarages.js — the back of the team garages at the Circuit of the Americas, walk-in from the paddock (the
// owner's ask, 5 Dec 2026: "go to the back of the garages and see the data people and the cars").
//
// Every team's garage (cota.js builds the shell: floor, walls, the glass floor above) now has two doorways in its
// back wall onto the paddock street. Inside, the way a real Formula 1 garage is laid out:
//
//   - the ENGINEERING ROOM across the back: a glass wall facing the cars, and behind it two rows of data desks. A
//     row of race engineers sits at the glass looking at the cars, with three screens each (live timing, the car's
//     telemetry, the TV); a second row faces the timing wall on the back wall. Headsets on. The telemetry pages are
//     live: speed, throttle and brake traces, gear, tyre temperatures and the battery, from the car out on track;
//     when the car is in the garage they go over its last lap (worked out from the real shape of the lap).
//   - the CAR BAYS in front: the cars come in nose first (cotarace.js) and stand in their painted bays, with the
//     mechanics round them; when a car is out the crew wait at the front of the garage. Overhead booms with the air
//     lines, a monitor for the driver, roll cabinets and tool boards on the side walls, spare front wings, racks of
//     tyres in their blankets, the jacks and wheel guns, the team's colours.
//   - the garage front onto the pit lane: a line of posts and team belts (solid: visitors do not go into the pit
//     lane). The belt in front of a bay is let down while its car drives in or out.
//
// The paddock street outside is laid here too (it follows the straight's climb, slabs and joints), with the outside
// of the garages dressed in the team colours, lamps with Grand Prix banners, olive trees at the motorhome doors,
// people walking up and down and the electric paddock shuttle.
//
// Measure: cotalayout.js's (a along the straight, n across it). Garage t spans a G0 + t*GP .. G0 + (t+1)*GP and
// n GN0 (pit lane side) .. GN1 (back wall); u below is metres along the straight from the garage's middle.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { addBlocker, addWalkable, addInterior, heightAt } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign, personParts } from './terminal.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';
import { buildRoadCar, ROADCAR_TYPES } from './gfx/roadcar.js';
import { TEAMS, TYRES } from './cotarace.js';

// the doorways in each garage's back wall (cota.js cuts them): u of their middles, width, height
export const GARAGE_DOORS = [-7, 7];
export const GARAGE_DOOR_W = 2.2, GARAGE_DOOR_H = 2.7;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();
const FACE_A = YAW, FACE_MA = YAW + Math.PI, FACE_N = YAW + Math.PI / 2, FACE_MN = YAW - Math.PI / 2;
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b], HAIR = [0x2a1d14, 0x3a2a1c, 0x6b4a2c, 0x1a1a1e, 0xc9a35a];
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
const onDark = (c) => (lum(c) < 60 ? 0xf2f2f2 : c);            // a team colour that shows on a black screen
const PN = 58.4;            // the glass wall between the car bays and the engineering room
const BAY = 9;              // the two bays: u = -9 and +9 (cota.js / cotarace.js PIT.box)
const FRONT = 45.1;         // the line of posts and belts at the garage front

// ---- the pit crew (the owner's ask, 9 Dec 2026): "when the cars come in for a pit stop I would like the crew to run out
// (all 24 of them) and change the tires. The crew can have chairs in the garage where they run out when the driver says
// on the radio box box." Each team's 24 sit on two blocks of chairs in the middle of the garage. cotarace.js runs the crew
// (race.crews[t]: seat -> ready on the radio call -> run -> wait -> work -> back); this draws it.
// A job: f metres forward of the middle of the car in its box, s metres across towards the garage; lf/ls where they look;
// wait: where they stand until the car has stopped (else the job spot); aside: where they step to before the car leaves.
//   gun: the wheel gun (kneels at the wheel)   on: brings the new tyre   off: takes the old one away   jack: front and rear
//   stab: holds the car steady   wing: front wing flap   lolly: the release   spare: spare gun / tyre   fire: extinguisher   chief
const WF = 1.75, WR = -1.85;
export const PIT_CREW = [
  ...[[WF, -1], [WF, 1], [WR, -1], [WR, 1]].flatMap(([f, sd]) => [
    { kind: 'gun', f, s: sd * 1.45, lf: f, ls: sd * 0.9 },
    { kind: 'off', f: f + 0.6, s: sd * 1.95, lf: f, ls: sd * 0.9 },
    { kind: 'on', f: f - 0.6, s: sd * 1.95, lf: f, ls: sd * 0.9 },
  ]),
  { kind: 'jack', f: 3.8, s: 0, lf: 0, ls: 0, aside: [3.9, 2.5] },
  { kind: 'jack', f: -3.5, s: 0, lf: 0, ls: 0, wait: [-3.6, 2.5], aside: [-3.6, 2.5] },
  { kind: 'stab', f: 0.1, s: -1.6, lf: 0.1, ls: 0 }, { kind: 'stab', f: 0.1, s: 1.6, lf: 0.1, ls: 0 },
  { kind: 'wing', f: 3.0, s: -0.75, lf: 2.4, ls: -0.6, aside: [3.2, -2.4] }, { kind: 'wing', f: 3.0, s: 0.75, lf: 2.4, ls: 0.6, aside: [3.2, 2.4] },
  { kind: 'lolly', f: 1.2, s: 3.3, lf: 0.6, ls: 0 },
  { kind: 'spare', f: 2.4, s: 3.7, lf: 1.75, ls: 0.9 }, { kind: 'spare', f: -0.2, s: 3.6, lf: 0, ls: 0 }, { kind: 'spare', f: -2.4, s: 3.7, lf: -1.85, ls: 0.9 },
  { kind: 'fire', f: -3.6, s: 4.1, lf: 0, ls: 0 }, { kind: 'chief', f: 0.4, s: 4.5, lf: 0, ls: 0 },
];
// the chairs: two blocks of 2 rows x 6 between the bays, facing the pit lane (k -> its chair)
export const CREW_CHAIRS = PIT_CREW.map((r, k) => { const blk = k < 12 ? -1 : 1, j = k % 12, row = Math.floor(j / 6), col = j % 6; return [blk * (1.15 + col * 0.92), 49.3 + row * 1.35]; });

function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, t, g: c.getContext('2d') }; }

// planes that share one picture, merged into one mesh (keeps their UVs, unlike mergeParts)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function planeMesh(list, mat) {
  if (!list.length) return null;
  const geos = list.map(({ w, h, x, y, z, ry }) => { const g = new THREE.PlaneGeometry(w, h); _e.set(0, ry, 0); _q.setFromEuler(_e); _v.set(x, y, z); _m.compose(_v, _q, _s); g.applyMatrix4(_m); return g; });
  const m = new THREE.Mesh(mergeGeometries(geos), mat); geos.forEach((g) => g.dispose()); return m;
}

// a person as merged parts (terminal.js's personParts) with extras: a headset, a cap, a lanyard
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _wm = new THREE.Matrix4();
function bake(out, look, pose, x, y, z, face) {
  const p = personParts({ hair: 0x2a1d14, ...look }, pose), hy = pose === 'sit' ? 1.24 : 1.62;
  if (look.headset) {
    p.push({ geo: new THREE.TorusGeometry(0.125, 0.014, 5, 14, Math.PI), color: 0x1d1f24, y: hy + 0.02 });
    for (const s of [-1, 1]) p.push({ geo: CY(0.05, 0.05, 0.035, 12), color: look.headset, x: s * 0.118, y: hy - 0.01, rz: Math.PI / 2 });
    p.push({ geo: B(0.012, 0.012, 0.11), color: 0x1d1f24, x: -0.1, y: hy - 0.06, z: 0.07, ry: 0.4 });
  }
  if (look.cap) { p.push({ geo: new THREE.SphereGeometry(0.122, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), color: look.cap, y: hy + 0.03 }); p.push({ geo: B(0.17, 0.012, 0.11), color: look.cap, y: hy + 0.03, z: 0.13 }); }
  if (look.lanyard) { p.push({ geo: B(0.07, 0.1, 0.01), color: 0xffffff, y: (pose === 'sit' ? 0.48 : 0) + (pose === 'sit' ? 0.62 : 1.14), z: 0.14 }); }
  _wm.makeRotationY(face); _wm.setPosition(x, y, z);
  for (const q of p) {
    const g = q.geo.index ? q.geo.toNonIndexed() : q.geo.clone();
    _pe.set(q.rx || 0, q.ry || 0, q.rz || 0); _pq.setFromEuler(_pe); _pv.set(q.x || 0, q.y || 0, q.z || 0); _ps.set(q.sx || 1, q.sy || 1, q.sz || 1);
    _pm.compose(_pv, _pq, _ps); g.applyMatrix4(_pm); g.applyMatrix4(_wm);
    out.push({ geo: g, color: q.color });
  }
}

// ---------------------------------------------------------------- the pages on the screens
const fmtLap = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
// a lap's speed trace from the shape of the circuit: as fast as the bend allows, braking into it, accelerating out
function lapTrace(pts) {
  const n = pts.length, R = new Float64Array(n), v = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[(i - 1 + n) % n], [bx, bz] = pts[i], [cx, cz] = pts[(i + 1) % n];
    const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz);
    const cross = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    R[i] = cross > 1e-6 ? (ab * bc * ca) / (2 * cross) : 1e6; d[i] = bc;
  }
  for (let i = 0; i < n; i++) v[i] = Math.min(92, Math.sqrt(4.2 * 9.81 * R[i]) * 0.55 + 14);      // m/s, a grip-limited corner speed
  { const r0 = R.slice(); for (let i = 0; i < n; i++) R[i] = Math.min(r0[(i - 1 + n) % n], r0[i], r0[(i + 1) % n]); for (let i = 0; i < n; i++) v[i] = Math.min(92, Math.sqrt(4.2 * 9.81 * R[i]) * 0.55 + 14); }   // (a bend counts over its neighbours: no single-point spikes)
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < n * 2; i++) { const a = i % n, b = (i + 1) % n; v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * 11 * d[a])); }          // accelerating out
    for (let i = n * 2; i > 0; i--) { const a = i % n, b = (i - 1 + n) % n; v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * 40 * d[b])); }    // braking in
  }
  let t = 0; for (let i = 0; i < n; i++) t += d[i] / Math.max(10, v[i]);
  const out = []; for (let i = 0; i < n; i++) { const a = v[(i - 1 + n) % n], b = v[i]; out.push({ v: b, thr: b >= a - 0.3 ? Math.min(1, 0.35 + (b - a) * 0.2 + (b > 80 ? 0.65 : 0.4)) : 0, brk: b < a - 2 ? Math.min(1, (a - b) / 18) : 0 }); }
  return { pts: out, lap: t };
}
const gearOf = (kmh) => Math.max(1, Math.min(8, Math.ceil(kmh / 42)));

function drawTelemetry(T, team, car, hist, rep, phase) {
  const { g, t } = T, W = 512, H = 288, live = car && !car.gar && !car.gone && hist.length > 4;
  g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H);
  g.fillStyle = hex(team.c[0]); g.fillRect(0, 0, W, 26);
  g.fillStyle = lum(team.c[0]) > 150 ? '#111' : '#fff'; g.font = 'bold 16px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(`${team.name.toUpperCase()} · CAR ${car ? car.num : ''} ${car ? car.code : ''} · TELEMETRY`, 8, 14);
  g.textAlign = 'right'; g.fillText(live ? 'LIVE' : car && car.gar ? 'IN GARAGE · LAST LAP' : 'LAST LAP', W - 8, 14);
  // the traces: speed (white), throttle (green), brake (red), over the last 120 samples (live) or the lap
  const N = 120, X0 = 8, X1 = 360, sp = [], th = [], br = [];
  if (live) { for (const h of hist.slice(-N)) { sp.push(h.v); th.push(h.thr); br.push(h.brk); } }
  else { const P = rep.pts, k0 = Math.floor(phase * P.length); for (let i = 0; i < N; i++) { const q = P[(k0 + Math.floor(i * P.length / N)) % P.length]; sp.push(q.v); th.push(q.thr); br.push(q.brk); } }
  const strip = (y0, h, arr, col, max, fill) => {
    g.fillStyle = '#0f141d'; g.fillRect(X0, y0, X1 - X0, h); g.strokeStyle = '#1d2533'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(X0, y0 + h * k / 4); g.lineTo(X1, y0 + h * k / 4); g.stroke(); }
    g.beginPath(); arr.forEach((v, i) => { const x = X0 + (X1 - X0) * i / (N - 1), y = y0 + h - Math.max(0, Math.min(1, v / max)) * (h - 2) - 1; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (fill) { g.lineTo(X1, y0 + h); g.lineTo(X0, y0 + h); g.closePath(); g.fillStyle = fill; g.fill(); } else { g.strokeStyle = col; g.lineWidth = 2; g.stroke(); }
  };
  strip(34, 120, sp, '#ffffff', 95); strip(160, 50, th, '#2bd46a', 1, 'rgba(43,212,106,0.75)'); strip(216, 50, br, '#ff4b3e', 1, 'rgba(255,75,62,0.8)');
  g.font = 'bold 12px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#9fb0cc'; g.fillText('SPEED km/h', X0 + 4, 44); g.fillText('THROTTLE', X0 + 4, 170); g.fillText('BRAKE', X0 + 4, 226);
  // the numbers on the right: speed, gear, tyre temperatures, the battery
  const kmh = Math.round((sp[sp.length - 1] || 0) * 3.6), gear = kmh < 5 ? 'N' : gearOf(kmh);
  g.fillStyle = '#0f141d'; g.fillRect(368, 34, 136, 76);
  g.fillStyle = '#ffffff'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText(String(gear), 400, 72);
  g.font = 'bold 22px "Segoe UI", Verdana, sans-serif'; g.fillText(String(kmh), 466, 62); g.font = '12px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#9fb0cc'; g.fillText('km/h', 466, 84); g.fillText('GEAR', 400, 98);
  const tyre = car ? car.tyre : 'M', wear = car ? car.wear || 0 : 0, base = live ? 96 + wear * 14 : 82;
  for (let k = 0; k < 4; k++) {
    const x = 372 + (k % 2) * 68, y = 118 + Math.floor(k / 2) * 52, temp = Math.round(base + ((k * 37 + (car ? car.num : 0)) % 9) - (k > 1 ? 3 : 0));
    const col = temp < 85 ? '#3b7dd8' : temp < 105 ? '#2bb24c' : '#e8a12b';
    g.fillStyle = col; g.fillRect(x, y, 60, 44); g.fillStyle = '#081018'; g.font = 'bold 18px "Segoe UI", Verdana, sans-serif'; g.fillText(temp + '°', x + 30, y + 22);
  }
  g.fillStyle = (TYRES[tyre] || {}).col || '#fff'; g.beginPath(); g.arc(436, 168, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.font = 'bold 13px "Segoe UI", Verdana, sans-serif'; g.fillText(tyre || '', 436, 169);
  const soc = live ? 0.35 + 0.6 * Math.abs(Math.sin((hist.length + (car ? car.num : 0)) * 0.05)) : 1;
  g.fillStyle = '#0f141d'; g.fillRect(368, 226, 136, 40); g.fillStyle = '#ffd23f'; g.fillRect(372, 246, 128 * soc, 16);
  g.fillStyle = '#9fb0cc'; g.font = 'bold 12px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'left'; g.fillText('BATTERY ' + Math.round(soc * 100) + '%', 372, 236);
  g.textAlign = 'left'; g.fillStyle = '#cfd8e6'; g.font = 'bold 13px "Segoe UI", Verdana, sans-serif'; g.fillText(live ? `LAP ${Math.max(1, car.lapsDone || 0)}  ·  ${(TYRES[tyre] || {}).name || ''} TYRES` : `LAST LAP ${fmtLap(rep.lap * (car ? 1 + ((car.num * 13) % 7) / 1000 : 1))}`, 8, 278);
  t.needsUpdate = true;
}
// the timing wall: everyone, with sectors in purple / green / yellow
function drawTiming(T, race) {
  const { g, t } = T, W = 1024, H = 576;
  g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, W, 40); g.fillStyle = '#fff'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('LIVE TIMING · CIRCUIT OF THE AMERICAS', 14, 21);
  const st = race.state, words = st === 'quali' ? 'QUALIFYING' : st === 'race' ? 'RACE · LAP ' + Math.max(1, race.lap) + '/' + (race.laps || '') : st === 'done' ? 'RACE OVER' : st === 'grid' || st === 'lights' ? 'ON THE GRID' : st === 'practice' ? 'PRACTICE' : 'GARAGE';
  g.textAlign = 'right'; g.fillText(words, W - 14, 21);
  g.font = 'bold 15px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#7f8ea8'; g.textAlign = 'left';
  ['POS', 'DRIVER', 'GAP', 'S1', 'S2', 'S3', 'TYRE', 'STATUS'].forEach((h, i) => g.fillText(h, [14, 70, 300, 420, 520, 620, 730, 820][i], 56));
  const order = race.order ? race.order() : race.cars;
  order.slice(0, 22).forEach((c, i) => {
    const y = 76 + i * 22.5;
    g.fillStyle = i % 2 ? '#0b0f16' : '#0f141d'; g.fillRect(8, y - 11, W - 16, 22);
    g.fillStyle = '#fff'; g.font = 'bold 16px "Segoe UI", Verdana, sans-serif'; g.fillText(String(i + 1), 18, y);
    g.fillStyle = hex(onDark(c.colors[0])); g.fillRect(58, y - 8, 4, 16);
    g.fillStyle = '#fff'; g.fillText(`${c.code}  ${c.name ? c.name.split(' ').slice(-1)[0].toUpperCase() : ''}`, 70, y);
    g.fillStyle = '#cfd8e6'; g.fillText(c.gap != null && i ? '+' + c.gap.toFixed(c.qbest != null ? 3 : 1) : i ? '' : 'LEADER', 300, y);
    for (let s = 0; s < 3; s++) { const k = (c.num * 7 + s * 5 + (race.lap || 0) * 3 + i) % 11; g.fillStyle = k === 0 ? '#b14be0' : k < 5 ? '#2bb24c' : '#e8c22b'; g.fillRect(420 + s * 100, y - 6, 70, 12); }
    g.fillStyle = (TYRES[c.tyre] || {}).col || '#fff'; g.beginPath(); g.arc(744, y, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = c.out ? '#ff6b5e' : c.gar ? '#7fb2ff' : c.inPit ? '#f2c12e' : '#9fb0cc'; g.fillText(c.out ? 'OUT' : c.gar ? 'GARAGE' : c.inPit ? 'PIT' : 'ON TRACK', 820, y);
  });
  t.needsUpdate = true;
}

// o: { race, mapPts, GPITCH, garage: { a0, a1, n0, n1 }, bcMat, amenities, footprints }
export function buildCotaGarages(root, o) {
  const group = new THREE.Group(); root.add(group);
  const GP = o.GPITCH, G0 = o.garage.a0, GN0 = o.garage.n0, GN1 = o.garage.n1, yb = trackY(-240), CEIL = yb + 5.15;
  const parts = [], lights = [];          // the street's (always drawn)
  const amen = o.amenities, race = o.race;
  const rep = lapTrace(o.mapPts);
  const TIM = canvasTex(1024, 576), TIM_MAT = new THREE.MeshBasicMaterial({ map: TIM.t, toneMapped: false });
  drawTiming(TIM, race);
  const garages = [];
  const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xd8d6d0 });

  // ================================================================ every garage
  TEAMS.forEach((team, t) => {
    const mid = G0 + t * GP + GP / 2, c1 = team.c[0], c2 = team.c[1], FY = trackY(mid) + 0.15, HC = CEIL - FY;   // (HC: the ceiling over this garage's floor)
    const uL = -GP / 2 + 0.42, uR = GP / 2 - (t === TEAMS.length - 1 ? 0.22 : 0.02);
    const rl = mulberry32(900 + t * 31);
    const parts = [], glass = [], lights = [], ceil = [];       // (this garage's own: drawn only when you are near it)
    const P = (geo, color, u, n, y, ry = 0, extra = {}) => { const [x, z] = A(mid + u, n); parts.push({ geo, color, x, y: FY + y, z, ry: YAW + ry, ...extra }); };
    const PG = (geo, u, n, y) => { const [x, z] = A(mid + u, n); glass.push({ geo, color: 0xffffff, x, y: FY + y, z, ry: YAW }); };
    const PL = (geo, color, u, n, y) => { const [x, z] = A(mid + u, n); lights.push({ geo, color, x, y: FY + y, z, ry: YAW }); };
    const block = (u, n, hn, hu, top) => { const [x, z] = A(mid + u, n); return addBlocker(x, z, YAW, hn, hu, FY + top, FY - 0.6); };
    const W = (u, n) => A(mid + u, n);
    const detail = new THREE.Group(); group.add(detail);
    const people = [], screensT = [[], []], screensTim = [], screensBC = [];
    const teamText = lum(c1) > 150 ? '#111111' : '#ffffff';
    const dark = lum(c1) < 40;                                      // (a black team: its trim colour does the work)
    const k1 = dark ? c2 : c1;

    // ---- the floor: walkable, an interior (the camera stays in), pale epoxy with the bays painted on
    { const [x, z] = W((uL + uR) / 2, (GN0 + GN1) / 2); addWalkable(x, z, YAW, (GN1 - GN0) / 2 - 0.25, (uR - uL) / 2, FY); addInterior(x, z, YAW, (GN1 - GN0) / 2 - 0.2, (uR - uL) / 2, FY, CEIL); }
    P(B(GN1 - GN0 - 0.5, 0.01, uR - uL), 0xc9ccd1, (uL + uR) / 2, (GN0 + GN1) / 2 + 0.05, 0.006);
    for (const s of [-1, 1]) {
      const u = s * BAY;
      for (const [dn, du, w, d] of [[49.0, 0, 0.12, 4.0], [57.4, 0, 0.12, 4.0], [53.2, -2.0, 8.4, 0.12], [53.2, 2.0, 8.4, 0.12]]) P(B(w, 0.012, d), k1, u + du, dn, 0.012);
      P(B(1.6, 0.011, 1.4), 0x2b2d31, u, 52.6, 0.012);                   // the jack pad
    }
    P(B(0.1, 0.012, uR - uL - 0.6), 0xf2c12e, (uL + uR) / 2, FRONT + 0.6, 0.012);   // the yellow line at the front

    // ---- the glass wall to the engineering room: a team-coloured dado, glass, a header with the team's name
    const segs = [[uL, -8.1], [-5.9, 5.9], [8.1, uR]];
    for (const [u0, u1] of segs) {
      const um = (u0 + u1) / 2, L = u1 - u0;
      P(B(0.14, 1.0, L), k1, um, PN, 0.5); P(B(0.16, 0.06, L), 0x8a8f96, um, PN, 1.02);
      PG(B(0.04, 1.6, L), um, PN, 1.85);
      for (let u = u0; u <= u1 + 0.01; u += L / Math.max(1, Math.round(L / 1.6))) P(B(0.08, 1.6, 0.06), 0x8a8f96, u, PN, 1.85);
      P(B(0.14, 0.08, L), 0x8a8f96, um, PN, 2.68);
      block(um, PN, 0.12, L / 2, 2.8);
    }
    P(B(0.14, HC - 2.72, uR - uL), dark ? 0x1b1d22 : 0x2b2d31, (uL + uR) / 2, PN, 2.72 + (HC - 2.72) / 2);
    sign(detail, team.name.toUpperCase() + ' · ' + team.car, hex(k1), lum(k1) > 150 ? '#111111' : '#ffffff', 11, 0.7, ...((([x, z]) => [x, FY + HC - 0.6, z])(W(0, PN - 0.09))), FACE_MN, { lit: true, px: 2048 });
    // over each bay a screen for the crew (the TV), facing the car
    for (const s of [-1, 1]) { const [x, z] = W(s * BAY, PN - 0.1); screensBC.push({ w: 2.0, h: 1.12, x, y: FY + 3.45, z, ry: FACE_MN }); P(B(0.05, 1.2, 2.1), 0x111214, s * BAY, PN - 0.07, 3.45); }
    for (const s of [-1, 1]) { const [x, z] = W(s * 4.2, PN - 0.1); screensTim.push({ w: 1.9, h: 1.07, x, y: FY + 3.45, z, ry: FACE_MN }); P(B(0.05, 1.15, 2.0), 0x111214, s * 4.2, PN - 0.07, 3.45); }

    // ---- the engineering room: row A at the glass (facing the cars), row B against the back wall (the timing wall)
    const row = (nDesk, nSeat, face, ranges, rowB) => {
      const deskN = nDesk, sgn = face === FACE_MN ? -1 : 1;
      for (const [u0, u1] of ranges) {
        const L = u1 - u0, um = (u0 + u1) / 2, seats = Math.floor(L / 1.45);
        P(B(0.72, 0.05, L), 0xe9e7e2, um, deskN, 0.74); P(B(0.66, 0.68, 0.05), 0x5a5f66, um, deskN, 0.36);
        for (const e of [u0 + 0.05, u1 - 0.05]) P(B(0.68, 0.72, 0.05), 0x5a5f66, e, deskN, 0.36);
        P(B(0.04, 0.3, L), k1, um, deskN - sgn * 0.34, 0.58);                         // a team stripe on the desk front
        for (let k = 0; k < seats; k++) {
          const u = u0 + (k + 0.5) * L / seats;
          // three screens on arms: timing (left), telemetry (middle), TV (right), turned to the engineer
          for (const [du, kind, rot] of [[-0.56, 'tim', 0.28], [0, 'tel', 0], [0.56, 'bc', -0.28]]) {
            const nn = deskN + sgn * 0.18 + Math.abs(du) * 0.12 * sgn, ry = (sgn < 0 ? FACE_N : FACE_MN) + rot * (sgn < 0 ? -1 : 1);   // (turned to face the engineer)
            const [x, z] = W(u + du, nn), sp = { w: 0.52, h: 0.3, x: x + Math.sin(ry) * 0.016, y: FY + 1.07, z: z + Math.cos(ry) * 0.016, ry };
            (kind === 'tim' ? screensTim : kind === 'bc' ? screensBC : screensT[k % 2]).push(sp);
            parts.push({ geo: B(0.55, 0.33, 0.025), color: 0x111214, x, y: FY + 1.07, z, ry });
          }
          P(CY(0.02, 0.02, 0.28, 8), 0x3a3d42, u, deskN + sgn * 0.27, 0.9); P(B(0.08, 0.015, 0.25), 0x3a3d42, u, deskN + sgn * 0.27, 0.77);
          P(B(0.16, 0.015, 0.42), 0x1d1f24, u, deskN - sgn * 0.05, 0.775);                    // keyboard
          P(B(0.07, 0.03, 0.1), 0x1d1f24, u + 0.32, deskN - sgn * 0.05, 0.78);                 // mouse
          // the chair, and the engineer on it (most seats are taken)
          const cn = nSeat;
          P(B(0.48, 0.08, 0.48), 0x1d1f24, u, cn, 0.46); P(B(0.08, 0.6, 0.46), 0x1d1f24, u, cn - sgn * 0.25, 0.8); P(CY(0.03, 0.03, 0.4, 8), 0x8a8f96, u, cn, 0.22);
          for (let j = 0; j < 5; j++) { const ang = j * Math.PI * 2 / 5; P(B(0.04, 0.03, 0.3), 0x2b2d31, u + Math.cos(ang) * 0.13, cn + Math.sin(ang) * 0.13, 0.03, -ang); }
          if (rl() < 0.86) { const [x, z] = W(u, cn - sgn * 0.08); bake(people, { shirt: rl() < 0.8 ? c1 : 0xf4f4f4, pants: 0x1b1d22, skin: SKIN[Math.floor(rl() * 4)], hair: HAIR[Math.floor(rl() * 5)], headset: c2 === 0xf4f4f4 || c2 === 0xf2f2f2 ? 0x2b2d31 : c2 }, 'sit', x, FY - 0.02, z, face); }
        }
        block(um, deskN - sgn * 0.45, 0.82, L / 2, 1.1);          // (the desk and its chairs)
      }
    };
    row(PN + 0.5, PN + 1.45, FACE_MN, [[uL + 0.4, -8.6], [-5.4, 5.4], [8.6, uR - 0.4]]);
    row(GN1 - 0.95, GN1 - 1.95, FACE_N, [[uL + 0.4, -9.4], [-4.6, 4.6], [9.4, uR - 0.4]], true);
    // the timing wall over row B, the run plan board, the room's lights
    for (const u of [-14.5, 14.5]) { const [x, z] = W(u, GN1 - 0.42); screensTim.push({ w: 3.4, h: 1.9, x, y: FY + 2.35, z, ry: FACE_MN }); P(B(0.06, 2.0, 3.5), 0x111214, u, GN1 - 0.38, 2.35); }
    { const [x, z] = W(0, GN1 - 0.42); screensBC.push({ w: 3.4, h: 1.9, x, y: FY + 2.35, z, ry: FACE_MN }); P(B(0.06, 2.0, 3.5), 0x111214, 0, GN1 - 0.38, 2.35); }
    sign(detail, 'RUN PLAN · FP1 INSTALL LAP · AERO RUNS · LONG RUN ON THE MEDIUMS · PIT STOP PRACTICE', '#f4f4f4', '#1b1d22', 2.6, 0.5, ...((([x, z]) => [x, FY + 2.0, z])(W(uL + 0.08, 61.2))), FACE_A, { px: 1024 });
    for (const n of [59.8, 62.6]) for (let u = -18; u <= 18; u += 6) PL(B(0.5, 0.03, 2.2), 0xfdf8ec, u, n, HC - 0.06);
    // the back wall inside: a team-coloured band; the doorways have frames
    P(B(0.05, 0.9, uR - uL), k1, (uL + uR) / 2, GN1 - 0.215, 0.45);
    for (const du of GARAGE_DOORS) { for (const s of [-1, 1]) P(B(0.5, GARAGE_DOOR_H, 0.08), 0x3a3d42, du + s * (GARAGE_DOOR_W / 2 + 0.04), GN1, GARAGE_DOOR_H / 2); P(B(0.5, 0.1, GARAGE_DOOR_W + 0.16), 0x3a3d42, du, GN1, GARAGE_DOOR_H + 0.05); }

    // ---- the side walls of the bays: roll cabinets, tool boards, spare wings, tyres in their blankets
    for (const s of [-1, 1]) {
      const uw = s < 0 ? uL : uR, inward = -s;                  // the wall, and which way is into the garage
      const um = uw + inward * 0.38;
      // a team-coloured band along the wall and the team's name
      P(B(PN - GN0 - 1.0, 1.2, 0.04), k1, uw + inward * 0.03, (GN0 + PN) / 2, 3.2);
      sign(detail, team.name.toUpperCase(), hex(k1), lum(k1) > 150 ? '#111111' : '#ffffff', 6, 0.8, ...((([x, z]) => [x, FY + HC - 0.85, z])(W(uw + inward * 0.06, 50.5))), s < 0 ? FACE_A : FACE_MA, { lit: false, px: 1024 });
      // three roll cabinets: body, drawers, a steel top; a laptop and a wheel nut tray on top
      for (let k = 0; k < 3; k++) {
        const n = 46.6 + k * 2.05;
        P(B(1.9, 1.0, 0.62), dark ? 0x2b2d31 : c1, um, n, 0.55); P(B(1.94, 0.04, 0.66), 0xc9ccd1, um, n, 1.07);
        for (let j = 0; j < 5; j++) P(B(1.8, 0.012, 0.012), 0x1b1d22, um + inward * 0.315, n, 0.25 + j * 0.16);
        for (const dn of [-0.7, 0.7]) P(CY(0.05, 0.05, 0.04, 10), 0x1b1d22, um, n + dn, 0.05, 0, { rz: Math.PI / 2 });
        if (k === 1) { P(B(0.34, 0.02, 0.24), 0x3a3d42, um, n - 0.4, 1.1); P(B(0.02, 0.22, 0.33), 0x3a3d42, um - inward * 0.11, n - 0.4, 1.21, 0, { rz: inward * 0.25 }); }
        else P(B(0.3, 0.06, 0.4), 0x8a8f96, um, n + 0.3, 1.12);
      }
      block(um, 48.65, 3.2, 0.36, 1.15);
      // the tool board over them: a dark panel with the tools' outlines
      P(B(5.8, 1.3, 0.04), 0x2b2d31, uw + inward * 0.03, 48.65, 1.9);
      for (let j = 0; j < 14; j++) P(B(0.04 + (j % 3) * 0.03, 0.28 + (j % 4) * 0.06, 0.02), [0xd9dbe0, 0xc8102e, 0xf2c12e][j % 3], uw + inward * 0.06, 46.2 + j * 0.36, 1.9);
      // spare front wings on brackets, high up
      for (const [n, y] of [[47.2, 2.95], [50.4, 2.95]]) {
        P(B(1.9, 0.035, 0.36), k1, uw + inward * 0.25, n, y); P(B(1.8, 0.03, 0.2), 0x1b1d22, uw + inward * 0.36, n, y + 0.07);
        for (const e of [-0.95, 0.95]) P(B(0.03, 0.22, 0.38), 0x1b1d22, uw + inward * 0.25, n + e, y + 0.08, Math.PI / 2);
        P(B(0.06, 0.06, 0.3), 0x5a5f66, uw + inward * 0.12, n, y - 0.05);
      }
      // a tyre rack: two shelves of four, in their blankets (team colour), the compound on a tag
      { const n0 = 54.3, ur = uw + inward * 0.55;
        for (const e of [53.75, 57.45]) for (const du of [-0.42, 0.42]) P(B(0.04, 1.85, 0.04), 0x5a5f66, ur + du, e, 0.93);
        for (const y of [0.05, 0.85]) P(B(0.92, 0.04, 3.8), 0x5a5f66, ur, (53.75 + 57.45) / 2, y + 0.02);
        for (let sh = 0; sh < 2; sh++) for (let k = 0; k < 4; k++) {
          const n = n0 + k * 0.82, y = 0.4 + sh * 0.8, comp = ['S', 'M', 'H'][(k + sh + t) % 3];
          P(CY(0.36, 0.36, 0.38, 22), k % 2 ? c2 : (dark ? 0x2b2d31 : c1), ur, n, y, 0, { rx: Math.PI / 2 });
          P(CY(0.2, 0.2, 0.4, 16), 0x17181b, ur, n, y, 0, { rx: Math.PI / 2 });
          P(B(0.02, 0.14, 0.1), TYRES[comp] ? new THREE.Color(TYRES[comp].col).getHex() : 0xffffff, ur + inward * 0.2, n, y + 0.2);
        }
        block(ur, (53.75 + 57.45) / 2, 1.9, 0.5, 1.9);
      }
      // a fire extinguisher at the wall by the front
      P(CY(0.09, 0.09, 0.55, 14), 0xc8102e, uw + inward * 0.2, 45.9, 0.3); P(B(0.05, 0.1, 0.05), 0x1b1d22, uw + inward * 0.2, 45.9, 0.62);
    }
    // ---- over each bay: a boom from the glass wall with the air lines, a screen for the driver
    for (const s of [-1, 1]) {
      const u = s * BAY;
      P(B(10.5, 0.18, 0.22), 0x2b2d31, u, 52.8, HC - 0.55); P(B(0.12, 0.5, 0.12), 0x2b2d31, u, 47.7, HC - 0.25); P(B(0.12, 0.5, 0.12), 0x2b2d31, u, 57.9, HC - 0.25);
      for (const [dn, col] of [[51.0, 0xf2c12e], [54.4, 0x2b6fd8]]) { P(CY(0.018, 0.018, HC - 0.55 - 1.9, 8), col, u + 0.25, dn, (HC - 0.55 + 1.9) / 2); P(B(0.08, 0.12, 0.08), 0x8a8f96, u + 0.25, dn, 1.9); }
      // the wheel guns on their hoses at the bay's four corners, the front and rear jacks by the walls of the bay
      for (const [du, dn] of [[-1.5, 50.2], [1.5, 50.2], [-1.5, 55.6], [1.5, 55.6]]) { P(B(0.14, 0.2, 0.34), 0x1b1d22, u + du * 1.35, dn, 0.12); P(CY(0.05, 0.05, 0.16, 12), 0xc9ccd1, u + du * 1.35, dn - 0.22, 0.12, 0, { rx: Math.PI / 2 }); }
      P(B(0.24, 0.24, 1.6), 0xc8102e, u + s * 3.1, 46.4, 0.13); P(B(0.5, 0.1, 0.4), 0x1b1d22, u + s * 3.1, 47.3, 0.08);
      for (const e of [-0.6, 0.6]) P(CY(0.07, 0.07, 0.06, 12), 0x17181b, u + s * 3.1 + e * 0.3, 45.75, 0.07, 0, { rz: Math.PI / 2 });
      block(u + s * 3.1, 46.6, 0.95, 0.3, 0.4);
    }
    // the ceiling (evenly lit, as the motorhomes' are: in shade it goes olive under the sky's light)
    { const [x, z] = W((uL + uR) / 2, (GN0 + GN1) / 2); ceil.push({ geo: B(GN1 - GN0 - 0.4, 0.04, uR - uL), color: 0xffffff, x, y: CEIL - 0.03, z, ry: YAW }); }
    // the bays' lights
    for (const n of [46.5, 50.5, 54.5]) for (let u = -18; u <= 18; u += 4.5) PL(B(0.6, 0.03, 1.8), 0xfdf8ec, u, n, HC - 0.06);

    // ---- the front onto the pit lane: posts and belts, solid; each bay's belt drops while its car moves
    const posts = [], bayBelts = [new THREE.Group(), new THREE.Group()];
    const postUs = []; for (let u = uL + 0.4; u <= uR - 0.39; u += (uR - uL - 0.8) / 14) postUs.push(u);
    for (const u of postUs) { P(CY(0.03, 0.035, 0.95, 10), 0x2b2d31, u, FRONT, 0.48); P(CY(0.16, 0.16, 0.03, 16), 0x2b2d31, u, FRONT, 0.015); P(CY(0.045, 0.045, 0.07, 10), 0xc9ccd1, u, FRONT, 0.98); }
    const beltMat = new THREE.MeshLambertMaterial({ color: k1 });
    for (let k = 0; k < postUs.length - 1; k++) {
      const u0 = postUs[k], u1 = postUs[k + 1], um = (u0 + u1) / 2, [x, z] = W(um, FRONT);
      const m = new THREE.Mesh(B(0.012, 0.06, u1 - u0 - 0.08), beltMat); m.position.set(x, FY + 0.92, z); m.rotation.y = YAW;
      const bay = Math.abs(um + BAY) < 2.6 ? 0 : Math.abs(um - BAY) < 2.6 ? 1 : -1;
      (bay >= 0 ? bayBelts[bay] : detail).add(m);
    }
    for (const g of bayBelts) detail.add(g);
    block((uL + uR) / 2, FRONT, 0.15, (uR - uL) / 2, 1.1);
    sign(detail, 'PIT LANE · TEAM CREW ONLY', '#17181b', '#f2c12e', 1.6, 0.26, ...((([x, z]) => [x, FY + 0.92, z])(W(0, FRONT - 0.03))), FACE_N, { lit: false, px: 512 });

    // ---- the crew: round each car when it is in, waiting at the front of the garage when it is out
    const crewIn = [[], []];
    const crewLook = () => ({ shirt: rl() < 0.7 ? c1 : c2 === 0xf4f4f4 || c2 === 0xf2f2f2 ? 0xf2f2f2 : 0x1b1d22, pants: dark ? 0x2b2d31 : 0x1b1d22, skin: SKIN[Math.floor(rl() * 4)], hair: HAIR[Math.floor(rl() * 5)], cap: rl() < 0.5 ? (dark ? c2 : c1) : null, headset: rl() < 0.5 ? 0x2b2d31 : null });
    for (const s of [0, 1]) {
      const u = (s ? 1 : -1) * BAY;
      for (const [du, dn, f] of [[-1.85, 51.6, FACE_A], [1.85, 52.4, FACE_MA], [-1.85, 54.6, FACE_A], [0.6, 57.1, FACE_MN]]) { const [x, z] = W(u + du, dn); bake(crewIn[s], crewLook(), 'stand', x, FY, z, f + (rl() - 0.5) * 0.4); }
    }
    const crewMesh = (list) => { const m = new THREE.Mesh(mergeParts(list), PART_MAT); m.castShadow = true; detail.add(m); return m; };
    const crew = [0, 1].map((s) => ({ inM: crewMesh(crewIn[s]) }));
    // the pit crew's chairs (steel frame, team-coloured seat and back) and the 24 of them sitting on them in their overalls
    const pitLook = (k) => ({ shirt: k1, pants: dark ? 0x2b2d31 : k1, skin: SKIN[(k * 7 + t) % 4], hair: HAIR[(k * 3 + t) % 5], headset: k % 3 === 0 ? 0x2b2d31 : null, cap: k % 3 === 1 ? (dark ? c1 : c2) : null });
    const seated = [];
    CREW_CHAIRS.forEach(([u, n], k) => {
      P(B(0.46, 0.06, 0.46), k1, u, n, 0.45); P(B(0.06, 0.5, 0.44), dark ? 0x2b2d31 : k1, u, n + 0.24, 0.74);
      for (const [du, dn] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) P(B(0.03, 0.44, 0.03), 0x8a8f96, u + du, n + dn, 0.22);
      const [x, z] = W(u, n + 0.06); bake(seated, pitLook(k), 'sit', x, FY - 0.03, z, FACE_MN);
    });
    for (const sg of [-1, 1]) block(sg * 3.45, 49.95, 1.05, 2.55, 1.0);       // (the two blocks of chairs)
    const seatM = crewMesh(seated);
    // far away (or when your crew is busy at another box): the crew standing round the car in its box, one mesh per box
    const standM = [0, 1].map((m) => {
      const bp = race.boxPose(t, m), list = [];
      if (!bp) return null;
      PIT_CREW.forEach((r, k) => { const x = bp.x + bp.fx * r.f + bp.sx * r.s, z = bp.z + bp.fz * r.f + bp.sz * r.s, lx = bp.x + bp.fx * r.lf + bp.sx * r.ls, lz = bp.z + bp.fz * r.lf + bp.sz * r.ls;
        bake(list, pitLook(k), 'stand', x, bp.y + 0.02, z, Math.atan2(lx - x, lz - z)); });
      const mm = crewMesh(list); mm.visible = false; return mm;
    });
    if (people.length) { const m = new THREE.Mesh(mergeParts(people), PART_MAT); detail.add(m); }
    // a car standing in its bay is solid to walk into
    const carBlocks = [-1, 1].map((s) => block(s * BAY, 53.0, 2.9, 1.0, 1.0));
    // the screens
    const telT = [canvasTex(512, 288), canvasTex(512, 288)];
    const telM = telT.map((T) => new THREE.MeshBasicMaterial({ map: T.t, toneMapped: false }));
    for (const k of [0, 1]) { const m = planeMesh(screensT[k], telM[k]); if (m) detail.add(m); }
    { const m = planeMesh(screensTim, TIM_MAT); if (m) detail.add(m); }
    if (o.bcMat) { const m = planeMesh(screensBC, o.bcMat); if (m) detail.add(m); }
    const cars = race.cars.filter((c) => c.teamIndex === t).sort((p, q) => (p.mate || 0) - (q.mate || 0));
    telT.forEach((T, k) => drawTelemetry(T, team, cars[k], [], rep, k * 0.37));
    o.footprints && o.footprints.push([mid, (GN0 + GN1) / 2, GP / 2, (GN1 - GN0) / 2]);

    // ---- E: the race engineers, the mechanics
    { const [x, z] = W(0, 61.3);
      amen.push({ x, z, y: FY, r: 2.4, kind: 'engineers', label: `📈 Press E — look over the ${team.name} engineers' shoulders`, use: (c) => {
        const order = race.order ? race.order() : race.cars;
        const words = cars.map((q) => { const h = hist.get(q) || [], top = Math.round(Math.max(0, ...h.map((e) => e.v)) * 3.6);
          return q.gar ? `${q.code} is in the garage: tyres in blankets at 80°C, last lap ${fmtLap(rep.lap * (1 + ((q.num * 13) % 7) / 1000))}`
            : `${q.code} P${order.indexOf(q) + 1} on ${(TYRES[q.tyre] || {}).name || q.tyre} tyres${top ? `, top speed ${top} km/h` : ''}`; }).join(' · ');
        c.toast(`📈 ${team.name} engineers: ${words}. Every line on these screens comes from hundreds of sensors on the car.`, 8000);
      } }); }
    const FACTS = [
      'A pit stop takes about 2 seconds: around 20 of us change all four tyres at once.',
      'The car in its bay sits on the jack pad. Front jack, rear jack, four wheel guns, one nut on each wheel.',
      'The tyres wait in their blankets at about 80°C so they grip from the very first corner.',
      'The steering wheel has more than 20 buttons and dials: radio, drinks, brake balance, engine modes.',
      'The engineers behind the glass watch the car\'s sensors live: speeds, temperatures, pressures, the battery.',
      'Those spare front wings on the wall are ready in case of a bump. We can change a nose in about 10 seconds.',
    ];
    let fact = t;
    for (const s of [-1, 1]) { const [x, z] = W(s * (BAY + 2.9), 52.8);
      amen.push({ x, z, y: FY, r: 2.2, kind: 'mechanics', label: `🔧 Press E — ask the ${team.name} mechanics about the car`, use: (c) => c.toast('🔧 ' + FACTS[fact++ % FACTS.length], 7000) }); }

    { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; detail.add(m); }
    { const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; detail.add(gm); }
    detail.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT)); detail.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
    garages.push({ t, team, mid, FY, detail, crew, seatM, standM, pitLook, belts: bayBelts, carBlocks, cars, telT, x: W(0, 54)[0], z: W(0, 54)[1], uL, uR });
  });

  // ================================================================ the paddock street and the outside of the garages
  buildStreet(group, o, parts, lights);

  // ---- finish: one mesh of everything static, glass, lights
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));

  // ================================================================ the mechanics who walk about (in the garage you are in)
  const crewRigs = [];
  const rr = mulberry32(4242);
  for (let k = 0; k < 5; k++) {
    const rig = makeRig(), h = new THREE.Group(); h.add(rig.root); rig.root.scale.setScalar(0.64 + rr() * 0.02); group.add(h); h.visible = false;
    h.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    crewRigs.push({ rig, h, garage: -1, path: [], wait: rr() * 3, u: 0, n: 0, yaw: 0 });
  }
  // places they go: the cabinets, the tyre racks, beside each car, the doorways in the glass, the front
  const SPOTS = (g) => [[g.uL + 1.4, 47.5, 1], [g.uL + 1.4, 49.8, 1], [g.uR - 1.4, 47.5, -1], [g.uR - 1.4, 49.8, -1], [g.uL + 1.4, 55.6, 1], [g.uR - 1.4, 55.6, -1],
    [-BAY - 2.2, 52.0, 2], [-BAY + 2.2, 53.0, -2], [BAY - 2.2, 52.0, 2], [BAY + 2.2, 53.0, -2], [-7, 57.3, 0], [7, 57.3, 0], [0, 47.0, 0], [-0.3, 48.2, 0], [0.3, 46.4, 0]];
  const CORR = 57.25;          // they cross the garage between the cars' noses and the glass
  const route = (g, from, to) => (Math.abs(from[0] - to[0]) < 3.5 ? [to] : [[from[0], CORR], [to[0], CORR], to]);
  function assign(g) {
    crewRigs.forEach((c, k) => {
      c.garage = g.t; const sp = SPOTS(g), s = sp[(k * 3 + g.t) % sp.length];
      c.u = s[0]; c.n = s[1]; c.path = []; c.wait = rr() * 4; c.h.visible = true;
      const look = { shirt: k % 3 === 2 ? 0xf2f2f2 : g.team.c[0], pants: 0x1b1d22, skin: SKIN[k % 4], hair: HAIR[k % 5], shoes: 0x111111, shortSleeve: k % 2 === 0, hatStyle: k % 2 ? 'cap' : 'none', hatColor: g.team.c[1] };
      dressRig(c.rig, look); c.h.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    });
  }

  // ================================================================ the pit crew who run out (in the garage nearest you)
  const pool = { g: null, rigs: [], out: [false, false], bay: 0 };
  const TYRE_GEO = (() => { const g = mergeGeometries([CY(0.36, 0.36, 0.36, 22).rotateZ(Math.PI / 2), CY(0.2, 0.2, 0.37, 14).rotateZ(Math.PI / 2)].map((x) => x.toNonIndexed())); return g; })();
  const tyreMats = { K: new THREE.MeshLambertMaterial({ color: 0x17181b }) };
  for (const [kk, v] of Object.entries(TYRES)) tyreMats[kk] = new THREE.MeshLambertMaterial({ color: new THREE.Color(v.col).multiplyScalar(0.85) });
  const rp = mulberry32(777);
  for (let k = 0; k < PIT_CREW.length; k++) {
    const rig = makeRig(), h = new THREE.Group(); h.add(rig.root); rig.root.scale.setScalar(0.63 + rp() * 0.03); group.add(h); h.visible = false;
    // the tyre they carry: black, with the compound's colour on the sidewall (a ring)
    const tyre = new THREE.Group(); tyre.add(new THREE.Mesh(TYRE_GEO, tyreMats.K)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 24).rotateY(Math.PI / 2), tyreMats.S); ring.position.x = 0.19; tyre.add(ring);
    const ring2 = ring.clone(); ring2.position.x = -0.19; tyre.add(ring2); tyre.position.set(0, 1.0, 0.5); tyre.visible = false; h.add(tyre);
    h.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    pool.rigs.push({ rig, h, tyre, rings: [ring, ring2], role: PIT_CREW[k], k, x: 0, y: 0, z: 0, yaw: 0, path: [], leg: 'chair', wait: 0, pose: 'sit', carry: null, speed: 0 });
  }
  // a garage spot (u along the straight from the garage's middle, n across) in the world
  const gW = (g, u, n) => A(g.mid + u, n);
  const slot = (g, bay, r, which) => { const bp = race.boxPose(g.t, bay), [f, s2] = which === 'wait' && r.wait ? r.wait : which === 'aside' && r.aside ? r.aside : [r.f, r.s];
    return { x: bp.x + bp.fx * f + bp.sx * s2, z: bp.z + bp.fz * f + bp.sz * s2, y: bp.y + 0.02, lx: bp.x + bp.fx * r.lf + bp.sx * r.ls, lz: bp.z + bp.fz * r.lf + bp.sz * r.ls }; };
  const gates = (g, bay, k) => { const u = (bay ? 1 : -1) * BAY + ((k % 6) - 2.5) * 0.8, [xi, zi] = gW(g, u, 46.3), [xo, zo] = gW(g, u, 43.6); return [{ x: xi, z: zi, y: g.FY }, { x: xo, z: zo, y: race.boxPose(g.t, bay).y + 0.02 }]; };
  const chair = (g, k) => { const [u, n] = CREW_CHAIRS[k], [x, z] = gW(g, u, n + 0.06), [lx, lz] = gW(g, u, n - 2); return { x, z, y: g.FY - 0.03, lx, lz, chair: true }; };
  // the poses that animateHuman does not do: sitting on a chair, kneeling at a wheel, holding a tyre in both arms
  function pose(r, kind) {
    const R = r.rig, legs = (hp, kn, y) => { for (const l of [R.legL, R.legR]) { l.rotation.set(hp, 0, 0); l.userData.knee.rotation.x = kn; l.userData.ankle.rotation.x = -(hp + kn); } R.root.position.set(0, y, 0); };
    if (kind === 'sit') { legs(-1.5, 1.5, -0.39); R.chest.rotation.set(0.05, 0, 0); for (const a of [R.armL, R.armR]) { a.rotation.set(-0.55, 0, 0); a.userData.elbow.rotation.x = -0.9; } }
    else if (kind === 'kneel') { legs(-1.2, 2.0, -0.39); R.chest.rotation.set(0.5, 0, 0); for (const a of [R.armL, R.armR]) { a.rotation.set(-1.25, 0, 0); a.userData.elbow.rotation.x = -0.5; } }
    else if (kind === 'lean') { legs(-0.45, 0.8, -0.1); R.chest.rotation.set(0.45, 0, 0); for (const a of [R.armL, R.armR]) { a.rotation.set(-1.0, 0, 0); a.userData.elbow.rotation.x = -0.3; } }
    R.hips.rotation.set(0, 0, 0); R.head.rotation.set(kind === 'kneel' ? -0.3 : 0, 0, 0);
  }
  const holdArms = (R) => { for (const a of [R.armL, R.armR]) { a.rotation.x = -0.95; a.userData.elbow.rotation.x = -1.05; } };
  function assignPool(g) {
    pool.g = g; pool.out = [false, false];
    pool.rigs.forEach((r) => {
      const ch = chair(g, r.k); Object.assign(r, { x: ch.x, y: ch.y, z: ch.z, yaw: Math.atan2(ch.lx - ch.x, ch.lz - ch.z), path: [], leg: 'chair', pose: 'sit', carry: null, wait: 0 });
      // pit crews wear the team's overalls and a helmet out in the pit lane
      dressRig(r.rig, { shirt: g.pitLook(r.k).shirt, pants: g.pitLook(r.k).pants, skin: g.pitLook(r.k).skin, hair: g.pitLook(r.k).hair, shoes: 0x111111, shortSleeve: false, hatStyle: 'racing', hatColor: g.team.c[1] === 0xf4f4f4 || g.team.c[1] === 0xf2f2f2 ? g.team.c[0] : g.team.c[1] });
      r.h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); r.h.visible = true;
    });
  }
  function releasePool() { for (const r of pool.rigs) r.h.visible = false; if (pool.g) pool.g.seatM.visible = true; pool.g = null; pool.out = [false, false]; }
  function pitCrews(dt, close, px, pz) {
    if (!race.crews || !race.boxPose(0, 0)) return;
    // the far crews: sitting, or standing round the car at their box
    for (const g of garages) {
      const cr = race.crews[g.t], atBox = cr.phase === 'run' || cr.phase === 'wait' || cr.phase === 'work';
      const mine = pool.g === g;
      g.seatM.visible = !mine && !atBox;
      g.standM.forEach((m, k) => { if (m) m.visible = !mine && atBox && cr.bay === k; });
    }
    // which crew gets the real people: a busy one within 160 m of you (the nearest); keep it until they are all sat down again
    let want = pool.g;
    if (close && px != null) {
      let best = null, bd = 160;
      for (const g of garages) { const cr = race.crews[g.t]; if (cr.phase === 'seat') continue; const d = Math.hypot(px - g.x, pz - g.z); if (d < bd) { bd = d; best = g; } }
      if (pool.g) { const home = pool.rigs.every((r) => r.leg === 'chair'), cr = race.crews[pool.g.t]; if (home && cr.phase === 'seat') want = best; else if (Math.hypot(px - pool.g.x, pz - pool.g.z) > 220) want = best; }
      else want = best;
    } else want = null;
    if (want !== pool.g) { releasePool(); if (want) assignPool(want); }
    if (!pool.g) return;
    const g = pool.g, cr = race.crews[g.t], car = cr.car, bay = cr.bay ?? 0;
    const atBox = cr.phase === 'run' || cr.phase === 'wait' || cr.phase === 'work', workT = cr.phase === 'work' ? race.clock - cr.t : -1;
    pool.out = [false, false];
    for (const r of pool.rigs) {
      const role = r.role;
      // where should this one be going?
      if (atBox && (r.leg === 'chair' || r.leg === 'home' || ((r.leg === 'box' || r.leg === 'there') && r.bay !== bay))) {
        const [gi, go] = gates(g, bay, r.k), sp = slot(g, bay, role, 'wait');
        const fromChair = r.leg === 'chair';
        r.path = r.leg === 'box' || r.leg === 'there' ? [sp] : [gi, go, sp]; r.bay = bay; r.leg = 'box'; r.wait = fromChair ? 0.2 + (r.k % 6) * 0.07 : 0; r.speed = 5.4; r.inJob = false;
        r.carry = role.kind === 'on' ? (car && car.nextTyre) || 'M' : null;
      } else if (!atBox && (r.leg === 'box' || r.leg === 'there')) {
        const [gi, go] = gates(g, r.bay, r.k), ch = chair(g, r.k), aside = role.aside ? [slot(g, r.bay, role, 'aside')] : [];
        r.path = [...aside, go, gi, ch]; r.leg = 'home'; r.speed = 2.3;
        r.wait = role.s < -0.5 && !role.aside ? 2.4 : 0;                    // (the fast-lane side waits for the car to go by)
        if (role.kind === 'off') r.carry = r.oldTyre || 'M';
        if (role.kind === 'on') r.carry = null;
      }
      // standing up when the call comes
      const standing = cr.phase !== 'seat' || r.leg !== 'chair';
      // the work at the box: move from the waiting spot to the job, the tyres come off and go on
      if (r.leg === 'there' && cr.phase === 'work' && role.wait && !r.inJob) { r.path = [slot(g, bay, role, 'job')]; r.leg = 'box'; r.speed = 3; r.inJob = true; }
      if (cr.phase === 'work') {
        if (role.kind === 'off' && workT > 0.7 && !r.carry) { r.carry = car ? car.tyre : 'M'; r.oldTyre = r.carry; }
        if (role.kind === 'on' && workT > 1.3) r.carry = null;
      }
      // move along the path
      let moving = 0;
      if (r.wait > 0) r.wait -= dt;
      else if (r.path.length) {
        const p = r.path[0], dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz);
        if (d < 0.06) { r.x = p.x; r.z = p.z; r.y = p.y; r.path.shift(); if (!r.path.length) { r.leg = r.leg === 'box' ? 'there' : 'chair'; r.inJob = r.leg === 'there' ? r.inJob : false; if (p.chair) r.carry = null; } }
        else { const st = Math.min(d, r.speed * dt); r.x += dx / d * st; r.z += dz / d * st; r.y += (p.y - r.y) * Math.min(1, st / Math.max(d, 0.01)); r.yaw = Math.atan2(dx, dz); moving = r.speed; }
      }
      if (r.leg === 'box' || r.leg === 'there' || (r.leg === 'home' && r.path.length > 2)) pool.out[r.bay ?? bay] = true;
      // face the job when there; face the pit lane on the chair
      if (!moving) {
        const tgt = r.leg === 'there' ? slot(g, r.bay, role, 'job') : r.leg === 'chair' ? chair(g, r.k) : null;
        if (tgt) { const want2 = Math.atan2(tgt.lx - r.x, tgt.lz - r.z); let dd = want2 - r.yaw; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; r.yaw += dd * Math.min(1, dt * 8); }
      }
      // (standing up off the chair: a step forward of it, not in it)
      const off = r.leg === 'chair' && standing && !r.path.length ? 0.45 : 0;
      r.h.position.set(r.x + Math.sin(r.yaw) * off, r.y + (off ? 0.03 : 0), r.z + Math.cos(r.yaw) * off); r.h.rotation.y = r.yaw;
      // the body
      const R = r.rig;
      if (moving) { animateHuman(R, { speed: moving, held: !!r.carry }, dt); if (r.carry) holdArms(R); }
      else if (r.leg === 'chair' && !standing) pose(r, 'sit');
      else if (r.leg === 'there' && cr.phase === 'work' && (role.kind === 'gun' || role.kind === 'stab')) pose(r, 'kneel');
      else if (r.leg === 'there' && cr.phase === 'work' && (role.kind === 'jack' || role.kind === 'wing')) pose(r, 'lean');
      else { settleHuman(R, dt); if (r.carry) holdArms(R); }
      r.tyre.visible = !!r.carry; if (r.carry) for (const m of r.rings) m.material = tyreMats[r.carry] || tyreMats.M;
    }
  }

  // ================================================================ the paddock shuttle and the people walking about
  const life = buildStreetLife(group, o);

  // ================================================================ each frame
  const hist = new Map(); race.cars.forEach((c) => hist.set(c, []));
  let sampleT = 0, telT = 0, timT = 0, near = null, phase = 0;
  const prevV = new Map();
  const out = {
    garages, life, hist, rep, crewRigs,
    update(dt, close, px, pz) {
      // the telemetry history: every car's speed, throttle and brake, five times a second
      sampleT -= dt;
      if (sampleT <= 0) {
        sampleT = 0.2;
        for (const c of race.cars) {
          const h = hist.get(c), v = c.gar || c.gone ? 0 : c.v || 0, pv = prevV.get(c) ?? v, acc = (v - pv) / 0.2; prevV.set(c, v);
          if (c.gar || c.gone) { if (h.length) h.length = 0; continue; }
          h.push({ v, thr: acc > -1 ? Math.min(1, 0.55 + acc * 0.1 + (v > 75 ? 0.45 : 0)) : 0, brk: acc < -4 ? Math.min(1, -acc / 40) : 0 });
          if (h.length > 160) h.splice(0, h.length - 160);
        }
      }
      life.update(dt, close, px, pz);
      // the belts, the crews and the solid cars follow what each car is doing (cheap: 22 cars)
      for (const g of garages) for (const k of [0, 1]) {
        const c = g.cars[k], parked = !!(c && c.gar && c.gar.mode === 'parked' && !c.gone), moving = !!(c && c.gar && c.gar.mode !== 'parked');
        const cr = race.crews && race.crews[g.t], out = !!(cr && cr.phase !== 'seat' && cr.phase !== 'ready' && cr.bay === k);
        g.belts[k].visible = !moving && !out && !(pool.g === g && pool.out[k]); g.crew[k].inM.visible = parked;
        g.carBlocks[k].topY = parked ? g.FY + 1.0 : -Infinity;
      }
      // the pit crews: the one nearest you as 24 real people who run, kneel and carry tyres; the others as a still crowd
      pitCrews(dt, close, px, pz);
      if (!close || px == null) { for (const g of garages) g.detail.visible = false; for (const c of crewRigs) c.h.visible = false; near = null; return; }
      let best = null, bd = 1e9;
      for (const g of garages) { const d = Math.hypot(px - g.x, pz - g.z); g.detail.visible = d < 110; if (d < bd) { bd = d; best = g; } }
      // the walking mechanics go to the garage you are in (or next to)
      if (best && bd < 40) { if (near !== best) { near = best; assign(best); } } else if (near) { near = null; for (const c of crewRigs) c.h.visible = false; }
      if (near) {
        const g = near;
        for (const c of crewRigs) {
          let speed = 0;
          if (!c.path.length) { c.wait -= dt; if (c.wait <= 0) { const sp = SPOTS(g), s = sp[Math.floor(rr() * sp.length)]; c.path = route(g, [c.u, c.n], s); c.face = s[2]; } }
          else {
            const [tu, tn] = c.path[0], du = tu - c.u, dn = tn - c.n, d = Math.hypot(du, dn);
            if (d < 0.08) { c.path.shift(); if (!c.path.length) c.wait = 2 + rr() * 6; }
            else { speed = 1.25; const st = Math.min(d, speed * dt); c.u += du / d * st; c.n += dn / d * st; c.yaw = dirYaw(du, dn); }
          }
          if (!c.path.length && c.face != null) { const want = c.face === 1 ? FACE_MA : c.face === -1 ? FACE_A : c.face === 2 ? FACE_A : c.face === -2 ? FACE_MA : FACE_N; c.yaw += angDiff(want, c.yaw) * Math.min(1, dt * 4); }
          const [x, z] = A(g.mid + c.u, c.n); c.h.position.set(x, g.FY, z); c.h.rotation.y = c.yaw;
          if (speed > 0) animateHuman(c.rig, { speed }, dt); else settleHuman(c.rig, dt);
        }
      }
      // the screens of the garage you are near: the telemetry five times a second, the timing wall once a second
      phase = (phase + dt / 40) % 1;
      telT -= dt;
      if (best && bd < 45 && telT <= 0) { telT = 0.2; best.telT.forEach((T, k) => drawTelemetry(T, best.team, best.cars[k], hist.get(best.cars[k]) || [], rep, (phase + k * 0.37) % 1)); }
      timT -= dt; if (timT <= 0 && bd < 60) { timT = 1; drawTiming(TIM, race); }
    },
  };
  return out;
}
// the world yaw that faces along (du, dn) in the straight's measure
function dirYaw(du, dn) { const ux = Math.sin(YAW), uz = Math.cos(YAW), nx = Math.cos(YAW), nz = -Math.sin(YAW); return Math.atan2(du * ux + dn * nx, du * uz + dn * nz); }
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------------------------------------------------------------- the street: paving, the garages' backs, lamps, trees
function buildStreet(group, o, parts, lights) {
  const GP = o.GPITCH, G0 = o.garage.a0, GN1 = o.garage.n1, gy = (a) => trackY(Math.max(-560, Math.min(520, a))) - 0.06;
  const P = (geo, color, a, n, y, ry = 0, extra = {}) => { const [x, z] = A(a, n); parts.push({ geo, color, x, y: gy(a) + y, z, ry: YAW + ry, ...extra }); };
  const PL = (geo, color, a, n, y) => { const [x, z] = A(a, n); lights.push({ geo, color, x, y: gy(a) + y, z, ry: YAW }); };
  const block = (a, n, hn, ha, top) => { const [x, z] = A(a, n); return addBlocker(x, z, YAW, hn, ha, gy(a) + top); };

  // ---- the paving: big pale slabs with dark joints, a drain channel, laid on the straight's climb
  {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = mulberry32(77);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = 176 + Math.floor(r() * 14); g.fillStyle = `rgb(${k},${k + 2},${k + 5})`; g.fillRect(i * 128, j * 128, 128, 128); }
    for (let k = 0; k < 2600; k++) { const v = 150 + Math.floor(r() * 60); g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    g.fillStyle = '#7d8086'; for (let k = 0; k <= 4; k++) { g.fillRect(k * 128 - 1, 0, 2, 512); g.fillRect(0, k * 128 - 1, 512, 2); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const v = [], uv = [], idx = [], n0 = GN1 + 0.2, n1 = 88.6, step = 6;
    let k = 0;
    for (let a = -492; a <= 86.01; a += step) {
      for (const n of [n0, n1]) { const [x, z] = A(a, n); v.push(x, gy(a) + 0.045, z); uv.push(a / 6, n / 6); }
      if (k) { const b = (k - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      k++;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    if (geo.attributes.normal.array[1] < 0) { idx.reverse(); geo.setIndex(idx); geo.computeVertexNormals(); }
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex })); m.receiveShadow = true; group.add(m);
    // a drain channel along the garages' backs, a kerb at the motorhome side
    for (let a = -490; a < 84; a += 10) { P(B(0.3, 0.012, 10), 0x4a4d52, a + 5, GN1 + 0.6, 0.052); }
  }

  // ---- the outside of each garage: team cladding round the two doorways, the team's name, a TV, door lights
  TEAMS.forEach((team, t) => {
    const mid = G0 + t * GP + GP / 2, c1 = team.c[0], c2 = team.c[1], dark = lum(c1) < 40, k1 = dark ? 0x1b1d22 : c1;
    const n = GN1 + 0.23, H = 5.0, L = GP - 1.2, d = GARAGE_DOORS, w = GARAGE_DOOR_W;
    const spans = [[-L / 2, d[0] - w / 2], [d[0] + w / 2, d[1] - w / 2], [d[1] + w / 2, L / 2]];
    for (const [u0, u1] of spans) P(B(0.06, H, u1 - u0), k1, mid + (u0 + u1) / 2, n, H / 2);
    for (const du of d) { P(B(0.06, H - GARAGE_DOOR_H, w), k1, mid + du, n, GARAGE_DOOR_H + (H - GARAGE_DOOR_H) / 2);
      for (const s of [-1, 1]) P(B(0.14, GARAGE_DOOR_H + 0.1, 0.1), 0x2b2d31, mid + du + s * (w / 2 + 0.05), n + 0.02, (GARAGE_DOOR_H + 0.1) / 2);
      P(B(0.9, 0.12, w + 0.6), 0x2b2d31, mid + du, n + 0.42, GARAGE_DOOR_H + 0.25); PL(B(0.5, 0.02, w), 0xfff6e0, mid + du, n + 0.42, GARAGE_DOOR_H + 0.18);
      const [x, z] = A(mid + du, n + 0.05); sign(group, 'GARAGE · TEAM & PASS HOLDERS', '#1b1d22', '#ffffff', 1.9, 0.24, x, gy(mid) + GARAGE_DOOR_H + 0.55, z, FACE_N, { lit: true, px: 512 });
    }
    P(B(0.08, 0.35, L), c2, mid, n + 0.02, H - 0.2);                 // a stripe in the team's second colour along the top
    for (const du of [-14.5, 14.5]) { const [x, z] = A(mid + du, n + 0.06); sign(group, team.name.toUpperCase(), hex(k1), lum(k1) > 150 ? '#111111' : '#ffffff', 7.5, 1.0, x, gy(mid) + 3.6, z, FACE_N, { lit: true, px: 1536 }); }
    // the TV (the broadcast) between the doors, except where the Paddock Club lift stands (a -240)
    if (Math.abs(mid + 240) > 4 && o.bcMat) { const [x, z] = A(mid, n + 0.08); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.7), o.bcMat); m.position.set(x, gy(mid) + 3.4, z); m.rotation.y = FACE_N; group.add(m); P(B(0.06, 1.8, 3.1), 0x111214, mid, n + 0.05, 3.4); }
    // olive trees in team planters either side of the motorhome door (the motorhome's front is at n 90)
    for (const s of [-1, 1]) {
      const a = mid + s * 4.6, nn = 88.4;
      P(B(1.0, 0.7, 1.0), dark ? 0x2b2d31 : c1, a, nn, 0.35); P(B(0.9, 0.04, 0.9), 0x4a3a2a, a, nn, 0.69);
      P(CY(0.06, 0.09, 1.6, 10), 0x6b5440, a, nn, 1.5);
      const r = mulberry32(t * 7 + s + 9);
      for (let k = 0; k < 5; k++) { const [x, z] = A(a + (r() - 0.5) * 0.7, nn + (r() - 0.5) * 0.7); parts.push({ geo: new THREE.IcosahedronGeometry(0.42 + r() * 0.2, 1), color: [0x6f8455, 0x7d9160, 0x5f7448][k % 3], x, y: gy(a) + 2.3 + r() * 0.5, z }); }
      block(a, nn, 0.5, 0.5, 1.0);
    }
  });

  // ---- lamps with Grand Prix banners, between the garages on the garages' side of the street
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 768; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, '#c8102e'); gr.addColorStop(1, '#7d0a1c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 768);
    g.fillStyle = '#ffffff'; g.fillRect(0, 610, 256, 10); g.fillStyle = '#0f2a4a'; g.fillRect(0, 620, 256, 148);
    g.save(); g.translate(150, 590); g.rotate(-Math.PI / 2); g.font = 'bold 92px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.fillText('UNITED STATES', 0, -36); g.font = 'bold 72px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#f2c12e'; g.fillText('GRAND PRIX', 0, 50); g.restore();
    g.font = 'bold 64px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText('COTA', 128, 694);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const banners = [];
    const lamp = (a, n) => {
      P(CY(0.08, 0.11, 6.2, 14), 0x2b2d31, a, n, 3.1); P(CY(0.16, 0.2, 0.3, 14), 0x2b2d31, a, n, 0.15);
      P(B(1.6, 0.12, 0.26), 0x2b2d31, a, n + 0.75, 6.1); PL(B(1.1, 0.04, 0.2), 0xfff6e0, a, n + 1.0, 6.03);
      for (const s of [-1, 1]) { P(B(0.05, 0.05, 0.75), 0x5a5f66, a + s * 0.42, n, 5.25); P(B(0.05, 0.05, 0.75), 0x5a5f66, a + s * 0.42, n, 3.05);
        const [x, z] = A(a + s * 0.42, n + 0.0); banners.push({ w: 0.72, h: 2.16, x, y: gy(a) + 4.15, z, ry: YAW + Math.PI / 2 }); }
      block(a, n, 0.14, 0.14, 6.2);
    };
    for (let t = 1; t < TEAMS.length; t++) lamp(G0 + t * GP, GN1 + 1.4);
    lamp(G0 + 2, GN1 + 1.4); lamp(-6, GN1 + 1.4); lamp(30, 68.5);
    const m = planeMesh(banners, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); group.add(m);
  }
}

// ---------------------------------------------------------------- people walking the paddock street, the shuttle
function buildStreetLife(group, o) {
  const gy = (a) => trackY(Math.max(-560, Math.min(520, a))) - 0.06;
  const r = mulberry32(2026);
  const walkers = [];
  const LANES = [68.3, 84.3];
  const A0 = -484, A1 = 66;
  for (let k = 0; k < 18; k++) {
    const team = TEAMS[Math.floor(r() * TEAMS.length)], kind = k % 3;          // 0 team staff, 1 guest, 2 media
    const look = kind === 0 ? { shirt: team.c[0], pants: 0x1b1d22, hatStyle: r() < 0.5 ? 'cap' : 'none', hatColor: team.c[1], shortSleeve: true }
      : kind === 1 ? { shirt: [0xf4f4f4, 0x3b4a6b, 0xd9cbb0, 0x7a2e3b, 0x2e5e4e][Math.floor(r() * 5)], pants: [0x23262d, 0xc9b58f, 0x3b4a6b][Math.floor(r() * 3)], shortSleeve: r() < 0.5, dress: r() < 0.25 }
      : { shirt: 0x2b2d31, pants: 0x23262d, hatStyle: 'cap', hatColor: 0x1b1d22, shortSleeve: false };
    const rig = makeRig(); dressRig(rig, { skin: SKIN[Math.floor(r() * 4)], hair: HAIR[Math.floor(r() * 5)], shoes: 0x1d1d1d, ...look });
    const h = new THREE.Group(); h.add(rig.root); rig.root.scale.setScalar(0.62 + r() * 0.05); group.add(h);
    h.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    if (kind === 2) { const cam = new THREE.Mesh(B(0.12, 0.1, 0.16), new THREE.MeshLambertMaterial({ color: 0x17181b })); cam.position.set(0.3, 1.25, 0.1); cam.scale.setScalar(1 / 0.64); rig.root.add(cam); }
    const lane = LANES[k % 2], a = A0 + r() * (A1 - A0);
    walkers.push({ rig, h, a, n: lane, lane, ta: a, tn: lane, wait: r() * 6, speed: 1.15 + r() * 0.35, yaw: 0 });
  }
  // the electric shuttle: down one side of the street and back up the other, stopping for you
  const type = ROADCAR_TYPES.cybercab ? 'cybercab' : 'electric';
  const bus = buildRoadCar({ type, color: 0xf4f4f4, static: true }); group.add(bus);
  const S = { a: -100, lane: 0, v: 0 }, LN = [73.6, 79.4], END0 = -470, END1 = 34, RT = (LN[1] - LN[0]) / 2;
  const loopL = 2 * (END1 - END0) + 2 * Math.PI * RT;
  const shuttleAt = (s) => {
    s = ((s % loopL) + loopL) % loopL; const L1 = END1 - END0, C = Math.PI * RT, cn = (LN[0] + LN[1]) / 2;
    if (s < L1) return [END0 + s, LN[0], 0];
    if (s < L1 + C) { const th = (s - L1) / RT; return [END1 + Math.sin(th) * RT, cn - Math.cos(th) * RT, th]; }
    if (s < 2 * L1 + C) return [END1 - (s - L1 - C), LN[1], Math.PI];
    const th = Math.PI + (s - 2 * L1 - C) / RT; return [END0 + Math.sin(th) * RT, cn - Math.cos(th) * RT, th];
  };
  let sPos = 120;
  return {
    walkers, bus,
    update(dt, close, px, pz) {
      // the shuttle (always: it is cheap), stopping when you are just in front of it
      const [a, n] = shuttleAt(sPos), [ax, az] = shuttleAt(sPos + 6);
      const [fa, fn] = shuttleAt(sPos + 5), [fx, fz] = A(fa, fn);
      const block = px != null && Math.hypot(px - fx, pz - fz) < 3.4;
      S.v = block ? Math.max(0, S.v - 6 * dt) : Math.min(4.5, S.v + 1.5 * dt); sPos += S.v * dt;
      const [x, z] = A(a, n), [x2, z2] = A(ax, az);
      bus.position.set(x, gy(a) + 0.0, z); bus.rotation.y = Math.atan2(x2 - x, z2 - z);
      if (!close || px == null) { for (const w of walkers) w.h.visible = false; return; }
      for (const w of walkers) {
        const [wx, wz] = A(w.a, w.n), far = Math.hypot(px - wx, pz - wz) > 90;
        w.h.visible = !far;
        let speed = 0;
        const da = w.ta - w.a, dn = w.tn - w.n, d = Math.hypot(da, dn);
        if (d < 0.2) {
          w.wait -= dt;
          if (w.wait <= 0) {
            // a new place to walk to: along this side, or now and then across to the other (not by the podium)
            w.ta = Math.max(A0, Math.min(A1, w.a + (r() < 0.5 ? -1 : 1) * (15 + r() * 70)));
            if (r() < 0.25 && w.ta < 40 && w.a < 40) { w.lane = w.lane === LANES[0] ? LANES[1] : LANES[0]; }
            w.tn = w.lane; w.wait = 1 + r() * 7;
          }
        } else if (!far) { speed = w.speed; const st = Math.min(d, speed * dt); w.a += da / d * st; w.n += dn / d * st; w.yaw = dirYaw(da, dn); }
        else { const st = Math.min(d, w.speed * dt); w.a += da / d * st; w.n += dn / d * st; }
        if (far) continue;
        w.h.position.set(wx, gy(w.a), wz); w.h.rotation.y = w.yaw;
        if (speed > 0) animateHuman(w.rig, { speed }, dt); else settleHuman(w.rig, dt);
      }
    },
  };
}
