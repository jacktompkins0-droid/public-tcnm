// alaska-stock.js — the Frontier Railroad's own engines and cars.
//
// Engines come from the shared hood-diesel builder (roaddiesel.js) and freight cars from freightcars.js. The
// passenger cars are built here from the shared kit (painted sides with real window openings from coachkit.js,
// trucks, couplers, bellows and underbody gear from gfx/trainkit.js), because the Denali Star's cars are not
// like the game's short streamlined coach: long single-level coaches with big picture windows, a dining car, a
// Vista-Dome, a baggage car, and the two-storey GoldStar glass domes with an open deck at one end.
//
// SIZES. The shared builders draw a train at about 0.85 of real width and height (a hood 2.6 m wide and
// 3.9 m tall, where the real engine is 3.1 m by 4.8 m). So that an engine is not short and fat, lengths here
// are 0.85 of real too:
//   EMD SD70MAC   real 22.56 m (74 ft), trucks 14.0 m apart, 4.14 m wheelbase  ->  19.2 m, 11.9 m, 3.5 m
//   EMD GP40-2    real 18.03 m (59 ft 2 in), trucks 10.36 m apart, 2.74 m      ->  15.3 m,  8.8 m, 2.3 m
//   85 ft passenger car, real 25.9 m, trucks 18.1 m apart                       ->  22.0 m, 15.4 m
//   GoldStar "Ultra Dome", real 27.1 m (89 ft) long and 5.5 m (18 ft 1 in) tall ->  23.0 m long, 4.7 m tall
//   100-ton coal hopper, real 16.2 m (53 ft)                                    ->  13.8 m
// Box, tank and well cars are the game's own (9 to 12 m): their builders take no length.
//
// PAINT. The railroad's dark blue and yellow: engines blue with a yellow band along the hood and a yellow sill,
// ALASKA in tall yellow letters down the long hood, the round herald on the nose; passenger cars blue with a
// broad yellow band under the windows and ALASKA RAILROAD on the letterboard above them.
//
// Every builder returns the game's usual car: { group, wheels, length, bogieSpacing, topY, … } with the front
// at +z and the rail top at y = 0. Look at them in dev/lab.html?m=train&mod=alaska-stock&k=buildARRSD70MAC,…
// Fetched lazily (alaska-integration.js imports it): nothing here loads until the player goes to Alaska.

import * as THREE from 'three';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildWellCar, buildBoxcar, buildOpenHopper, buildTankCar, buildFlatCar } from './freightcars.js';
import { addRealBogie, couplerParts, underbodyParts, diaphragmParts, roofVentParts, markerLampParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

export const ARR_BLUE = 0x12305f;     // the railroad's dark blue
export const ARR_YELLOW = 0xf6c21c;   // and its yellow
const ARR_ROOF = 0x1b2333, IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x9aa0a8;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

// ====================================================================== lettering and the herald
// Pictures laid on an engine's flat sides. One texture per text; the material is shared by every engine.
const decals = new Map();
function decalMat(key, w, h, draw) {
  let m = decals.get(key);
  if (!m) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    m = new THREE.MeshPhysicalMaterial({ map: t, alphaTest: 0.45, roughness: 0.42, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    decals.set(key, m);
  }
  return m;
}
// a picture w x h metres standing on a side wall at x (its sign says which side), centred at (y, z)
function sideDecal(group, mat, x, y, z, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = Math.sign(x) * Math.PI / 2;
  group.add(m);
}
function wordMat(text, color, px = 150, weight = 900) {
  return decalMat(['word', text, color].join('|'), 1024, 160, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = hex(color); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${weight} ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
    g.fillText(text, W / 2, H / 2 + 6, W - 20);
  });
}
// The round herald: a yellow ring lettered ALASKA RAILROAD round a blue field with the white mountain and a yellow sun.
function heraldDraw(g, W) {
  const c = W / 2, R = W / 2 - 4;
  g.clearRect(0, 0, W, W);
  g.fillStyle = '#0b1f42'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
  g.fillStyle = hex(ARR_YELLOW); g.beginPath(); g.arc(c, c, R - 5, 0, 7); g.fill();
  g.fillStyle = hex(ARR_BLUE); g.beginPath(); g.arc(c, c, R * 0.66, 0, 7); g.fill();
  // the field: a sun low behind the mountain, snow on its two peaks
  g.save(); g.beginPath(); g.arc(c, c, R * 0.66 - 3, 0, 7); g.clip();
  g.fillStyle = hex(ARR_YELLOW); g.beginPath(); g.arc(c + R * 0.2, c + R * 0.02, R * 0.2, 0, 7); g.fill();
  g.fillStyle = '#f4f6f8';
  g.beginPath(); g.moveTo(c - R * 0.7, c + R * 0.42); g.lineTo(c - R * 0.16, c - R * 0.36); g.lineTo(c + R * 0.08, c - R * 0.02); g.lineTo(c + R * 0.26, c - R * 0.2); g.lineTo(c + R * 0.72, c + R * 0.42); g.closePath(); g.fill();
  g.fillStyle = '#7f93b8';
  g.beginPath(); g.moveTo(c - R * 0.16, c - R * 0.36); g.lineTo(c - R * 0.02, c + R * 0.1); g.lineTo(c - R * 0.22, c + R * 0.42); g.lineTo(c + R * 0.2, c + R * 0.42); g.lineTo(c + R * 0.08, c - R * 0.02); g.closePath(); g.fill();
  g.fillStyle = '#0b1f42'; g.fillRect(c - R, c + R * 0.38, R * 2, R);
  g.restore();
  // the words round the ring
  const arc = (text, a0, a1, flip) => {
    g.fillStyle = '#0b1f42'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${Math.round(R * 0.25)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
    for (let i = 0; i < text.length; i++) {
      const a = a0 + (a1 - a0) * (i + 0.5) / text.length;
      g.save(); g.translate(c + Math.cos(a) * R * 0.815, c + Math.sin(a) * R * 0.815); g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(text[i], 0, 0); g.restore();
    }
  };
  arc('ALASKA', -Math.PI * 0.82, -Math.PI * 0.18, false);
  arc('RAILROAD', Math.PI * 0.88, Math.PI * 0.12, true);
}
const heraldMat = () => decalMat('herald', 256, 256, (g, W) => heraldDraw(g, W));

// ====================================================================== the engines
// (where roaddiesel.js puts things, so the lettering lands on the hood and the nose and not in mid air)
const D_HH = 0.94, D_CW = 1.3;          // half widths of the hood and of the cab
const dieselZ = (L) => { const zN = L / 2 - 0.78, zCF = zN - 1.62; return { zN, zCF, zCR: zCF - 2.0, zR: -L / 2 + 0.78 }; };

function letterEngine(car, L, wide) {
  const { zN, zCF, zCR, zR } = dieselZ(L), g = car.group;
  // ALASKA down the long hood, above the yellow band, between the radiator and the engine's air intake
  const z0 = zR + (wide ? 3.3 : 2.7), z1 = zCR - 2.0, len = Math.min(8.6, z1 - z0), word = wordMat('ALASKA', ARR_YELLOW);
  for (const s of [-1, 1]) sideDecal(g, word, s * (D_HH + 0.007), 2.56, (z0 + z1) / 2, len, len * 160 / 1024);
  const herald = heraldMat();
  if (wide) {
    // a wide-nosed engine: the herald on each flank of the nose, under the windshield, and one on the nose door
    for (const s of [-1, 1]) sideDecal(g, herald, s * (D_CW + 0.007), 2.34, (zN + zCF) / 2 - 0.25, 0.6, 0.6);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), herald); f.position.set(0, 1.62, zN + 0.032); g.add(f);
  } else {
    // a standard cab: the herald on the cab side, under the window and above the number
    for (const s of [-1, 1]) sideDecal(g, herald, s * (D_CW + 0.007), 2.32, (zCF + zCR) / 2, 0.5, 0.5);
  }
  return car;
}

