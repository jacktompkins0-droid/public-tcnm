// subway.js — the fully autonomous subway under Austin.
// A closed rounded-rectangle loop at railhead y = -10.5 with a concrete tunnel
// shell, arch ribs, and FOUR bright tiled stations (Austin Downtown, Capitol,
// Riverside, Stadium), each with a street-level stair entrance and kiosk.
// main.js spawns the actual subway train — this module is infrastructure only.
import * as THREE from 'three';
import { mergeParts, PART_MAT, wrap } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior } from './world.js';
import { addSurfaces, lightbox, AD_KINDS } from './gfx/stationkit.js';

const RAIL_Y = -10.5;

// 90° clothoid-eased corner: spiral(Le) -> circular arc(r) -> spiral(Le), so
// the curvature ramps continuously instead of jumping at the straight/arc
// joints (a Catmull-Rom through plain circle points overshoots ~35% there and
// dipped below the 35 m minimum radius). Sampled every ~5.5 m; the first and
// last emitted points land exactly on the adjoining straights. (vx, vz) is the
// corner vertex (where the two straights would meet), d1 the incoming travel
// direction; the corner always turns right (the loop runs clockwise from above).
function clothoidCorner(vx, vz, d1x, d1z, r, Le) {
  const nx = -d1z, nz = d1x;                       // right of travel = turn side
  const thS = Le / (2 * r);                        // heading swept by one spiral
  const total = 2 * Le + r * (Math.PI / 2 - 2 * thS);
  const phiAt = (t) => t < Le
    ? (t * t) / (2 * r * Le)
    : t < total - Le
      ? thS + (t - Le) / r
      : Math.PI / 2 - ((total - t) * (total - t)) / (2 * r * Le);
  const step = 0.05;
  let sx = 0, sy = 0;                              // spiral-end offset (local)
  for (let t = 0; t < Le; t += step) {
    const p = phiAt(t + step / 2);
    sx += step * Math.cos(p); sy += step * Math.sin(p);
  }
  const Ts = sx - r * Math.sin(thS) + sy + r * Math.cos(thS); // vertex->tangent point
  const ox = vx - d1x * Ts, oz = vz - d1z * Ts;
  const pts = [];
  let x = 0, y = 0, nextEmit = 0;
  for (let t = 0; t <= total - 2.5; t += step) {   // stop short of the exit point
    if (t >= nextEmit - 1e-9) {
      pts.push([ox + d1x * x + nx * y, RAIL_Y, oz + d1z * x + nz * y]);
      nextEmit += 5.5;
    }
    const p = phiAt(t + step / 2);
    x += step * Math.cos(p); y += step * Math.sin(p);
  }
  pts.push([vx + nx * Ts, RAIL_Y, vz + nz * Ts]);  // exact exit tangent point
  return pts;
}

// the loop under the city (see SITES.austin in route.js — rect x 1350..2150,
// z 380..740): a rounded rectangle with clothoid-eased corners, clockwise.
// Each straight keeps runs of collinear points (gap-graded near the corners)
// so the 36 m station rooms sit on dead-straight track; verified min curve
// radius ~40 m at every sampling scale (>= 35 m required).
const P = (x, z) => [x, RAIL_Y, z];
const SUBWAY_POINTS = [
  ...clothoidCorner(1448, 470, 0, -1, 56, 14),     // NW corner -> east on z=470
  // north straight — Austin Downtown room covers x 1682..1718
  P(1517, 470), P(1528, 470), P(1550, 470),
  P(1660, 470), P(1680, 470), P(1720, 470), P(1740, 470),
  P(1860, 470), P(1940, 470), P(1972, 470), P(1988, 470),
  ...clothoidCorner(2060, 470, 1, 0, 58, 14),      // NE corner -> south on x=2060
  // east straight — Capitol room covers z 565..601
  P(2060, 540), P(2060, 549), P(2060, 563), P(2060, 583),
  P(2060, 597), P(2060, 601.5),
  ...clothoidCorner(2060, 660, 0, 1, 48, 12),      // SE corner -> west on z=660
  // south straight — Riverside room covers x 1832..1868
  P(2000, 660), P(1988, 660), P(1964, 660),
  P(1890, 660), P(1870, 660), P(1830, 660), P(1810, 660),
  P(1655, 660), P(1569, 660), P(1533, 660), P(1517, 660),
  ...clothoidCorner(1448, 660, -1, 0, 56, 14),     // SW corner -> north on x=1448
  // west straight — Stadium room covers z 542..578
  P(1448, 591), P(1448, 580), P(1448, 558), P(1448, 540), P(1448, 536.5),
];

