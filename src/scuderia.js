// racing team.js — racing team FERRARI: an Italian-style supercar works on the Texas
// grass at [1180, 520]. Sits ~150m+ south of the Raceway Spur end and 25-46m
// north of the highway [1300,580]->[950,540] (clear of the 14m rail / 20m road
// minimums; every piece stays at z <= 540 near this stretch). A rosso-corsa
// steel-framed works hall with a saw-tooth roof and glass entrance (gfx/shed.js), an all-glass showroom
// wing with four display supercars (one yellow), a tall yellow shield pylon
// with the works' own mark (three black chevrons) and 'racing team FERRARI' lettering, and
// a dark test strip with checkered curbs where one red supercar shuttles up
// and down all day. Chunky merged vertex-color geometry — one mesh per object.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker, railsNear } from './world.js';
import { wedgeGeo, taperBoxGeo } from './shapes.js';
import { roadCarFleet, buildRoadCar } from './gfx/roadcar.js';
import { buildShed } from './gfx/shed.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { addNightWindow } from './nightlife.js';

// --- module-level shared materials (never created in loops or update) --------
const GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0xbfdeed, transparent: true, opacity: 0.34, flatShading: true,
  side: THREE.DoubleSide,
});

// palette
const ROSSO = 0xd0241c;            // rosso corsa
const GIALLO = 0xf2c41a;           // shield yellow
const WHITE = 0xf2efe6;
const BLACK = 0x17171a;
const TINT = 0x20262e;             // dark canopy glass
const ASPHALT = 0x3a3a3e;
const FLAG_GREEN = 0x2e8b46, FLAG_RED = 0xce2b37;

// test strip layout (runs east-west south of the hall)
const STRIP_X0 = 1146, STRIP_X1 = 1212, STRIP_Z = 530;
const NSEG = 8, SEG_DX = (STRIP_X1 - STRIP_X0) / NSEG;
const RUN_X0 = 1151, RUN_X1 = 1207, RUN_LEN = RUN_X1 - RUN_X0;
const LEG = 7.5;                   // seconds per pass down the strip
const HALF_PI = Math.PI / 2;

// --- shared helpers -----------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// canvas-lettered board, textured on both ±Z faces (created once per sign)
function letterSign(text, w, h, depth, bg, fg, edge) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = fg; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 47px Arial, sans-serif';
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: edge });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, depth),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// trimmed hedge run between two world points, each box sampling the lawn
function hedgeRun(parts, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / 1.9));
  const yaw = Math.atan2(dx, dz);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x0 + dx * t, z = z0 + dz * t;
    parts.push({
      geo: new THREE.BoxGeometry(1.05, 1.1, len / n + 0.15), color: 0x3a6b34,
      x, y: heightAt(x, z) + 0.38, z, ry: yaw,
    });
  }
}

// narrow Italian cypress: slim trunk + two stacked dark cones
function pushCypress(parts, x, z) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.13, 0.18, 1.0, 6), color: 0x6b4a2c, x, y: g + 0.5, z });
  parts.push({ geo: new THREE.ConeGeometry(0.95, 4.4, 7), color: 0x2d4f2b, x, y: g + 3.1, z });
  parts.push({ geo: new THREE.ConeGeometry(0.6, 2.4, 7), color: 0x35592f, x, y: g + 6.2, z });
}