// EMD SD70MAC: six axles, a wide safety cab, the radiator flared out at the back. Numbers 4001-4016 are the
// freight engines; 4317-4328 have the head-end power set that heats and lights a passenger train.
export function buildARRSD70MAC(number = '4015') {
  const L = 19.2;
  const car = buildRoadDiesel({
    length: L, bogieSpacing: 11.9, axles: 6, wheelbase: 3.5, cab: 'wide', style: 'modern', stripe: true,
    color: ARR_BLUE, accent: ARR_YELLOW, sill: ARR_YELLOW, rail: ARR_YELLOW, roof: ARR_ROOF, beam: ARR_BLUE, number,
  });
  car.kind = 'loco';
  return letterEngine(car, L, true);
}

// EMD GP40-2: four axles, a standard cab with a low short hood. Numbers 3001-3015.
export function buildARRGP40(number = '3012') {
  const L = 15.3;
  const car = buildRoadDiesel({
    length: L, bogieSpacing: 8.8, axles: 4, wheelbase: 2.3, cab: 'standard', stripe: true,
    color: ARR_BLUE, accent: ARR_YELLOW, sill: ARR_YELLOW, rail: ARR_YELLOW, roof: ARR_ROOF, beam: ARR_BLUE, number,
  });
  car.kind = 'loco';
  return letterEngine(car, L, false);
}

// EMD MP15: the yard switcher of the port of Whittier. Four axles, the cab at the very end, a long low hood.
export function buildARRSwitcher(number = '1552') {
  const car = buildRoadDiesel({
    length: 11.6, bogieSpacing: 6.9, axles: 4, wheelbase: 2.2, cab: 'end', stripe: true,
    color: ARR_BLUE, accent: ARR_YELLOW, sill: ARR_YELLOW, rail: ARR_YELLOW, roof: ARR_ROOF, beam: ARR_BLUE, number,
  });
  car.kind = 'loco'; car.isLoco = true;
  // (roaddiesel.js: an end cab stands at the front, 0.8 to 2.8 m back from the buffer beam; the hood runs to the rear)
  const herald = heraldMat(), word = wordMat('ALASKA', ARR_YELLOW), z0 = -11.6 / 2 + 0.78 + 2.7, z1 = 11.6 / 2 - 2.8 - 2.0, len = z1 - z0;
  for (const s of [-1, 1]) {
    sideDecal(car.group, herald, s * (D_CW + 0.007), 2.32, 11.6 / 2 - 1.8, 0.5, 0.5);
    sideDecal(car.group, word, s * (D_HH + 0.007), 2.56, (z0 + z1) / 2, len, len * 160 / 1024);
  }
  return car;
}

// ====================================================================== the passenger cars
// Single-level cars share the game's coach cross-section (superchief.js): 2.6 m wide, floor at 1.2 m, the top
// of the side at 3.24 m and a round roof to 3.7 m.
const PZ = 10.8, PHW = 1.3, P_SIDE0 = 1.0, P_SIDE1 = 3.24, P_ROOF = 3.7, P_FLOOR = 1.2, P_CEIL = 3.16, P_TRUCK = 7.7;
const P_SHOULDER = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI / 2; return [0.55 + (PHW - 0.55) * Math.cos(a), P_SIDE1 + (P_ROOF - P_SIDE1) * Math.sin(a)]; });
const mirror = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
const SEAT = 0x1f3f7a, SEAT_DK = 0x18325f, CARPET = 0x39445a, WALL = 0xe9e4d8;