// palette
const CONCRETE = 0x4a4a50;
const RIB_GRAY = 0x3d3d44;
const WALL_WHITE = 0xe9edef;
const CEIL_WHITE = 0xdfe4e6;
const PLATFORM_GRAY = 0xc3c8cc;
const FLOOR_GRAY = 0x9aa0a4;
const STEP_A = 0x9aa1a8;
const STEP_B = 0x8d939a;
const SAFETY_YELLOW = 0xf2c12e;
const STEEL = 0x8a9097;
const PROP_DARK = 0x3a4046;
const BIN_GRAY = 0x4c565c;

// layout constants
const STREET_Y = 2.0;          // Austin ground level (SITES.austin.ground)
const PLAT_TOP = -9.7;         // platform walking surface
const ROOM_FLOOR = -10.2;      // station room floor (interior ground)
const ROOM_CEIL_Y = -5.6;      // station room ceiling
const ROOM_LEN = 36;           // station room length along the track
const PLAT_LAT = 4.5;          // platform centre, laterally from the track
const STEPS = 12;              // stair steps per entrance
const STEP_RUN = 2.8;          // metres of run per step
const RUN_T0 = 1.5;            // first step centre, metres from the kiosk
const RUN_LEN = STEP_RUN * (STEPS - 1);
const DROP = (STREET_Y - PLAT_TOP) / (STEPS - 1); // even fall per step

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// materials (stations get a small emissive lift so the rooms feel lit)
const tunnelMat = new THREE.MeshLambertMaterial({
  color: CONCRETE, flatShading: true, side: THREE.DoubleSide,
});
const stripMat = new THREE.MeshLambertMaterial({
  color: 0xddeeff, emissive: 0x99aabb, flatShading: true,
});
const roomMat = new THREE.MeshLambertMaterial({
  vertexColors: true, flatShading: true, emissive: 0x2c2f33,
});
const glowMat = new THREE.MeshLambertMaterial({
  vertexColors: true, flatShading: true, emissive: 0xdce6e8,
});

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _white = new THREE.Color(0xffffff);
const _tint = new THREE.Color();

// --- helpers -----------------------------------------------------------------
function inSpan(s, spans, L) {
  for (const sp of spans) {
    if (Math.abs(wrap(s - sp.s + L / 2, L) - L / 2) < sp.half) return true;
  }
  return false;
}

// canvas-texture sign materials (same approach as nameSign in structures.js,
// kept local). One canvas/material pair can be shared by many sign boxes.
function makeSignMats(w, h, draw, sideColor, glow) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: sideColor });
  const face = new THREE.MeshLambertMaterial({ map: tex, emissive: glow, emissiveMap: tex });
  return [side, face];
}

function signBox(mats, boxW, boxH, boxD) {
  const [side, face] = mats;
  return new THREE.Mesh(B(boxW, boxH, boxD), [side, side, side, side, face, face]);
}

function signMesh(w, h, draw, sideColor, glow, boxW, boxH, boxD) {
  return signBox(makeSignMats(w, h, draw, sideColor, glow), boxW, boxH, boxD);
}

// station name plate in the station's accent color — shared by the hanging
// boards and the pillar signs of that station
function stationBoardMats(text, css, accent) {
  return makeSignMats(512, 96, (ctx) => {
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text.toUpperCase(), 256, 50);
  }, accent, 0x999999);
}

function metroSign() {
  return signMesh(128, 128, (ctx) => {
    ctx.fillStyle = '#1233a0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 70);
  }, 0x1233a0, 0xeeeeff, 1.6, 1.6, 0.24);
}

function loopPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// the route map: a simple loop diagram with the four colored stops.
// defs order is [north, east, south, west] around the loop.
function routeMapMats(defs) {
  return makeSignMats(512, 320, (ctx) => {
    ctx.fillStyle = '#16242e';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#42525c'; ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 308);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('AUSTIN METRO', 256, 34);
    ctx.strokeStyle = '#e9edef'; ctx.lineWidth = 9;
    loopPath(ctx, 120, 96, 272, 160, 44);
    ctx.stroke();
    const spots = [[256, 96, 256, 72], [392, 176, 392, 208], [256, 256, 256, 284], [120, 176, 120, 208]];
    ctx.font = 'bold 19px Verdana, sans-serif';
    for (let i = 0; i < defs.length && i < 4; i++) {
      const [dx, dy, lx, ly] = spots[i];
      ctx.fillStyle = defs[i].css;
      ctx.beginPath(); ctx.arc(dx, dy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(defs[i].name.toUpperCase(), lx, ly);
    }
  }, 0x16242e, 0xb9c9d2);
}

// --- tunnel shell ------------------------------------------------------------
// Two wall ribbons (lateral +-3.4, from y-0.3 rising 4.6) and a 7 m wide
// ceiling ribbon, sampled every ~4 m. Same approach as track.js's buildRibbon
// (which is not exported), but with gaps where the station rooms sit.
function buildTunnel(table, spans) {
  const n = Math.max(16, Math.round(table.L / 4));
  const verts = new Float32Array((n + 1) * 6 * 3);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    let rx = _tan.z, rz = -_tan.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const yB = _pos.y - 0.3, yT = _pos.y + 4.3; // -10.8 up to -6.2
    const o = i * 18;
    verts[o + 0] = _pos.x - rx * 3.4; verts[o + 1] = yB; verts[o + 2] = _pos.z - rz * 3.4;
    verts[o + 3] = _pos.x - rx * 3.4; verts[o + 4] = yT; verts[o + 5] = _pos.z - rz * 3.4;
    verts[o + 6] = _pos.x + rx * 3.4; verts[o + 7] = yB; verts[o + 8] = _pos.z + rz * 3.4;
    verts[o + 9] = _pos.x + rx * 3.4; verts[o + 10] = yT; verts[o + 11] = _pos.z + rz * 3.4;
    verts[o + 12] = _pos.x - rx * 3.5; verts[o + 13] = yT; verts[o + 14] = _pos.z - rz * 3.5;
    verts[o + 15] = _pos.x + rx * 3.5; verts[o + 16] = yT; verts[o + 17] = _pos.z + rz * 3.5;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    if (inSpan(((i + 0.5) / n) * table.L, spans, table.L)) continue; // station gap
    const a = i * 6, b = a + 6;
    idx.push(a, b, a + 1, a + 1, b, b + 1);             // left wall
    idx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3); // right wall
    idx.push(a + 4, b + 4, a + 5, a + 5, b + 4, b + 5); // ceiling
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, tunnelMat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// emissive strip lights under the tunnel ceiling, every ~18 m
function buildStripLights(table, spans) {
  const matrices = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  for (let s = 9; s < table.L; s += 18) {
    if (inSpan(s, spans, table.L)) continue; // stations have their own panels
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    e.set(0, Math.atan2(_tan.x, _tan.z), 0);
    q.setFromEuler(e);
    p.set(_pos.x, _pos.y + 4.15, _pos.z);
    m.compose(p, q, sc);
    matrices.push(m.clone());
  }
  const inst = new THREE.InstancedMesh(B(0.5, 0.12, 3.4), stripMat, matrices.length);
  for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
  return inst;
}

// subtle concrete arch ribs every ~20 m along the tube: two posts hugging the
// walls and a header beam under the ceiling. One merged mesh, shared material.
function buildRibs(table, spans) {
  const parts = [];
  for (let s = 10; s < table.L; s += 20) {
    if (inSpan(s, spans, table.L)) continue;
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    const yaw = Math.atan2(_tan.x, _tan.z);
    let rx = _tan.z, rz = -_tan.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    parts.push({ geo: B(0.55, 4.4, 0.7), color: RIB_GRAY, x: _pos.x - rx * 3.1, y: _pos.y + 1.9, z: _pos.z - rz * 3.1, ry: yaw });
    parts.push({ geo: B(0.55, 4.4, 0.7), color: RIB_GRAY, x: _pos.x + rx * 3.1, y: _pos.y + 1.9, z: _pos.z + rz * 3.1, ry: yaw });
    // header beam bottom +3.96 above the railhead — the subway car's roof AC
    // pod tops out at +3.78, so keep >= 0.18 m clearance (top hugs the ceiling)
    parts.push({ geo: B(6.75, 0.32, 0.7), color: RIB_GRAY, x: _pos.x, y: _pos.y + 4.12, z: _pos.z, ry: yaw });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// --- station room --------------------------------------------------------------
// Local frame: origin at the platform centre, +z along the track, +x from the
// track toward the platform (track sits at local x = -4.5, back wall at +3).
// deco: { accent, accentLight, boardMats, routeMats }
function buildRoom(parent, cx, cz, yawRoom, doorZ, deco) {
  const { accent, accentLight } = deco;
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  group.rotation.y = yawRoom;

  // wall-prop slots along the back wall, kept clear of the doorway
  const slots = [-16, -4.6, 4.6, 16].filter((sz) => Math.abs(sz - doorZ) >= 4);
  const boardZ = slots[0];
  const vendZ = slots.length > 1 ? slots[1] : 16;
  const trashZ = slots.length > 2 ? slots[2] : vendZ + 2.4;

  // textured surfaces (gfx/stationkit.js): polished terrazzo platform with a granite edge and the yellow tactile strip,
  // white metro tiles on the walls, a metal slat ceiling
  const surf = { terrazzo: [], granite: [], tactile: [], tile: [], slats: [] };
  surf.terrazzo.push({ w: 5.1, h: 0.9, d: 34, x: 0.45, y: PLAT_TOP - 0.45 });
  surf.tactile.push({ w: 0.6, h: 0.9, d: 34, x: -2.4, y: PLAT_TOP - 0.45 });
  surf.granite.push({ w: 0.3, h: 0.9, d: 34, x: -2.85, y: PLAT_TOP - 0.45 });
  surf.tile.push({ w: 0.02, h: 4.6, d: ROOM_LEN - 0.4, x: -6.995, y: ROOM_FLOOR + 2.3 });
  for (const [z0, z1] of [[-18, doorZ - 2.6], [doorZ + 2.6, 18]]) if (z1 - z0 > 0.4) surf.tile.push({ w: 0.02, h: 3.9, d: z1 - z0 - 0.2, x: 2.995, y: PLAT_TOP + 1.95, z: (z0 + z1) / 2 });
  surf.slats.push({ w: 10.2, h: 0.04, d: ROOM_LEN + 0.2, x: -2.0, y: ROOM_CEIL_Y - 0.02 });
  addSurfaces(group, surf);
  // lit adverts on the far wall, seen from the platform and from the train
  [-12.5, 0, 12.5].forEach((az, i) => lightbox(group, AD_KINDS[(i + Math.round(cx)) % AD_KINDS.length], 1.2, 1.7, -6.93, -6.95, az, Math.PI / 2));

  const parts = [
    // narrow service ledge on the far side of the track
    { geo: B(0.8, 0.4, ROOM_LEN), color: FLOOR_GRAY, x: -6.6, y: ROOM_FLOOR - 0.2 },
    // far wall
    { geo: B(0.35, 5.2, ROOM_LEN), color: WALL_WHITE, x: -7.18, y: -8.0 },
    // ceiling (its underside is the slat ceiling above)
    { geo: B(10.6, 0.3, ROOM_LEN + 0.7), color: CEIL_WHITE, x: -2.0, y: ROOM_CEIL_Y + 0.15 },
  ];

  // back wall (behind the platform), split around the corridor doorway
  for (const [z0, z1] of [[-18, doorZ - 2.6], [doorZ + 2.6, 18]]) {
    const len = z1 - z0;
    if (len < 0.4) continue;
    parts.push({ geo: B(0.35, 5.2, len), color: WALL_WHITE, x: 3.18, y: -8.0, z: (z0 + z1) / 2 });
  }
  parts.push({ geo: B(0.35, 1.0, 5.2), color: WALL_WHITE, x: 3.18, y: -6.1, z: doorZ });

  // tiled accent band on both long walls — alternating accent / light tiles
  for (let ti = 0; ti < 18; ti++) {
    const tz = -17 + ti * 2;
    const col = ti % 2 ? accent : accentLight;
    parts.push({ geo: B(0.12, 0.92, 1.55), color: col, x: -6.96, y: -8.3, z: tz });
    if (Math.abs(tz - doorZ) < 2.9) continue;                       // doorway
    if (Math.abs(tz - boardZ) < 2.4 || Math.abs(tz - vendZ) < 1.6) continue; // wall props
    parts.push({ geo: B(0.12, 0.92, 1.55), color: col, x: 2.96, y: -8.3, z: tz });
  }

  // end walls, with an opening for the trains over the track (local x -4.5)
  for (const ez of [-18, 18]) {
    parts.push({ geo: B(0.8, 5.2, 0.35), color: WALL_WHITE, x: -6.6, y: -8.0, z: ez });
    parts.push({ geo: B(5.8, 5.2, 0.35), color: WALL_WHITE, x: 0.1, y: -8.0, z: ez });
    parts.push({ geo: B(3.4, 0.6, 0.35), color: WALL_WHITE, x: -4.5, y: -5.9, z: ez });
  }

  // accent columns down the platform (kept clear of the doorway), with a
  // name sign on each — riders see the station name from the train
  const colSpots = [];
  for (const colZ of [-14, -7, 7, 14]) {
    if (Math.abs(colZ - doorZ) < 3.5) continue;
    parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, 4.1, 24), color: 0xc4cad0, x: -0.8, y: PLAT_TOP + 2.05, z: colZ });   // round steel-clad column
    parts.push({ geo: new THREE.CylinderGeometry(0.31, 0.31, 0.5, 24), color: accent, x: -0.8, y: PLAT_TOP + 3.05, z: colZ });      // the line's colour band
    parts.push({ geo: new THREE.CylinderGeometry(0.33, 0.33, 0.1, 24), color: PROP_DARK, x: -0.8, y: PLAT_TOP + 0.05, z: colZ });
    colSpots.push(colZ);
  }

  // benches against the back wall (kept clear of the doorway)
  for (const bz of [-10, 10]) {
    if (Math.abs(bz - doorZ) < 5) continue;
    parts.push({ geo: B(0.95, 0.22, 4.2), color: accent, x: 2.4, y: -8.93, z: bz });
    parts.push({ geo: B(0.85, 0.7, 0.35), color: FLOOR_GRAY, x: 2.4, y: -9.4, z: bz - 1.6 });
    parts.push({ geo: B(0.85, 0.7, 0.35), color: FLOOR_GRAY, x: 2.4, y: -9.4, z: bz + 1.6 });
    parts.push({ geo: B(0.14, 0.95, 4.2), color: accent, x: 2.8, y: -8.5, z: bz });
  }

  // turnstile gates just inside the doorway
  for (const o of [-2.1, -0.7, 0.7, 2.1]) {
    parts.push({ geo: B(0.16, 1.1, 0.16), color: STEEL, x: 1.9, y: -9.15, z: doorZ + o });
    parts.push({ geo: B(0.22, 0.1, 0.22), color: accent, x: 1.9, y: -8.56, z: doorZ + o });
  }
  for (const o of [-1.4, 0, 1.4]) {
    parts.push({ geo: B(0.1, 0.07, 1.16), color: STEEL, x: 1.9, y: -8.78, z: doorZ + o });
  }

  // vending machine against the back wall
  parts.push({ geo: B(1.4, 2.1, 0.95), color: accent, x: 2.5, y: -9.1, z: vendZ });
  parts.push({ geo: B(1.5, 0.18, 1.04), color: PROP_DARK, x: 2.5, y: -8.0, z: vendZ });
  parts.push({ geo: B(1.5, 0.22, 1.04), color: PROP_DARK, x: 2.5, y: -10.1, z: vendZ });
  parts.push({ geo: B(0.1, 0.45, 0.28), color: PROP_DARK, x: 2.0, y: -9.35, z: vendZ + 0.42 });

  // trash can
  parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.34, 1.0, 10), color: BIN_GRAY, x: 2.45, y: -9.7, z: trashZ });
  parts.push({ geo: new THREE.CylinderGeometry(0.45, 0.45, 0.14, 10), color: accent, x: 2.45, y: -9.13, z: trashZ });

  // hangers for the name boards
  for (const hz of [-8, 8]) {
    parts.push({ geo: B(0.08, 0.6, 0.08), color: 0x6a7074, y: -5.9, z: hz - 2.2 });
    parts.push({ geo: B(0.08, 0.6, 0.08), color: 0x6a7074, y: -5.9, z: hz + 2.2 });
  }

  const shell = new THREE.Mesh(mergeParts(parts), roomMat);
  shell.receiveShadow = true;
  group.add(shell);

  // emissive white ceiling panels — the strong station lighting
  const glowParts = [];
  for (const gx of [-4.5, 0.3]) {
    for (const gz of [-15, -9, -3, 3, 9, 15]) {
      glowParts.push({ geo: B(2.4, 0.12, 4.4), color: 0xffffff, x: gx, y: ROOM_CEIL_Y - 0.08, z: gz });
    }
  }
  // glowing vending machine front
  glowParts.push({ geo: B(0.1, 1.3, 0.72), color: 0xddeeff, x: 1.97, y: -8.95, z: vendZ - 0.1 });
  group.add(new THREE.Mesh(mergeParts(glowParts), glowMat));

  // hanging station name boards (visible from platform and from the train)
  for (const hz of [-8, 8]) {
    const board = signBox(deco.boardMats, 6, 1.1, 0.14);
    board.position.set(0, -6.35, hz);
    board.rotation.y = Math.PI / 2;
    group.add(board);
  }

  // small name plates on the columns
  for (const colZ of colSpots) {
    const plate = signBox(deco.boardMats, 2.3, 0.5, 0.62);
    plate.position.set(-0.8, -6.7, colZ);
    group.add(plate);
  }

  // route map board on the back wall
  const route = signBox(deco.routeMats, 3.4, 2.1, 0.16);
  route.position.set(2.9, -7.8, boardZ);
  route.rotation.y = -Math.PI / 2;
  group.add(route);

  parent.add(group);
}