// =============================================================================
// THE WORKS — a steel-framed hall from the shared builder (gfx/shed.js) in rosso corsa with white steelwork and
// a saw-tooth roof: a glazed entrance under a canopy facing the highway, a roller door for the cars on the west
// wall and one at the back, a strip of windows under the eave. Over the entrance, the tricolore band and the
// lettered board.
// =============================================================================
function buildHall(scene) {
  const hx = 1172, hz = 508;
  const g = heightAt(hx, hz) + 0.05;
  const shed = buildShed({
    w: 26, d: 15, eave: 7, roof: 'sawtooth', teeth: 3, rise: 2.2, bay: 5.2, wall: ROSSO, trim: 0xe9e6dc, roofColor: 0xe4e2da, seed: 1172,
    windows: { sill: 5.0, h: 1.2 },
    doors: [
      { side: 'front', at: 0, w: 7.6, h: 3.6, kind: 'glass' },
      { side: 'left', at: 0, w: 4.4, h: 3.8, kind: 'roller' }, { side: 'back', at: 6, w: 4.4, h: 3.8, kind: 'roller' },
    ],
  });
  shed.group.position.set(hx, g, hz);
  scene.add(shed.group);
  for (const l of shed.lights) addNightWindow(hx + l.x, g + l.y, hz + l.z, l.yaw, l.w, l.h, 0xffe2b0);
  addBlocker(hx, hz, 0, 13.2, 7.7, g + 9.4);
  // the tricolore band and the board over the canopy
  const parts = [];
  for (const [x, c] of [[-2.7, FLAG_GREEN], [0, WHITE], [2.7, FLAG_RED]]) parts.push({ geo: new THREE.BoxGeometry(2.7, 0.4, 0.12), color: c, x, y: 4.62, z: 7.72 });
  const band = staticMesh(parts);
  band.position.set(hx, g, hz);
  scene.add(band);
  const sign = letterSign('racing team FERRARI', 6.5, 1.0, 0.16, '#f5f1e4', '#c01d16', 0xd9d4c8);
  sign.position.set(hx, g + 5.65, hz + 7.75);
  scene.add(sign);
}

// =============================================================================
// THE GLASS SHOWROOM WING — white frame and lid, transparent walls all around
// (one shared glass material), four little supercars on plinths inside. Thin
// wall blockers leave the front door gap open so visitors can wander in.
// =============================================================================
function buildShowroom(scene, glassParts) {
  const sx = 1193, sz = 509.5;
  const g = heightAt(sx, sz);
  const parts = [
    // polished floor slab (top at +0.35)
    { geo: new THREE.BoxGeometry(15.8, 0.7, 11.8), color: 0xdedbd2, y: 0 },
    // white corner posts, red trim ring, fascia and flat lid
    { geo: new THREE.BoxGeometry(0.45, 4.6, 0.45), color: WHITE, x: -7.78, y: 2.0, z: -5.78 },
    { geo: new THREE.BoxGeometry(0.45, 4.6, 0.45), color: WHITE, x: 7.78, y: 2.0, z: -5.78 },
    { geo: new THREE.BoxGeometry(0.45, 4.6, 0.45), color: WHITE, x: -7.78, y: 2.0, z: 5.78 },
    { geo: new THREE.BoxGeometry(0.45, 4.6, 0.45), color: WHITE, x: 7.78, y: 2.0, z: 5.78 },
    { geo: new THREE.BoxGeometry(16.7, 0.16, 12.7), color: ROSSO, y: 4.3 },
    { geo: new THREE.BoxGeometry(16.6, 0.7, 12.6), color: WHITE, y: 4.55 },
    { geo: new THREE.BoxGeometry(16.0, 0.35, 12.0), color: WHITE, y: 5.0 },
  ];
  // slim white mullions around the glass
  for (const mx of [-4.8, -1.6, 1.6, 4.8]) {
    parts.push({ geo: new THREE.BoxGeometry(0.18, 3.8, 0.18), color: WHITE, x: mx, y: 2.25, z: 5.85 });
  }
  for (const mx of [-4, 0, 4]) {
    parts.push({ geo: new THREE.BoxGeometry(0.18, 3.8, 0.18), color: WHITE, x: mx, y: 2.25, z: -5.85 });
  }
  for (const mz of [-2, 2]) {
    parts.push({ geo: new THREE.BoxGeometry(0.18, 3.8, 0.18), color: WHITE, x: 7.85, y: 2.25, z: mz });
  }
  // display cars on white plinths — three rosso, one giallo for variety
  const cars = [
    [-4.1, -2.9, 0.55, ROSSO], [4.1, -2.7, -0.5, GIALLO],
    [-4.3, 2.8, 2.45, ROSSO], [4.3, 2.9, -2.5, ROSSO],
  ];
  for (const [lx, lz, yaw, col] of cars) {
    parts.push({ geo: new THREE.BoxGeometry(2.6, 0.6, 5.0), color: 0xeae7e0, x: lx, y: 0.65, z: lz, ry: yaw });
    addBlocker(sx + lx, sz + lz, yaw, 1.5, 2.7, g + 1.4);
  }
  const room = staticMesh(parts);
  room.position.set(sx, g, sz);
  scene.add(room);
  const show = roadCarFleet('super', cars.map(([lx, lz, yaw, col]) => ({ x: lx, y: 0.95, z: lz, yaw, color: col })));   // gfx/roadcar.js
  show.position.set(sx, g, sz);
  scene.add(show);

  // transparent walls — all panes go into the one shared glass mesh
  glassParts.push(
    { geo: new THREE.BoxGeometry(15.4, 3.8, 0.16), color: 0xffffff, x: sx, y: g + 2.25, z: sz - 5.85 },
    { geo: new THREE.BoxGeometry(0.16, 3.8, 11.4), color: 0xffffff, x: sx + 7.85, y: g + 2.25, z: sz },
    { geo: new THREE.BoxGeometry(6.3, 3.8, 0.16), color: 0xffffff, x: sx - 4.75, y: g + 2.25, z: sz + 5.85 },
    { geo: new THREE.BoxGeometry(6.3, 3.8, 0.16), color: 0xffffff, x: sx + 4.75, y: g + 2.25, z: sz + 5.85 },
    { geo: new THREE.BoxGeometry(3.4, 1.1, 0.16), color: 0xffffff, x: sx, y: g + 3.6, z: sz + 5.85 },
  );
  // thin wall blockers, door gap left open at the front center
  addBlocker(sx, sz - 5.85, 0, 8.1, 0.4, g + 4.9);
  addBlocker(sx + 7.85, sz, 0, 0.4, 6.1, g + 4.9);
  addBlocker(sx - 4.75, sz + 5.85, 0, 3.2, 0.4, g + 4.9);
  addBlocker(sx + 4.75, sz + 5.85, 0, 3.2, 0.4, g + 4.9);
}