// The paint of every passenger car: blue, the yellow band, a yellow pin line over the windows, the name on the
// letterboard, the car's number low at both ends, panel seams, road dirt along the bottom.
function paintLivery(g, api, o) {
  const { X, Y, M, W, H, rect } = api, z0 = o.z0, z1 = o.z1;
  g.fillStyle = hex(ARR_BLUE); g.fillRect(0, 0, W, H);
  g.fillStyle = hex(ARR_YELLOW); g.fillRect(...rect(z0, z1, o.band0, o.band1));
  g.fillRect(...rect(z0, z1, o.pin, o.pin + 0.04));
  g.fillStyle = hex(mix(ARR_BLUE, 0x000000, 0.35)); g.fillRect(...rect(z0, z1, o.band0 - 0.035, o.band0)); g.fillRect(...rect(z0, z1, o.band1, o.band1 + 0.03));
  g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1.5;
  for (let z = z0 + 1.2; z < z1; z += 1.5) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }
  g.fillStyle = hex(ARR_YELLOW); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${Math.round((o.letterH || 0.19) * M)}px "Helvetica Neue", Arial, sans-serif`;
  g.fillText(o.name || 'A L A S K A      R A I L R O A D', X(o.nameZ || 0), Y(o.letterY));
  g.fillStyle = hex(ARR_BLUE);
  g.font = `800 ${Math.round(0.2 * M)}px "Helvetica Neue", Arial, sans-serif`;
  for (const z of o.numZ || [z0 + 1.0, z1 - 2.0]) g.fillText(o.num, X(z), Y((o.band0 + o.band1) / 2) + 1);
  if (o.sub) { g.font = `italic 700 ${Math.round(0.22 * M)}px Georgia, "Times New Roman", serif`; g.fillText(o.sub, X(o.subZ || 0), Y((o.band0 + o.band1) / 2) + 1); }
  for (const d of o.doors || []) {                                           // a vestibule door: outline, kick plate, handle
    g.strokeStyle = 'rgba(4,8,16,0.75)'; g.lineWidth = 3; g.strokeRect(...rect(d - 0.38, d + 0.38, o.y0 + 0.03, o.doorTop));
    g.fillStyle = '#aeb4bb'; g.fillRect(...rect(d - 0.34, d + 0.34, o.y0 + 0.05, o.y0 + 0.3));
    g.fillRect(...rect(d + 0.25, d + 0.3, o.y0 + 0.95, o.y0 + 1.25));
    api.window(d - 0.22, d + 0.22, o.doorTop - 0.95, o.doorTop - 0.2, 0.05);
  }
  const dirt = g.createLinearGradient(0, Y(o.y0 + 0.55), 0, Y(o.y0));
  dirt.addColorStop(0, 'rgba(34,30,24,0)'); dirt.addColorStop(1, 'rgba(34,30,24,0.32)');
  g.fillStyle = dirt; g.fillRect(0, Y(o.y0 + 0.55), W, Y(o.y0) - Y(o.y0 + 0.55));
}
// windows 1.24 m wide every 1.5 m between two z's
const windowRow = (a, b, w = 1.24, pitch = 1.5) => { const n = Math.floor((b - a + pitch - w) / pitch), out = [], pad = (b - a - (n - 1) * pitch - w) / 2; for (let i = 0; i < n; i++) out.push([a + pad + i * pitch, a + pad + i * pitch + w]); return out; };

// kind -> the windows, doors and insides of a single-level car
const SINGLE = {
  coach: { windows: windowRow(-9.4, 9.2), doors: [10.05], seats: [-9.2, 9.0], vestibule: true, truck: {} },
  diner: { windows: windowRow(-2.6, 9.2), small: [[-8.9, -8.3], [-6.5, -5.9], [-4.6, -4.0]], doors: [-7.6], tables: [-1.6, 8.6], kitchen: [-10.4, -3.2], sub: 'Wilderness Café', subZ: -6.2, truck: {} },
  dome: { windows: [...windowRow(-9.4, -4.4), ...windowRow(4.4, 9.2)], low: windowRow(-3.9, 3.9, 0.9, 1.3), doors: [10.05], seats: [-9.2, 9.0], dome: [-3.9, 3.9], sub: 'Vista-Dome', subZ: 0, truck: { style: 'heritage', wheelbase: 2.2 } },
  baggage: { windows: [], big: [-4.6, 4.6], doors: [10.05], sub: 'Baggage', subZ: 0, truck: {} },
};
function singleSpec(kind, num) {
  const k = SINGLE[kind];
  return {
    key: ['arr-car', kind, num].join('|'), z0: -PZ, z1: PZ, y0: P_SIDE0, y1: P_SIDE1, px: 2048, lining: '#e2ddd0',
    paint(g, api) {
      paintLivery(g, api, { z0: -PZ, z1: PZ, y0: P_SIDE0, band0: 1.5, band1: 1.92, pin: 3.0, letterY: 3.125, num, doors: k.doors, doorTop: 3.0, sub: k.sub, subZ: k.subZ, numZ: k.sub ? [-PZ + 1.0, PZ - 2.0].filter((z) => Math.abs(z - k.subZ) > 3) : null });
      for (const [a, b] of k.windows) api.window(a, b, 2.08, 2.92, 0.14);
      for (const [a, b] of k.small || []) api.window(a, b, 2.4, 2.92, 0.08);          // the kitchen's high windows
      for (const [a, b] of k.low || []) api.window(a, b, 2.16, 2.84, 0.1);            // under a dome the floor is raised: smaller windows
      for (const c of k.big || []) {                                                   // a baggage door: a wide sliding door on a rail, a small window in it
        const { rect, X, Y } = api;
        g.strokeStyle = 'rgba(4,8,16,0.8)'; g.lineWidth = 4; g.strokeRect(...rect(c - 1.1, c + 1.1, P_SIDE0 + 0.04, 3.0));
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(...rect(c - 1.1, c + 1.1, P_SIDE0 + 0.04, 3.0));
        g.fillStyle = '#8f959c'; g.fillRect(...rect(c - 2.3, c + 1.2, 3.02, 3.07));
        g.fillStyle = '#aeb4bb'; g.fillRect(...rect(c + 0.85, c + 0.92, 1.95, 2.3));
        api.window(c - 0.3, c + 0.3, 2.3, 2.8, 0.05);
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; for (let x = c - 0.8; x < c + 1; x += 0.37) { g.beginPath(); g.moveTo(X(x), Y(1.1)); g.lineTo(X(x), Y(2.2)); g.stroke(); }
      }
    },
  };
}
// roof, frame, floor, ceiling, end walls with their doorways, bellows, couplers, skirts between the trucks
function singleShell(parts, inner, o = {}) {
  const inside = new THREE.Vector3(0, 2.2, 0), roof = o.roof ?? 0x8f969e, end = mix(ARR_BLUE, 0x000000, 0.15);
  parts.push({ geo: sweepGeo(mirror(P_SHOULDER), -PZ, PZ, inside), color: roof });
  for (let z = -PZ + 0.6; z <= PZ - 0.5; z += 1.5) parts.push({ geo: B(1.16, 0.02, 0.05), color: mix(roof, 0x000000, 0.25), y: P_ROOF + 0.004, z });      // roof seams
  parts.push({ geo: B(PHW * 2 - 0.1, 0.24, PZ * 2), color: IRON, y: P_SIDE0 - 0.1 });                                                                   // frame
  for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.42, P_TRUCK * 2 - 3.4), color: end, x: s * (PHW - 0.04), y: 0.79 });                              // skirts
  inner.push({ geo: B(PHW * 2 - 0.1, 0.05, PZ * 2 - 0.1), color: CARPET, y: P_FLOOR - 0.02 });
  inner.push({ geo: B(2.0, 0.04, PZ * 2 - 0.1), color: 0xeeeae0, y: P_CEIL + 0.02 });
  for (const s of [-1, 1]) {
    inner.push({ geo: sweepGeo([[s * (PHW - 0.05), P_SIDE1 - 0.14], [s * (PHW - 0.08), P_SIDE1 - 0.02], [s * 1.1, P_CEIL - 0.02], [s * 0.98, P_CEIL]], -PZ + 0.05, PZ - 0.05, new THREE.Vector3(s * 6, 3, 0)), color: 0xeeeae0 });
    inner.push({ geo: B(0.2, 0.03, PZ * 2 - 1.2), color: 0xfff2bf, x: s * 0.42, y: P_CEIL - 0.005 });                                                   // lights
  }
  for (const e of [-1, 1]) {
    const sh = new THREE.Shape();
    [[-PHW, P_SIDE0], [PHW, P_SIDE0], ...mirror(P_SHOULDER)].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const door = new THREE.Path();
    door.moveTo(-0.4, P_FLOOR); door.lineTo(-0.4, P_FLOOR + 1.84); door.lineTo(0.4, P_FLOOR + 1.84); door.lineTo(0.4, P_FLOOR); door.closePath();
    sh.holes.push(door);
    const cap = new THREE.ShapeGeometry(sh);
    if (e < 0) cap.rotateY(Math.PI);
    parts.push({ geo: cap, color: end, z: e * PZ });
    const back = cap.clone(); back.rotateY(Math.PI);
    inner.push({ geo: back, color: WALL, z: e * (PZ - 0.03) });
    diaphragmParts(parts, e * PZ, e, { floor: P_FLOOR, w: 0.9, h: 1.86, reach: 0.69 });
    couplerParts(parts, e * (PZ - 0.02), e, { y: 0.9, hep: true });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) parts.push({ geo: B(0.3, 0.03, 0.03), color: STEEL, x: s * 0.95, y: 1.5 + k * 0.42, z: e * (PZ + 0.03) });   // grab irons on the end
  }
  roofVentParts(parts, { y: P_ROOF - 0.03, zs: (o.vents || [-8.6, -4.3, 4.3, 8.6]), kind: 'box', color: 0x7c838b });
  if (!o.noAC) for (const z of [-6.4, 6.4]) { parts.push({ geo: B(1.5, 0.2, 2.6), color: mix(roof, 0x000000, 0.12), y: P_ROOF + 0.06, z }); parts.push({ geo: B(1.3, 0.03, 2.3), color: 0x23272d, y: P_ROOF + 0.17, z }); }   // air conditioners
  underbodyParts(parts, { y: 0.56, z0: -5.2, z1: 5.2, w: 2.2 });
}
function seatPairs(inner, seats, z0, z1, pitch = 1.05, floor = P_FLOOR) {
  for (let z = z0 + 0.4; z <= z1; z += pitch) for (const s of [-1, 1]) {
    const x = s * 0.78;
    inner.push({ geo: B(0.92, 0.14, 0.5), color: SEAT, x, y: floor + 0.42, z });
    inner.push({ geo: B(0.92, 0.3, 0.46), color: 0x3a3f47, x, y: floor + 0.2, z });
    inner.push({ geo: B(0.92, 0.68, 0.11), color: SEAT_DK, x, y: floor + 0.8, z: z - 0.27, rx: -0.14 });
    for (const k of [-0.23, 0.23]) inner.push({ geo: B(0.3, 0.13, 0.115), color: 0xc9d2e2, x: x + k, y: floor + 1.07, z: z - 0.3, rx: -0.14 });      // head cloths
    seats.push({ x, z });
  }
}
function tables(inner, seats, z0, z1, floor = P_FLOOR) {
  for (let z = z0 + 0.9; z <= z1 - 0.6; z += 1.9) for (const s of [-1, 1]) {
    const x = s * 0.76;
    inner.push({ geo: B(0.95, 0.05, 0.8), color: 0xf4f1e8, x, y: floor + 0.76, z });                      // white cloth
    inner.push({ geo: C(0.05, 0.74, 8), color: 0x8a9098, x, y: floor + 0.37, z });
    for (const e of [-1, 1]) {
      inner.push({ geo: B(0.92, 0.12, 0.44), color: SEAT, x, y: floor + 0.44, z: z + e * 0.68 });
      inner.push({ geo: B(0.92, 0.6, 0.1), color: SEAT_DK, x, y: floor + 0.76, z: z + e * 0.92 });
      inner.push({ geo: B(0.92, 0.3, 0.4), color: 0x3a3f47, x, y: floor + 0.2, z: z + e * 0.68 });
      seats.push({ x, z: z + e * 0.68 });
    }
    inner.push({ geo: C(0.035, 0.16, 8), color: 0xf2c12e, x: x - s * 0.2, y: floor + 0.87, z });          // a little lamp on each table
  }
}
// a glass dome over the roof between two z's: curved panes between bright ribs, a raised deck of seats under it
function addDome(group, inner, seats, z0, z1) {
  const w = 1.04, h = 0.8, y0 = P_ROOF - 0.16, inside = new THREE.Vector3(0, y0, 0);
  const arch = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [w * Math.cos(a), y0 + h * Math.sin(a)]; });
  const glass = [{ geo: sweepGeo(arch, z0, z1, inside), color: 0xffffff }];
  for (const e of [-1, 1]) {
    const sh = new THREE.Shape();
    arch.forEach(([x, y], i) => (i ? sh.lineTo(x, y - y0) : sh.moveTo(x, y - y0)));
    const g = new THREE.ShapeGeometry(sh);
    if (e < 0) g.rotateY(Math.PI);
    glass.push({ geo: g, color: 0xffffff, y: y0, z: e > 0 ? z1 : z0 });
  }
  group.add(new THREE.Mesh(mergeParts(glass), COACH_GLASS));
  const parts = [];
  const n = Math.round((z1 - z0) / 0.98);
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; parts.push({ geo: sweepGeo(arch.map(([x, y]) => [x * 1.012, y0 + (y - y0) * 1.012]), z - 0.03, z + 0.03, inside), color: 0xc9ced4 }); }
  for (const s of [-1, 1]) parts.push({ geo: B(0.07, 0.1, z1 - z0 + 0.12), color: 0xc9ced4, x: s * w, y: y0 + 0.04, z: (z0 + z1) / 2 });
  parts.push({ geo: B(0.06, 0.05, z1 - z0), color: 0xc9ced4, y: y0 + h + 0.01, z: (z0 + z1) / 2 });
  parts.push({ geo: B(w * 2 - 0.1, 0.06, z1 - z0 - 0.1), color: CARPET, y: y0 + 0.02, z: (z0 + z1) / 2 });
  for (let z = z0 + 0.6; z < z1 - 0.2; z += 0.9) for (const s of [-1, 1]) {
    parts.push({ geo: B(0.72, 0.1, 0.42), color: SEAT, x: s * 0.52, y: y0 + 0.24, z });
    parts.push({ geo: B(0.72, 0.42, 0.09), color: SEAT_DK, x: s * 0.52, y: y0 + 0.45, z: z - 0.22, rx: -0.12 });
  }
  group.add(new THREE.Mesh(mergeParts(parts), TRAIN_MAT));
}
function singleCar(kind, num) {
  const k = SINGLE[kind], group = new THREE.Group(), wheels = [], parts = [], inner = [], seats = [];
  singleShell(parts, inner, { roof: 0x8f969e, noAC: !!k.dome, vents: k.dome ? [-8.6, -6.2, 6.2, 8.6] : undefined });
  if (k.seats) { if (k.dome) { seatPairs(inner, seats, k.seats[0], k.dome[0] - 0.6); seatPairs(inner, seats, k.dome[1] + 0.6, k.seats[1]); } else seatPairs(inner, seats, k.seats[0], k.seats[1]); }
  if (k.tables) tables(inner, seats, k.tables[0], k.tables[1]);
  if (k.dome) tables(inner, seats, k.dome[0] + 0.2, k.dome[1] - 0.2);                 // the lounge under the dome
  if (k.kitchen) {                                               // the galley: a wall across the car with a doorway, steel counters behind it
    inner.push({ geo: B(0.75, 1.9, 0.08), color: WALL, x: -0.9, y: P_FLOOR + 0.95, z: k.kitchen[1] }); inner.push({ geo: B(0.75, 1.9, 0.08), color: WALL, x: 0.9, y: P_FLOOR + 0.95, z: k.kitchen[1] });
    for (const s of [-1, 1]) inner.push({ geo: B(0.6, 0.9, k.kitchen[1] - k.kitchen[0] - 1.2), color: 0xb9bec5, x: s * 0.95, y: P_FLOOR + 0.45, z: (k.kitchen[0] + k.kitchen[1]) / 2 - 0.2 });
  }
  if (k.big) for (let i = 0; i < 6; i++) inner.push({ geo: B(0.7 + (i % 3) * 0.15, 0.5 + (i % 2) * 0.25, 0.9), color: [0x7a5a3a, 0x33506e, 0x6e2f2a][i % 3], x: (i % 2 ? 0.6 : -0.6), y: P_FLOOR + 0.3 + (i % 2) * 0.12, z: -7.5 + i * 2.9 });   // bags and crates
  if (!k.big) for (const s of [-1, 1]) inner.push({ geo: B(0.36, 0.04, PZ * 2 - 3), color: 0xb9bec6, x: s * 1.02, y: 3.0 });                       // luggage racks
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  addPaintedSides(group, singleSpec(kind, num), PHW);
  if (!k.big) group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.9, PZ * 2 - 1.6), color: 0xffffff, x: s * (PHW - 0.025), y: 2.5 }))), COACH_GLASS));
  if (k.dome) addDome(group, inner, seats, k.dome[0], k.dome[1]);
  addRealBogie(group, wheels, P_TRUCK, 0.4, { wheelbase: 2.1, ...k.truck });
  addRealBogie(group, wheels, -P_TRUCK, 0.4, { wheelbase: 2.1, ...k.truck });
  return {
    group, wheels, length: PZ * 2 + 0.4, bogieSpacing: P_TRUCK * 2, topY: k.dome ? P_ROOF + 0.66 : P_ROOF, kind: 'passenger', arrType: kind,
    seat: { x: 0.78, y: P_FLOOR + 0.42, z: k.tables ? 0.9 + 0.68 - 1.6 + 1.9 : 8.2 },
    interior: { floorY: P_FLOOR, halfW: 0.3, zMin: -PZ + 0.4, zMax: PZ - 0.4, seats, gangway: true, eye: 1.5, ceilY: P_CEIL },
  };
}
export const buildARRCoach = (num = '203') => singleCar('coach', num);
export const buildARRDiner = (num = '451') => singleCar('diner', num);
export const buildARRVistaDome = (num = '521') => singleCar('dome', num);
export const buildARRBaggage = (num = '110') => singleCar('baggage', num);

// ---- the GoldStar dome: two storeys, the upper one under glass that curves up into the roof for the whole
// length of the car, a dining room below, and an open viewing deck at the back of the upper floor ----
const GZ = 11.3, G_SIDE0 = 0.72, G_SIDE1 = 3.05, G_SPRING = 3.5, G_TOP = 4.62, G_ROOF = 4.7, G_FLAT = 0.5, G_UP = 2.92, G_LOW = 0.95, G_DECK = 3.3, G_TRUCK = 8.1;
const G_ARC = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI / 2; return [G_FLAT + (PHW - G_FLAT) * Math.cos(a), G_SPRING + (G_TOP - G_SPRING) * Math.sin(a)]; });
const G_HALF = [[PHW, G_SIDE1], ...G_ARC];                                  // one side of the glass, from the top of the wall to the roof strip
const G_WINDOWS = windowRow(-6.6, 8.0, 1.3, 1.62);
function goldSpec(num) {
  return {
    key: 'arr-gold|' + num, z0: -GZ, z1: GZ, y0: G_SIDE0, y1: G_SIDE1, px: 2048, lining: '#e2ddd0',
    paint(g, api) {
      paintLivery(g, api, { z0: -GZ, z1: GZ, y0: G_SIDE0, band0: 1.02, band1: 1.44, pin: 2.58, letterY: 2.83, letterH: 0.3, num, doors: [10.3], doorTop: 2.6, sub: 'GoldStar Service', subZ: -8.6, numZ: [GZ - 2.2], nameZ: 0.7 });
      for (const [a, b] of G_WINDOWS) api.window(a, b, 1.62, 2.46, 0.12);
    },
  };
}
export function buildARRGoldStar(num = '651') {
  const group = new THREE.Group(), wheels = [], parts = [], inner = [], seats = [], glass = [];
  const inside = new THREE.Vector3(0, 3.4, 0), end = mix(ARR_BLUE, 0x000000, 0.15), rib = 0x1a2740;
  const zDeck = -GZ + G_DECK;                                               // the bulkhead between the open deck and the dome
  // the glass, both sides, and the solid strip along the middle of the roof with the air conditioning in it
  for (const s of [-1, 1]) glass.push({ geo: sweepGeo(G_HALF.map(([x, y]) => [s * x, y]), zDeck, GZ - 0.9, inside), color: 0xffffff });
  parts.push({ geo: sweepGeo([[G_FLAT, G_TOP], [G_FLAT - 0.12, G_ROOF], [-G_FLAT + 0.12, G_ROOF], [-G_FLAT, G_TOP]], zDeck - 0.25, GZ, inside), color: 0xe9ecef });
  for (let z = zDeck + 2; z < GZ - 2; z += 4.2) { parts.push({ geo: B(0.66, 0.1, 2.2), color: 0xc9ced4, y: G_ROOF + 0.04, z }); parts.push({ geo: B(0.5, 0.02, 1.9), color: 0x23272d, y: G_ROOF + 0.1, z }); }
  // ribs between the panes, and the solid front of the dome
  const nr = Math.round((GZ - 0.9 - zDeck) / 1.62);
  for (let i = 0; i <= nr; i++) { const z = zDeck + (GZ - 0.9 - zDeck) * i / nr; for (const s of [-1, 1]) parts.push({ geo: sweepGeo(G_HALF.map(([x, y]) => [s * x * 1.01, 3.4 + (y - 3.4) * 1.008]), z - 0.045, z + 0.045, inside), color: rib }); }
  for (const s of [-1, 1]) {
    parts.push({ geo: sweepGeo(G_HALF.map(([x, y]) => [s * x, y]), GZ - 0.9, GZ, inside), color: ARR_BLUE });
    parts.push({ geo: B(0.05, 0.08, GZ - 0.9 - zDeck), color: rib, x: s * (PHW + 0.005), y: G_SIDE1 + 0.02, z: (zDeck + GZ - 0.9) / 2 });       // the sill under the glass
  }
  // end walls: the full outline at the front and at the bulkhead, the low wall at the back of the deck
  const outline = (hole) => {
    const sh = new THREE.Shape();
    [[-PHW, G_SIDE0], [PHW, G_SIDE0], ...G_HALF, [G_FLAT - 0.12, G_ROOF], [-G_FLAT + 0.12, G_ROOF], ...G_HALF.slice().reverse().map(([x, y]) => [-x, y])].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const d = new THREE.Path(); d.moveTo(-0.4, hole); d.lineTo(-0.4, hole + 1.84); d.lineTo(0.4, hole + 1.84); d.lineTo(0.4, hole); d.closePath(); sh.holes.push(d);
    return new THREE.ShapeGeometry(sh);
  };
  { const cap = outline(P_FLOOR); parts.push({ geo: cap, color: end, z: GZ }); const back = cap.clone(); back.rotateY(Math.PI); inner.push({ geo: back, color: WALL, z: GZ - 0.03 }); }
  { const cap = outline(G_UP); cap.rotateY(Math.PI); parts.push({ geo: cap, color: end, z: zDeck }); const back = outline(G_UP); inner.push({ geo: back, color: WALL, z: zDeck + 0.03 }); }
  { const sh = new THREE.Shape(); [[-PHW, G_SIDE0], [PHW, G_SIDE0], [PHW, G_SIDE1], [-PHW, G_SIDE1]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const d = new THREE.Path(); d.moveTo(-0.4, P_FLOOR); d.lineTo(-0.4, G_UP - 0.1); d.lineTo(0.4, G_UP - 0.1); d.lineTo(0.4, P_FLOOR); d.closePath(); sh.holes.push(d);
    const cap = new THREE.ShapeGeometry(sh); cap.rotateY(Math.PI); parts.push({ geo: cap, color: end, z: -GZ }); }
  // the open deck: plank floor, a steel rail with glass wind screens, a lamp at each back corner
  parts.push({ geo: B(PHW * 2 - 0.06, 0.06, G_DECK), color: 0x6b6f76, y: G_UP + 0.01, z: -GZ + G_DECK / 2 });
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, G_DECK), color: STEEL, x: s * (PHW - 0.03), y: G_UP + 1.12, z: -GZ + G_DECK / 2 });
    for (let i = 0; i <= 3; i++) parts.push({ geo: B(0.05, 1.14 - (G_SIDE1 - G_UP), 0.05), color: STEEL, x: s * (PHW - 0.03), y: (G_SIDE1 + G_UP + 1.14) / 2, z: -GZ + 0.04 + (G_DECK - 0.08) * i / 3 });
    glass.push({ geo: B(0.02, 1.0, G_DECK - 0.1), color: 0xffffff, x: s * (PHW - 0.03), y: G_UP + 0.6, z: -GZ + G_DECK / 2 });
    markerLampParts(parts, s * 1.05, G_SIDE1 + 0.25, -GZ - 0.02, -1, 0xd63a2f);
  }
  parts.push({ geo: B(PHW * 2 - 0.06, 0.05, 0.05), color: STEEL, y: G_UP + 1.12, z: -GZ + 0.03 });
  glass.push({ geo: B(PHW * 2 - 0.1, 1.0, 0.02), color: 0xffffff, y: G_UP + 0.6, z: -GZ + 0.03 });
  // frame, the low skirts that hide the machinery, bellows and couplers at the ordinary floor height
  parts.push({ geo: B(PHW * 2 - 0.1, 0.24, GZ * 2), color: IRON, y: G_SIDE0 + 0.1 });
  for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.3, G_TRUCK * 2 - 3.6), color: end, x: s * (PHW - 0.04), y: G_SIDE0 - 0.13 });
  parts.push({ geo: B(1.9, 0.34, 6.5), color: IRON2, y: 0.5 });
  for (const e of [-1, 1]) { diaphragmParts(parts, e * GZ, e, { floor: P_FLOOR, w: 0.9, h: e > 0 ? 1.86 : 1.6, reach: 0.69 }); couplerParts(parts, e * (GZ - 0.02), e, { y: 0.9, hep: true }); }
  // inside, below: the dining room (tables at the windows), a galley forward, the upper floor as its ceiling
  inner.push({ geo: B(PHW * 2 - 0.1, 0.05, GZ * 2 - 0.1), color: CARPET, y: G_LOW });
  inner.push({ geo: B(PHW * 2 - 0.1, 0.1, GZ * 2 - 0.1), color: 0xeeeae0, y: G_UP - 0.06 });
  tables(inner, [], -6.6, 8.0, G_LOW);
  for (const s of [-1, 1]) inner.push({ geo: B(0.22, 0.03, 13), color: 0xfff2bf, x: s * 0.45, y: G_UP - 0.13, z: 0.7 });
  // inside, above: the floor, rows of seats under the glass, the stair well's rail
  inner.push({ geo: B(PHW * 2 - 0.1, 0.04, GZ * 2 - G_DECK - 0.1), color: CARPET, y: G_UP + 0.02, z: G_DECK / 2 });
  seatPairs(inner, seats, zDeck + 0.9, GZ - 2.2, 1.08, G_UP);
  inner.push({ geo: B(0.05, 0.9, 1.4), color: 0xb9bec5, x: 0.3, y: G_UP + 0.45, z: GZ - 1.5 });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT), new THREE.Mesh(mergeParts(glass), COACH_GLASS));
  addPaintedSides(group, goldSpec(num), PHW);
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.92, 15.2), color: 0xffffff, x: s * (PHW - 0.025), y: 2.04, z: 0.7 }))), COACH_GLASS));
  addRealBogie(group, wheels, G_TRUCK, 0.4, { wheelbase: 2.3 });
  addRealBogie(group, wheels, -G_TRUCK, 0.4, { wheelbase: 2.3 });
  return {
    group, wheels, length: GZ * 2 + 0.4, bogieSpacing: G_TRUCK * 2, topY: G_ROOF + 0.1, kind: 'passenger', arrType: 'goldstar',
    seat: { x: 0.78, y: G_UP + 0.42, z: 4 },
    interior: { floorY: G_UP, halfW: 0.3, zMin: -GZ + 0.4, zMax: GZ - 1.4, seats, gangway: true, eye: 1.5, ceilY: G_TOP - 0.1 },
  };
}

// ====================================================================== freight cars (the game's own builders)
const LOADS = [['containers', 0xb3261e], ['crates', 0xa58a62], ['dome', 0x9aa0a8], ['cars', 0x8a8f96]];
const TANKS = [0x1b1d21, 0xe8eaed, 0x1b1d21, 0x2c3a52];
export const buildARRWellCar = (i = 0) => buildWellCar(i);
// coal from the Usibelli mine at Healy: open hoppers heaped with coal
export const buildARRCoalHopper = (i = 0) => buildOpenHopper(0x23262b, String(15100 + i * 7), 13.8, 0x121316);
export const buildARRBoxcar = (i = 0) => buildBoxcar([ARR_BLUE, 0x7a3b2e, 0x3a4048][i % 3]);
// fuel from the refinery at North Pole
export const buildARRTankCar = (i = 0) => buildTankCar(TANKS[i % TANKS.length]);
// what comes off the rail barge at Whittier on flat cars: containers, crated machinery, a tank, pickup trucks
export function buildARRFlat(i = 0) {
  const [load, loadColor] = LOADS[i % LOADS.length];
  return buildFlatCar({ deck: 0x5f4a30, load, loadColor });
}
// a bare 13.6 m flat for two 20-foot containers, which the port's crane sets down on it (alaska-bigport.js)
export function buildARRContainerFlat() {
  const c = buildFlatCar({ deck: 0x4b5057, length: 13.6, bogieSpacing: 9.6 });
  c.kind = 'freight'; c.arrType = 'flat'; c.deckY = 1.3;
  return c;
}
const FREIGHT = { well: buildARRWellCar, hopper: buildARRCoalHopper, box: buildARRBoxcar, tank: buildARRTankCar, flat: buildARRFlat };

// ====================================================================== whole trains
// (alaskaops.js calls these three; every car is tagged with its kind so the physics weighs it properly)
export function makeARRLoco(number, type = 'sd70') {
  const loco = type === 'gp40' ? buildARRGP40(number) : buildARRSD70MAC(number);
  loco.kind = 'loco';
  loco.isLoco = true;
  return [loco];
}
// The Denali Star behind its engine, in the order the real train runs: baggage car, coaches, the Vista-Dome,
// the dining car, and the GoldStar domes at the back with the open deck last. `count` cars.
const STAR_ORDER = {
  1: ['coach'], 2: ['coach', 'goldstar'], 3: ['coach', 'dome', 'goldstar'], 4: ['coach', 'dome', 'diner', 'goldstar'],
  5: ['baggage', 'coach', 'dome', 'diner', 'goldstar'], 6: ['baggage', 'coach', 'dome', 'diner', 'goldstar', 'goldstar'],
};
const STAR_BUILD = { coach: buildARRCoach, dome: buildARRVistaDome, diner: buildARRDiner, baggage: buildARRBaggage, goldstar: buildARRGoldStar };
const STAR_NUM = { coach: ['203', '205', '208', '210'], dome: ['521', '522'], diner: ['451', '452'], baggage: ['110'], goldstar: ['651', '652', '653'] };
export function makeARRPassenger(count = 4) {
  const n = Math.max(1, Math.round(count)), order = STAR_ORDER[Math.min(n, 6)].slice();
  while (order.length < n) order.splice(2, 0, 'coach');                     // a longer train gets more coaches
  const used = {};
  // isLoco = false: the night lights (gfx/nightlights.js) give a headlight to a train's first car unless it says it
  // is not an engine. Cars standing without an engine (a ship's cars on the dock track) used to shine one.
  return order.map((t) => { used[t] = (used[t] || 0) + 1; const c = STAR_BUILD[t](STAR_NUM[t][(used[t] - 1) % STAR_NUM[t].length]); c.kind = 'passenger'; c.isLoco = false; return c; });
}
export function makeARRFreight(types = ['well', 'box', 'hopper']) {
  return types.map((t, i) => {
    const c = (FREIGHT[t] || buildARRBoxcar)(i);
    c.kind = 'freight';
    c.isLoco = false;
    c.arrType = t;
    return c;
  });
}

// Every Frontier Railroad train, for tests and for anyone who wants to list them: { id, name, desc, make() }.
export const ARR_TRAINS = [
  { id: 'arr-denali-star', name: 'Denali Star', desc: 'Anchorage – Talkeetna – Denali – Fairbanks', make: () => [buildARRSD70MAC('4323'), buildARRSD70MAC('4326'), ...makeARRPassenger(6)] },
  { id: 'arr-coastal-classic', name: 'Coastal Classic', desc: 'Anchorage – Seward', make: () => [buildARRSD70MAC('4320'), ...makeARRPassenger(4)] },
  { id: 'arr-glacier-discovery', name: 'Glacier Discovery', desc: 'Anchorage – Whittier', make: () => [buildARRGP40('3009'), ...makeARRPassenger(3)] },
  { id: 'arr-coal', name: 'Healy coal train', desc: 'Usibelli mine – Fairbanks', make: () => [buildARRSD70MAC('4008'), buildARRSD70MAC('4011'), ...makeARRFreight(['hopper', 'hopper', 'hopper', 'hopper', 'hopper', 'hopper'])] },
  { id: 'arr-barge', name: 'Whittier barge freight', desc: 'Whittier – Anchorage', make: () => [buildARRGP40('3012'), buildARRGP40('3005'), ...makeARRFreight(['flat', 'flat', 'tank', 'box', 'flat', 'tank', 'box'])] },
  { id: 'arr-coast-freight', name: 'Seward freight', desc: 'Seward – Anchorage', make: () => [buildARRSD70MAC('4015'), ...makeARRFreight(['well', 'well', 'well', 'box', 'tank'])] },
];