// --- street entrance + stair shaft -------------------------------------------
// A straight run of 12 chunky steps from the kiosk down to platform level.
// A separate flat corridor (buildCorridor) joins the stair foot to the room.
function buildStairway(parent, kiosk, ax, az, accent) {
  const yawRun = Math.atan2(ax, az);
  const group = new THREE.Group();
  group.position.set(kiosk[0], 0, kiosk[1]);
  group.rotation.y = yawRun;

  const stepT = (i) => RUN_T0 + STEP_RUN * i;
  const stepY = (i) => STREET_Y - DROP * i;
  const lineY = (t) => STREET_Y - (STREET_Y - PLAT_TOP) * (t - RUN_T0) / RUN_LEN;

  // walkable steps, descending evenly from the street to platform level
  for (let i = 0; i < STEPS; i++) {
    addWalkable(kiosk[0] + ax * stepT(i), kiosk[1] + az * stepT(i), yawRun, 2.4, 1.4, stepY(i));
  }

  // stepped interiors: inside the shaft the ground query follows the stair
  // down instead of the street above
  const zone = (a, b, floor) => addInterior(
    kiosk[0] + ax * ((a + b) / 2), kiosk[1] + az * ((a + b) / 2),
    yawRun, 2.5, (b - a) / 2, floor, floor + 3.3, // sloped stair ceiling ~3.3m up
  );
  zone(stepT(0) - 1.4, stepT(1) + 1.4, 0.0);
  zone(stepT(2) - 1.4, stepT(6) + 1.4, -4.4);
  zone(stepT(7) - 1.4, stepT(9) + 1.4, -8.8);
  zone(stepT(10) - 1.4, stepT(11) + 1.6, ROOM_FLOOR); // bottom landing

  // ---- visible shell (step boxes match the walkable heights exactly) ----
  const parts = [];
  for (let i = 0; i < STEPS; i++) {
    const t = stepT(i), y = stepY(i);
    parts.push({ geo: B(4.8, 1.3, 2.9), color: i % 2 ? STEP_B : STEP_A, y: y - 0.65, z: t });
    parts.push({ geo: B(0.3, 4.0, 2.9), color: WALL_WHITE, x: -2.55, y: y + 1.2, z: t });
    parts.push({ geo: B(0.3, 4.0, 2.9), color: WALL_WHITE, x: 2.55, y: y + 1.2, z: t });
  }
  // sloped concrete ceiling shell over the whole run
  parts.push({
    geo: B(5.7, 0.3, 34), color: CONCRETE,
    y: (STREET_Y + PLAT_TOP) / 2 + 3.45,
    z: RUN_T0 + RUN_LEN / 2,
    rx: Math.atan2(STREET_Y - PLAT_TOP, RUN_LEN),
  });

  // street kiosk: accent posts + canopy over the stair mouth
  for (const px of [-2.45, 2.45]) {
    for (const pz of [-0.8, 3.4]) {
      parts.push({ geo: B(0.28, 3.5, 0.28), color: accent, x: px, y: STREET_Y + 1.75, z: pz });
    }
  }
  parts.push({ geo: B(6.0, 0.3, 5.4), color: accent, y: STREET_Y + 3.5, z: 1.3 });
  parts.push({ geo: B(6.0, 0.5, 0.3), color: WALL_WHITE, y: STREET_Y + 3.15, z: -1.2 });

  const shell = new THREE.Mesh(mergeParts(parts), PART_MAT);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // emissive strips down the stair ceiling
  const glowParts = [];
  for (const t of [8, 15, 22, 29]) {
    glowParts.push({ geo: B(0.5, 0.1, 2.6), color: 0xffffff, y: lineY(t) + 3.1, z: t });
  }
  group.add(new THREE.Mesh(mergeParts(glowParts), glowMat));

  // glowing blue M sign on the canopy
  const m = metroSign();
  m.position.set(0, STREET_Y + 4.6, 1.3);
  group.add(m);

  parent.add(group);
}