// =============================================================================
// THE TEST STRIP — dark pitched asphalt slabs that follow the lawn, checkered
// red/white curbs, center dashes and a little start grid. Returns the strip-top
// height samples the runner car interpolates at zero cost.
// =============================================================================
function buildStrip(scene) {
  const top = new Float32Array(NSEG + 1);
  for (let i = 0; i <= NSEG; i++) top[i] = heightAt(STRIP_X0 + i * SEG_DX, STRIP_Z) + 0.24;
  const topAt = (x) => {           // build-time helper (runtime twin lives in buildScuderia)
    let f = (x - STRIP_X0) / SEG_DX;
    if (f < 0) f = 0; else if (f > NSEG - 1e-3) f = NSEG - 1e-3;
    const i = Math.floor(f), t = f - i;
    return top[i] + (top[i + 1] - top[i]) * t;
  };
  const parts = [];
  for (let i = 0; i < NSEG; i++) {
    const x0 = STRIP_X0 + i * SEG_DX, y0 = top[i], y1 = top[i + 1];
    parts.push({
      geo: new THREE.BoxGeometry(Math.hypot(SEG_DX, y1 - y0) + 0.4, 0.7, 6.4),
      color: ASPHALT, x: x0 + SEG_DX / 2, y: (y0 + y1) / 2 - 0.35, z: STRIP_Z,
      rz: Math.atan2(y1 - y0, SEG_DX),
    });
  }
  // checkered curbs down both edges
  for (let i = 0; i < 44; i++) {
    const x = STRIP_X0 + (i + 0.5) * 1.5;
    const y = topAt(x) + 0.02;
    parts.push({ geo: new THREE.BoxGeometry(1.5, 0.22, 0.5), color: i % 2 ? WHITE : ROSSO, x, y, z: STRIP_Z - 3.35 });
    parts.push({ geo: new THREE.BoxGeometry(1.5, 0.22, 0.5), color: i % 2 ? ROSSO : WHITE, x, y, z: STRIP_Z + 3.35 });
  }
  // white center dashes
  for (let x = STRIP_X0 + 5; x < STRIP_X1 - 4; x += 5.5) {
    parts.push({ geo: new THREE.BoxGeometry(2.2, 0.06, 0.3), color: WHITE, x, y: topAt(x) + 0.04, z: STRIP_Z });
  }
  // start grid near the west end
  for (let r = 0; r < 2; r++) {
    for (let c2 = 0; c2 < 6; c2++) {
      const x = 1152.4 + r * 0.95, z = 527.6 + c2 * 0.95;
      parts.push({ geo: new THREE.BoxGeometry(0.95, 0.05, 0.95), color: (r + c2) % 2 ? BLACK : WHITE, x, y: topAt(x) + 0.045, z });
    }
  }
  scene.add(staticMesh(parts));
  return top;
}

// =============================================================================
// THE SHIELD PYLON — tall concrete column, yellow shield with a tricolore top,
// the works' own mark, three black chevrons (poking through both
// faces), and the lettered 'racing team FERRARI' board lower down.
// =============================================================================
function buildPylon(scene) {
  const px = 1148, pz = 537.5;     // ~25m from the highway centerline
  const g = heightAt(px, pz);
  const parts = [
    { geo: new THREE.CylinderGeometry(1.5, 1.7, 0.6, 12), color: 0xb0aea4, y: 0.25 },
    { geo: new THREE.BoxGeometry(1.1, 11.4, 1.1), color: 0xa9a9a2, y: 5.2 },
    // yellow shield: tapered lower point, main plate, black cap
    { geo: taperBoxGeo(0.9, 0.34, 3.0, 0.34, 1.3), color: GIALLO, y: 9.55 },
    { geo: new THREE.BoxGeometry(3.0, 3.8, 0.34), color: GIALLO, y: 12.1 },
    { geo: new THREE.BoxGeometry(3.4, 0.45, 0.4), color: BLACK, y: 14.1 },
    // Italian tricolore across the shield top
    { geo: new THREE.BoxGeometry(1.0, 0.4, 0.42), color: FLAG_GREEN, x: -1.0, y: 13.65 },
    { geo: new THREE.BoxGeometry(1.0, 0.4, 0.42), color: WHITE, y: 13.65 },
    { geo: new THREE.BoxGeometry(1.0, 0.4, 0.42), color: FLAG_RED, x: 1.0, y: 13.65 },
  ];
  // the works' own mark: three black chevrons, one above another, pointing up
  for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) {
    parts.push({ geo: new THREE.BoxGeometry(1.25, 0.32, 0.46), color: BLACK, x: sd * 0.46, y: 10.85 + k * 0.85, rz: -sd * 0.6 });
  }
  const mesh = staticMesh(parts);
  mesh.position.set(px, g, pz);
  scene.add(mesh);
  addBlocker(px, pz, 0, 0.9, 0.9, g + 14.3);

  const board = letterSign('racing team FERRARI', 5.8, 1.25, 1.3, '#141414', '#f2c41a', 0x141414);
  board.position.set(px, g + 7.5, pz);
  scene.add(board);
}