// --- flat underground corridor from the stair foot to the room doorway --------
function buildCorridor(parent, foot, door) {
  let dx = door[0] - foot[0], dz = door[1] - foot[1];
  const dLen = Math.hypot(dx, dz) || 1;
  dx /= dLen; dz /= dLen;
  const yawC = Math.atan2(dx, dz);
  // start a little behind the stair foot, end just inside the doorway
  const a = -1.6, b = dLen + 1.5;
  const mx = foot[0] + dx * ((a + b) / 2), mz = foot[1] + dz * ((a + b) / 2);
  addWalkable(mx, mz, yawC, 2.2, (b - a) / 2, PLAT_TOP);
  addInterior(mx, mz, yawC, 2.5, (b - a) / 2 + 0.4, ROOM_FLOOR, ROOM_CEIL_Y);

  const group = new THREE.Group();
  group.position.set(foot[0], 0, foot[1]);
  group.rotation.y = yawC;
  const wMid = (a + dLen) / 2, wLen = dLen - a; // walls stop at the room wall
  const parts = [
    { geo: B(4.4, 0.5, b - a), color: PLATFORM_GRAY, y: PLAT_TOP - 0.25, z: (a + b) / 2 },
    { geo: B(0.32, 4.4, wLen), color: WALL_WHITE, x: -2.46, y: -8.1, z: wMid },
    { geo: B(0.32, 4.4, wLen), color: WALL_WHITE, x: 2.46, y: -8.1, z: wMid },
    { geo: B(5.4, 0.3, wLen), color: CONCRETE, y: -6.05, z: wMid },
  ];
  const shell = new THREE.Mesh(mergeParts(parts), roomMat);
  shell.receiveShadow = true;
  group.add(shell);

  const glowParts = [
    { geo: B(0.5, 0.1, Math.max(2, dLen * 0.7)), color: 0xffffff, y: -6.28, z: dLen / 2 },
  ];
  group.add(new THREE.Mesh(mergeParts(glowParts), glowMat));
  parent.add(group);
}

// --- one full station: room + platform + entrance ------------------------------
function buildStation(parent, table, def, deco) {
  const { anchor, kiosk } = def;
  const s = table.closestS(anchor[0], anchor[1]);
  table.posAt(s, _pos);
  table.tanAt(s, _tan);
  const th = Math.hypot(_tan.x, _tan.z) || 1;
  const tx = _tan.x / th, tz = _tan.z / th;  // horizontal tangent
  const rx = tz, rz = -tx;                    // right of travel
  const yaw = Math.atan2(tx, tz);

  // the platform always sits on the kiosk side of the track, so the stair
  // and corridor never have to cross the tunnel
  const kdx = kiosk[0] - _pos.x, kdz = kiosk[1] - _pos.z;
  const kDist = Math.hypot(kdx, kdz);
  const side = (kdx * rx + kdz * rz) >= 0 ? 1 : -1;
  const flip = side > 0 ? 1 : -1;
  const yawRoom = side > 0 ? yaw : yaw + Math.PI;
  const ux = rx * side, uz = rz * side;       // unit vector: track -> platform
  const cx = _pos.x + ux * PLAT_LAT, cz = _pos.z + uz * PLAT_LAT;

  // ground integration for the platform and the station room
  addWalkable(cx, cz, yawRoom, 3, 17, PLAT_TOP);
  addInterior(cx, cz, yawRoom, 7, 20, ROOM_FLOOR, ROOM_CEIL_Y);

  // stair direction: straight at the platform when the whole run fits before
  // the room's back wall, otherwise parallel to the track (the corridor then
  // bends back to the room — still all on the kiosk side)
  let ax, az;
  if (kDist > 45) {
    ax = (cx - kiosk[0]); az = (cz - kiosk[1]);
    const al = Math.hypot(ax, az) || 1;
    ax /= al; az /= al;
  } else {
    ax = tx; az = tz;
  }
  const t11 = RUN_T0 + RUN_LEN; // distance from the kiosk to the stair foot
  const fx = kiosk[0] + ax * t11, fz = kiosk[1] + az * t11;

  // doorway: the point on the back wall (room local x = +3) nearest the stair
  // foot, kept inside the wall span
  const footZ = flip * ((fx - cx) * tx + (fz - cz) * tz);
  const doorZ = Math.max(-14, Math.min(14, footZ));
  const dwx = cx + ux * 3.0 + tx * (doorZ * flip);
  const dwz = cz + uz * 3.0 + tz * (doorZ * flip);

  buildRoom(parent, cx, cz, yawRoom, doorZ, deco);
  buildStairway(parent, kiosk, ax, az, deco.accent);
  buildCorridor(parent, [fx, fz], [dwx, dwz]);
  return s;
}