// =============================================================================
// THE GROUNDS — paver walks, trimmed hedges flanking the doors, two cypresses
// =============================================================================
function buildGrounds(scene) {
  const parts = [];
  // a paved forecourt from the two doors down to the test strip, and an asphalt staff car park east of the
  // showroom with six bays (cars from gfx/roadcar.js). Both lie on the lawn, just above it.
  const pave = (x0, z0, x1, z1, kind, tint, lift) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 6), Math.ceil((z1 - z0) / 6)); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const P = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(P.count * 3), c = new THREE.Color(tint);
    for (let i = 0; i < P.count; i++) { P.setY(i, heightAt(P.getX(i), P.getZ(i)) + lift); uv.setXY(i, P.getX(i) / GROUND_TILE[kind], P.getZ(i) / GROUND_TILE[kind]); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; scene.add(m);
  };
  pave(1159, 515.7, 1201, 526.4, 'paving', 0xcfc8b8, 0.09);
  const PX0 = 1203.5, PZ0 = 500, BAY = 2.8, NB = 6;
  if (!railsNear(PX0 + 5, PZ0 + NB * BAY / 2, 16).length) {
    pave(PX0 - 1.5, PZ0 - 1, PX0 + 11.5, PZ0 + NB * BAY + 1, 'asphalt', 0x62656b, 0.09);
    const cars = [], kinds = ['sedan', 'suv', 'sedan', 'coupe', 'pickup', 'sedan'], cols = [0x8a8f96, 0x1d1f24, 0xe9e9e6, 0xb3161c, 0x23324a, 0x5b6068];
    for (let i = 0; i <= NB; i++) { const z = PZ0 + i * BAY; parts.push({ geo: new THREE.BoxGeometry(5.2, 0.02, 0.12), color: 0xe9e9e2, x: PX0 + 2.6, y: heightAt(PX0 + 2.6, z) + 0.105, z }); }
    for (let i = 0; i < NB; i++) if (i !== 3) { const z = PZ0 + (i + 0.5) * BAY, x = PX0 + 2.7; cars.push([kinds[i], { x, y: heightAt(x, z) + 0.09, z, yaw: -HALF_PI, color: cols[i] }]); }
    for (const k of new Set(cars.map((c) => c[0]))) scene.add(roadCarFleet(k, cars.filter((c) => c[0] === k).map((c) => c[1])));
  }
  // hedges flanking the entrance walk, the showroom door and the west wall
  hedgeRun(parts, 1161, 518.6, 1169, 518.6);
  hedgeRun(parts, 1175, 518.6, 1183, 518.6);
  hedgeRun(parts, 1186.8, 518.9, 1190.6, 518.9);
  hedgeRun(parts, 1195.4, 518.9, 1199.2, 518.9);
  hedgeRun(parts, 1157.2, 503, 1157.2, 513);
  // two slim cypress sentries by the entrance
  pushCypress(parts, 1163.6, 521.6);
  pushCypress(parts, 1180.4, 521.6);
  scene.add(staticMesh(parts));
}

// =============================================================================
export function buildScuderia(scene) {
  const glassParts = [];
  buildHall(scene);
  buildShowroom(scene, glassParts);
  const stripTop = buildStrip(scene);
  buildPylon(scene);
  buildGrounds(scene);

  // every pane on the site in ONE translucent mesh with the shared material
  const glass = new THREE.Mesh(mergeParts(glassParts), GLASS_MAT);
  scene.add(glass);

  // strip-top height at x — piecewise-linear over the precomputed samples,
  // exactly matching the pitched asphalt slabs. Zero allocations.
  function stripTopAt(x) {
    let f = (x - STRIP_X0) / SEG_DX;
    if (f < 0) f = 0; else if (f > NSEG - 1e-3) f = NSEG - 1e-3;
    const i = f | 0, t = f - i;
    return stripTop[i] + (stripTop[i + 1] - stripTop[i]) * t;
  }

  // the test driver — one red supercar that loops up and down the strip
  const runner = buildRoadCar({ type: 'super', color: ROSSO, accent: 0xf2efe6 });
  runner.position.set(RUN_X0, stripTopAt(RUN_X0), STRIP_Z);
  runner.rotation.y = HALF_PI;
  scene.add(runner);

  let time = 0;
  function update(dt) {
    time += dt;
    const u = time % (LEG * 2);
    const fwd = u < LEG;
    const s = (fwd ? u : u - LEG) / LEG;
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * s);   // eases at both ends
    const x = fwd ? RUN_X0 + RUN_LEN * eased : RUN_X1 - RUN_LEN * eased;
    // pirouette through the 180 while nearly stopped at the end of the strip
    let k = s / 0.16; if (k > 1) k = 1;
    k = k * k * (3 - 2 * k);
    const dir = fwd ? 1 : -1;
    runner.rotation.y = dir * (Math.PI * k - HALF_PI);
    runner.position.x = x;
    runner.position.y = stripTopAt(x);
  }

  return {
    places: [
      { name: 'racing team Rosso Racing', x: 1180, z: 520, kind: 'secret', key: 'place:racing team Motors' },   // (the old name's key: players who found it keep it)
    ],
    update,
  };
}