// --- public entry point ---------------------------------------------------------
export function buildSubway(scene) {
  const root = new THREE.Group();
  root.name = 'subway';
  scene.add(root);

  const table = new TrackTable(SUBWAY_POINTS);
  root.add(buildTrackMeshes(table, { closed: true }));

  // four stops around the loop, in running order (north, east, south, west).
  // Anchors snap to the nearest track point; kiosk + stair footprints verified
  // numerically clear of the city's deterministic buildings/trees, the ring
  // road and the Austin Industrial Lead spur (nearest rail >= 19 m). NB the
  // spur's return leg bulges to z~560 across x 1960..2057, so the Capitol
  // entrance sits south of it and descends due east into the station.
  const stationDefs = [
    { name: 'Austin Downtown', anchor: [1700, 480], kiosk: [1700, 520], accent: 0x1f8a8d, css: '#1f8a8d' },
    { name: 'Capitol', anchor: [2060, 583], kiosk: [2010, 583], accent: 0x3558b0, css: '#3558b0' },
    { name: 'Riverside', anchor: [1850, 650], kiosk: [1850, 640], accent: 0xd97a32, css: '#d97a32' },
    { name: 'Stadium', anchor: [1448, 560], kiosk: [1466, 584], accent: 0x46963c, css: '#46963c' },
  ];

  // tunnel shell + lights + ribs, with gaps where the station rooms sit
  const spans = stationDefs.map((st) => ({
    s: table.closestS(st.anchor[0], st.anchor[1]),
    half: ROOM_LEN / 2 + 0.5,
  }));
  root.add(buildTunnel(table, spans));
  root.add(buildStripLights(table, spans));
  root.add(buildRibs(table, spans.map((sp) => ({ s: sp.s, half: sp.half + 1.5 }))));

  // one route-map texture shared by every station
  const routeMats = routeMapMats(stationDefs);

  const stops = stationDefs.map((st) => {
    const deco = {
      accent: st.accent,
      accentLight: _tint.set(st.accent).lerp(_white, 0.32).getHex(),
      boardMats: stationBoardMats(st.name, st.css, st.accent),
      routeMats,
    };
    return {
      name: st.name,
      // the platform room is centred on closestS(anchor), so no tweak needed
      s: buildStation(root, table, st, deco),
    };
  });

  let time = 0;
  return {
    table,
    stops,
    update(dt) {
      // subtle fluorescent flicker on the tunnel strip lights
      time += dt;
      stripMat.emissiveIntensity = 0.92 + 0.06 * Math.sin(time * 6.3) + 0.04 * Math.sin(time * 17.7);
    },
  };
}
