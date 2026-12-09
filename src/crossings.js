// crossings.js — REAL American grade-crossing hardware. Each crossing gets TWO
// assemblies, one guarding each road approach on the right-hand side of oncoming
// traffic: a white round mast with a RAILROAD/CROSSING crossbuck, two red light
// heads under black hoods that flash alternately, a striped gate arm that swings
// down level across the lane, a silver relay cabinet, a STOP ON RED SIGNAL plate
// and a concrete foundation pad. Exactly 2 shared lamp materials exist in this
// module; flashing only swaps mesh.material references. ONE CanvasTexture holds
// all the lettering for every crossing. Zero allocations per frame.
import * as THREE from 'three';
import { mergeParts, PART_MAT, smoothstep } from './util.js';
import { heightAt, addWalkable } from './world.js';
import { wedgeGeo } from './shapes.js';
import { crossingBell } from './audio.js';

const HALF_PI = Math.PI / 2;
const WHITE = 0xf4f4ee, BLACK = 0x16161a, DARK = 0x3c3c44, SILVER = 0xc9ced4;
const CONC = 0xa9a8a0, RED = 0xc8231c, WEIGHT = 0x2c2c30;

// the ONLY two lamp materials in the game's crossings — lit and dark red.
// update() swaps mesh.material between these refs, never creates materials.
const MAT_LIT = new THREE.MeshLambertMaterial({ color: 0x8a1410, emissive: 0xff2a1e, emissiveIntensity: 1.0 });
const MAT_DARK = new THREE.MeshLambertMaterial({ color: 0x521210, emissive: 0x1c0404, emissiveIntensity: 1.0 });

// red lens disc, faces +Z (toward approaching traffic)
const lampGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.06, 10);
lampGeo.rotateX(HALF_PI);

// plane with its UVs remapped into a sub-rectangle of the shared sign texture
function textPlane(w, h, u0, u1, v0, v1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  return g;
}

// crossbuck letters are spread evenly along the board, like the real sign
function spacedText(ctx, text, cx, y, totalW) {
  const step = totalW / text.length;
  const x0 = cx - totalW / 2 + step / 2;
  for (let i = 0; i < text.length; i++) ctx.fillText(text[i], x0 + i * step, y);
}

// build-once shared assets: merged static mast geometry, gate arm geometry,
// the three lettering planes and the single shared CanvasTexture material
let ASSETS = null;
function assets() {
  if (ASSETS) return ASSETS;

  // ONE texture for every crossing: row 0 RAILROAD, row 1 CROSSING, row 2 plate
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6f6f0';
  ctx.fillRect(0, 0, 1024, 384);
  ctx.fillStyle = '#101010';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px Arial, sans-serif';
  spacedText(ctx, 'RAILROAD', 512, 66, 880);
  spacedText(ctx, 'CROSSING', 512, 194, 880);
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('STOP ON RED SIGNAL', 512, 322);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshLambertMaterial({ map: tex });

  // static assembly: pad, mast, crossbuck boards, light bar + hoods, plate
  // board, gate motor housing, relay cabinet on its own pad. Road is local +X,
  // approaching traffic looks at local +Z.
  const hood = new THREE.CylinderGeometry(0.17, 0.17, 0.3, 12, 1, true);
  const staticParts = [
    { geo: new THREE.BoxGeometry(1.5, 0.26, 1.3), color: CONC, y: 0.13 },                 // foundation pad
    { geo: new THREE.CylinderGeometry(0.085, 0.1, 4.2, 10), color: WHITE, y: 2.36 },      // 4.2m round white mast
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8), color: WHITE, y: 4.51 },    // finial cap
    { geo: new THREE.BoxGeometry(1.72, 0.235, 0.055), color: WHITE, y: 4.02, rz: Math.PI / 4 },  // crossbuck boards
    { geo: new THREE.BoxGeometry(1.72, 0.235, 0.055), color: WHITE, y: 4.02, z: 0.07, rz: -Math.PI / 4 },
    { geo: new THREE.BoxGeometry(1.12, 0.38, 0.18), color: BLACK, y: 3.1 },               // light bar (black backs)
    { geo: hood, color: BLACK, x: -0.38, y: 3.1, z: 0.16, rx: HALF_PI },                  // left hood
    { geo: hood.clone(), color: BLACK, x: 0.38, y: 3.1, z: 0.16, rx: HALF_PI },           // right hood
    { geo: new THREE.BoxGeometry(0.74, 0.21, 0.05), color: WHITE, y: 2.62, z: 0.02 },     // plate board
    { geo: new THREE.BoxGeometry(0.4, 0.55, 0.34), color: DARK, y: 1.1, z: 0.16 },        // gate motor housing
    // relay cabinet on the far side of the mast from the road (the gate swings out over local -X)
    { geo: new THREE.BoxGeometry(1.1, 0.22, 0.9), color: CONC, x: 1.35, y: 0.11, z: 0.75 },      // cabinet pad
    { geo: new THREE.BoxGeometry(0.72, 1.15, 0.55), color: SILVER, x: 1.35, y: 0.8, z: 0.75 },   // relay cabinet
    { geo: new THREE.BoxGeometry(0.58, 0.92, 0.04), color: 0xb7bbc1, x: 1.35, y: 0.82, z: 1.03 },  // cabinet door
  ];

  // gate arm: pivot at origin, arm runs +X 7m to the tip, counterweight on -X.
  // raised = rotation.z = PI/2 (straight up), down = 0 (level across the lane).
  const armParts = [
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.3, 10), color: DARK, rx: HALF_PI },   // pivot hub
    { geo: new THREE.BoxGeometry(7.0, 0.16, 0.085), color: WHITE, x: 3.5 },               // white arm
    { geo: new THREE.BoxGeometry(0.16, 0.18, 0.1), color: RED, x: 6.93 },                 // red tip
    { geo: new THREE.BoxGeometry(0.7, 0.15, 0.09), color: WHITE, x: -0.4 },               // counterweight arm
    { geo: new THREE.BoxGeometry(0.44, 0.4, 0.2), color: WEIGHT, x: -0.58 },              // counterweight block
  ];
  for (const sx of [0.95, 2.35, 3.75, 5.15, 6.5]) {                                       // red stripes
    armParts.push({ geo: new THREE.BoxGeometry(0.55, 0.18, 0.1), color: RED, x: sx });
  }

  // median mast: the same without the relay cabinet (it would stand in the other carriageway)
  const medianParts = staticParts.slice(0, staticParts.length - 3);

  // Cantilever over a 4-lane highway carriageway (quiet-zone style, like the big crossings on divided US highways):
  // a stout pole beside the gate mast (local +X, away from the road), a two-pipe truss reaching 9.1 m out over both lanes
  // (local -X) at 7 m, and over each lane a pair of red light heads on a black backboard with a white border, 5.9 m up
  // (well over a 4.1 m semi). Lane centres sit at local x = -4.03 and -7.68 (see buildRealCrossings).
  const canti = [
    { geo: new THREE.BoxGeometry(1.4, 0.3, 1.4), color: CONC, x: 1.0, y: 0.15, z: -0.4 },                 // pole footing
    { geo: new THREE.CylinderGeometry(0.16, 0.2, 7.3, 14), color: SILVER, x: 1.0, y: 3.65, z: -0.4 },      // pole
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 9.6, 10), color: SILVER, x: -3.6, y: 7.0, z: -0.4, rz: HALF_PI },  // top chord
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 9.4, 10), color: SILVER, x: -3.5, y: 6.55, z: -0.4, rz: HALF_PI },   // bottom chord
    { geo: new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), color: SILVER, x: 0.3, y: 6.3, z: -0.4, rz: 0.75 },        // knee brace
  ];
  for (let x = 0.4; x > -8.2; x -= 0.9) {                                                                 // truss zig-zag
    canti.push({ geo: new THREE.CylinderGeometry(0.03, 0.03, 0.64, 6), color: SILVER, x: x - 0.22, y: 6.78, z: -0.4, rz: 0.6 * ((Math.round(-x / 0.9) % 2) ? 1 : -1) });
  }
  for (const lx of [-4.03, -7.68]) {
    canti.push(
      { geo: new THREE.BoxGeometry(0.08, 0.55, 0.08), color: SILVER, x: lx, y: 6.3, z: -0.4 },           // hanger
      { geo: new THREE.BoxGeometry(1.62, 0.72, 0.06), color: WHITE, x: lx, y: 5.9, z: -0.36 },           // white border
      { geo: new THREE.BoxGeometry(1.5, 0.6, 0.08), color: BLACK, x: lx, y: 5.9, z: -0.32 },             // backboard
      { geo: hood.clone(), color: BLACK, x: lx - 0.38, y: 5.9, z: -0.14, rx: HALF_PI },
      { geo: hood.clone(), color: BLACK, x: lx + 0.38, y: 5.9, z: -0.14, rx: HALF_PI },
    );
  }
  for (const dy of [1.2, 2.4, 3.6, 4.8]) {                                                                // climbing rungs
    canti.push({ geo: new THREE.BoxGeometry(0.3, 0.03, 0.03), color: DARK, x: 1.0, y: dy, z: -0.2 });
  }

  // RXR pavement marking (MUTCD): a big X with R R, white, laid in each lane ahead of the crossing
  const rc = document.createElement('canvas');
  rc.width = 256; rc.height = 640;
  const rx = rc.getContext('2d');
  rx.strokeStyle = '#ffffff'; rx.fillStyle = '#ffffff'; rx.lineWidth = 22;
  rx.beginPath(); rx.moveTo(24, 40); rx.lineTo(232, 600); rx.moveTo(232, 40); rx.lineTo(24, 600); rx.stroke();
  rx.font = 'bold 150px Arial, sans-serif'; rx.textAlign = 'center'; rx.textBaseline = 'middle';
  rx.save(); rx.translate(52, 320); rx.scale(0.6, 1.6); rx.fillText('R', 0, 0); rx.restore();
  rx.save(); rx.translate(204, 320); rx.scale(0.6, 1.6); rx.fillText('R', 0, 0); rx.restore();
  const rxrTex = new THREE.CanvasTexture(rc);
  rxrTex.colorSpace = THREE.SRGBColorSpace;
  const rxrMat = new THREE.MeshLambertMaterial({ map: rxrTex, transparent: true, alphaTest: 0.4, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  ASSETS = {
    staticGeo: mergeParts(staticParts),
    medianGeo: mergeParts(medianParts),
    cantiGeo: mergeParts(canti),
    rxrMat,
    armGeo: mergeParts(armParts),
    // all three lettering plates of one mast, pre-placed, as ONE mesh
    textGeo: (() => {
      const t1 = textPlane(1.6, 0.2, 0, 1, 2 / 3, 1);
      t1.rotateZ(Math.PI / 4); t1.translate(0, 4.02, 0.045);
      const t2 = textPlane(1.6, 0.2, 0, 1, 1 / 3, 2 / 3);
      t2.rotateZ(-Math.PI / 4); t2.translate(0, 4.02, 0.115);
      const tp = textPlane(0.68, 0.17, 0.25, 0.75, 0, 1 / 3);
      tp.translate(0, 2.62, 0.055);
      const pos = [], nor = [], uv = [];
      for (const g of [t1, t2, tp]) {
        const n = g.toNonIndexed();
        pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); uv.push(...n.attributes.uv.array);
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return out;
    })(),
    signMat,
  };
  return ASSETS;
}

// one assembly: merged static mesh + lettering + 2 lamp lenses + gate arm
//   o.median  the mast stands in a highway median: no relay cabinet, and the arm lowers to local +X instead
//   o.canti   add the cantilever with a pair of flashers over each lane of a 4-lane carriageway
function buildAssembly(k, px, py, pz, yaw, parent, armLen = 1, o = {}) {
  const g = new THREE.Group();
  g.position.set(px, py, pz);
  g.rotation.y = yaw;
  const body = new THREE.Mesh(o.median ? k.medianGeo : k.staticGeo, PART_MAT);
  body.castShadow = true;
  body.receiveShadow = true;
  const text = new THREE.Mesh(k.textGeo, k.signMat);
  const lampL = new THREE.Mesh(lampGeo, MAT_DARK);
  lampL.position.set(-0.38, 3.1, 0.2);
  const lampR = new THREE.Mesh(lampGeo, MAT_DARK);
  lampR.position.set(0.38, 3.1, 0.2);
  // the arm is modelled along +X; turned half round so it lowers across the lane (local -X)
  const arm = new THREE.Mesh(k.armGeo, PART_MAT);
  arm.position.set(o.median ? 0.22 : -0.22, 1.1, 0.36);
  arm.rotation.y = o.median ? 0 : Math.PI;
  arm.rotation.z = HALF_PI; // start raised
  arm.scale.x = armLen;     // a longer arm reaches across both lanes of a highway carriageway
  arm.castShadow = true;
  g.add(body, text, lampL, lampR, arm);
  const lampsL = [lampL], lampsR = [lampR];
  if (o.canti) {
    const cm = new THREE.Mesh(k.cantiGeo, PART_MAT);
    cm.castShadow = true;
    g.add(cm);
    for (const lx of [-4.03, -7.68]) {
      const a = new THREE.Mesh(lampGeo, MAT_DARK); a.position.set(lx - 0.38, 5.9, -0.1);
      const b = new THREE.Mesh(lampGeo, MAT_DARK); b.position.set(lx + 0.38, 5.9, -0.1);
      a.scale.setScalar(1.25); b.scale.setScalar(1.25);   // 12-inch heads over the lanes
      g.add(a, b); lampsL.push(a); lampsR.push(b);
    }
  }
  parent.add(g);
  return { lampL, lampR, arm, lampsL, lampsR };
}

const DECK = 0x8f8d86, ASPHALT = 0x34373b, PAINT = 0xe9e9e4;

// The crossing surface: a concrete deck flush with the railheads right across
// every track of the crossing, a stop line on each approach, and — on city
// streets, which are flat slabs — an asphalt ramp up to the deck on each side.
// Also makes the deck solid ground, with a couple of low steps down each ramp.
function buildDeck(c, parent) {
  const hs = c.halfSpan || 0;
  // (a highway carriageway's deck reaches the middle of the median, so the two decks meet with no gap between)
  const W = (c.halfRoad || 3.5) + (c.city ? (c.walk || 0) : c.oneWay ? 1.0 : 0.4);
  const top = c.railY - 0.03;
  const roadY = c.roadY;
  const rise = Math.max(0.08, top - roadY);
  const dx = Math.sin(c.roadYaw), dz = Math.cos(c.roadYaw);
  const half = hs + 2.4;                    // deck half-length along the road: past the ends of the outermost sleepers
  const RAMP = 7;
  const parts = [
    { geo: new THREE.BoxGeometry(2 * W, rise + 0.1, 2 * half), color: DECK, x: c.x, y: top - (rise + 0.1) / 2, z: c.z, ry: c.roadYaw },
  ];
  // darker joints between the deck panels
  for (let d = -half + 1.2; d < half - 0.5; d += 2.4) {
    parts.push({ geo: new THREE.BoxGeometry(2 * W, 0.02, 0.07), color: 0x5c5a55, x: c.x + dx * d, y: top + 0.004, z: c.z + dz * d, ry: c.roadYaw });
  }
  for (const sgn of [-1, 1]) {
    if (c.city) {
      const mid = sgn * (half + RAMP / 2);
      parts.push({
        geo: wedgeGeo(2 * W, rise + 0.06, RAMP), color: ASPHALT,
        x: c.x + dx * mid, y: roadY - 0.06 + (rise + 0.06) / 2, z: c.z + dz * mid,
        ry: c.roadYaw + (sgn > 0 ? 0 : Math.PI),
      });
    }
    // stop line across the approach lane (traffic keeps right); on one carriageway of a divided highway (oneWay) traffic
    // only comes from behind (-roadYaw side), and the line runs across both its lanes
    const sl = sgn * (hs + 11.2);
    const lane = c.oneWay ? 0 : (c.halfRoad || 3.5) / 2;
    if (!c.oneWay || sgn < 0) parts.push({
      geo: new THREE.BoxGeometry(c.oneWay ? 2 * (c.laneW || 3.65) - 0.3 : (c.halfRoad || 3.5) - 0.3, 0.03, 0.45), color: PAINT,
      x: c.x + dx * sl + dz * lane * sgn, y: roadY + 0.02, z: c.z + dz * sl - dx * lane * sgn, ry: c.roadYaw,
    });
    // solid ground: the ramp as three low steps
    const stepTop = (f) => roadY + rise * f;
    const span = c.city ? RAMP : 7.5;
    for (let i = 0; i < 3; i++) {
      const d0 = half + (span / 3) * i, f = 1 - (i + 0.5) / 3;
      const m = sgn * (d0 + span / 6);
      addWalkable(c.x + dx * m, c.z + dz * m, c.roadYaw, W, span / 6, stepTop(c.city ? f : f * 0.9));
    }
  }
  addWalkable(c.x, c.z, c.roadYaw, W, half, top);
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

// A 4-lane crossing's median: a raised concrete kerb (yellow-painted top) along the left edge of the carriageway from just
// off the deck to where the Jersey barrier starts again (roads.js stops it hs + 26 m away), flexible yellow posts on
// it every 3 m, and an RXR marking in each lane ahead of the crossing. Heights come from the road surface (c.surfAt).
const KERB = 0xb9b7ae, KERB_TOP = 0xe8c21c, POST = 0xf2c418;
const postGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.95, 8);
function buildMedianKerb(c, k, parent) {
  if (!c.surfAt) return null;
  const hs = c.halfSpan || 0, dx = Math.sin(c.roadYaw), dz = Math.cos(c.roadYaw);
  const lx = Math.cos(c.roadYaw), lz = -Math.sin(c.roadYaw);   // left of travel (toward the median)
  const kl = (c.halfRoad || 4.95) + 0.5;                       // kerb centre, 0.5 m off the left edge
  const parts = [];
  for (const sgn of [-1, 1]) {
    for (let d = hs + 3.2; d < hs + 27; d += 2) {
      const a = sgn * (d + 1), y = c.surfAt(a, kl);
      const x = c.x + dx * a + lx * kl, z = c.z + dz * a + lz * kl;
      parts.push({ geo: new THREE.BoxGeometry(0.95, 0.24, 2.02), color: KERB, x, y: y + 0.1, z, ry: c.roadYaw });
      parts.push({ geo: new THREE.BoxGeometry(0.97, 0.02, 2.02), color: KERB_TOP, x, y: y + 0.225, z, ry: c.roadYaw });
      if (Math.round(d - hs - 3.2) % 3 === 0 || d + 2 >= hs + 27) parts.push({ geo: postGeo, color: POST, x, y: y + 0.7, z });
    }
  }
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  // RXR in both lanes, 32 m before the crossing (6 m long, 2.4 m wide, read from the approach)
  for (const lk of [-1.825, 1.825]) {
    const a = -(hs + 32), x = c.x + dx * a + lx * lk, z = c.z + dz * a + lz * lk;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6), k.rxrMat);
    m.rotation.order = 'YXZ';
    m.rotation.set(-HALF_PI, c.roadYaw + Math.PI, 0);
    m.position.set(x, c.surfAt(a, lk) + 0.03, z);
    parent.add(m);
  }
  return mesh;
}

// crossings: [{ x, z, roadYaw, halfSpan, halfRoad, railY, roadY, city, walk }]
//   roadYaw   road direction at the crossing
//   halfSpan  half the distance between the outermost track centre lines (0 for one track)
//   railY     railhead height; roadY = road surface height on the approaches
// The same objects are shared with roads.js: `active` is written here every
// frame and read there, so traffic stops exactly while the gates are down.
export function buildRealCrossings(scene, crossings) {
  const k = assets();
  const root = new THREE.Group();
  const list = [];

  for (const c of crossings) {
    const dx = Math.sin(c.roadYaw), dz = Math.cos(c.roadYaw);
    const rxv = -dz, rzv = dx; // right-hand side of travel along +roadYaw
    const hs = c.halfSpan || 0;
    const back = Math.max(6.5, hs + 5.4);        // masts stand clear of the outermost rail
    const side = (c.halfRoad || 3.5) + 0.9;
    const g = new THREE.Group();
    buildDeck(c, g);
    const baseY = (px, pz) => {
      if (!c.city) return heightAt(px, pz);
      const f = Math.min(1, Math.max(0, (back - hs - 1.6) / 7));
      return (c.railY - 0.03) + (c.roadY - (c.railY - 0.03)) * f;
    };
    // assembly A guards traffic moving +roadYaw: before the tracks, on the right
    // of its lane (American practice), facing back down the road; the gate
    // lowers leftwards across the lane
    const ax = c.x - back * dx + side * rxv, az = c.z - back * dz + side * rzv;
    // On one carriageway of a divided highway (oneWay) all traffic moves +roadYaw. Like the big crossings on divided US
    // highways (and the quiet-zone crossings in New Braunfels): a gate on the right shoulder with a cantilever carrying
    // flashers over each lane, a second gate in the median, the two arms closing a lane each, and a raised median kerb
    // with yellow posts so nobody can drive round the gates. The other carriageway has its own set.
    let a1, a2, extra = null;
    if (c.oneWay) {
      a1 = buildAssembly(k, ax, baseY(ax, az), az, c.roadYaw + Math.PI, g, 0.78, { canti: true });
      const ml = (c.halfRoad || 4.95) + 0.5;      // the median mast stands on the kerb, 0.5 m off the left edge
      const mx = c.x - back * dx - ml * rxv, mz = c.z - back * dz - ml * rzv;
      a2 = buildAssembly(k, mx, baseY(mx, mz), mz, c.roadYaw + Math.PI, g, 0.72, { median: true });
      extra = buildMedianKerb(c, k, g);
    } else {
      a1 = buildAssembly(k, ax, baseY(ax, az), az, c.roadYaw + Math.PI, g);
      // assembly B is the mirror for traffic moving -roadYaw
      const bx = c.x + back * dx - side * rxv, bz = c.z + back * dz - side * rzv;
      a2 = buildAssembly(k, bx, baseY(bx, bz), bz, c.roadYaw, g);
    }
    root.add(g);
    c.active = false;
    list.push({
      spot: c, group: g, x: c.x, z: c.z, active: false, offT: 0, p: 0, lamp: 0,
      armA: a1.arm, armB: a2.arm,
      lampsL: [...a1.lampsL, ...a2.lampsL], lampsR: [...a1.lampsR, ...a2.lampsR],
    });
  }
  scene.add(root);

  let time = 0, bellT = 0;

  // isTrainNear(x, z, radius) -> boolean is supplied by the caller each frame;
  // (lx, lz) is where the player is listening from
  function update(dt, isTrainNear, lx, lz) {
    time += dt;
    const phase = Math.floor(time * 3.2) % 2; // each lamp flashes ~1.6x per second
    const hear = lx != null;
    let bellD2 = Infinity;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      let d2 = 0;
      if (hear) {
        const ex = c.x - lx, ez = c.z - lz;
        d2 = ex * ex + ez * ez;
        // far-off crossings are neither drawn nor polled
        const vis = d2 < 560 * 560;
        if (c.group.visible !== vis) c.group.visible = vis;
        if (!vis && !c.active) continue;
      }

      // activate while a train is within 120m; arms rise ~2s after it clears
      if (isTrainNear && isTrainNear(c.x, c.z, 120)) {
        c.active = true; c.offT = 0;
      } else if (c.active) {
        c.offT += dt;
        if (c.offT >= 2) c.active = false;
      }
      c.spot.active = c.active;
      if (c.active && d2 < bellD2) bellD2 = d2;

      // gate arms: eased ~2s swing between straight up and level across the road
      const tgt = c.active ? 1 : 0;
      if (c.p !== tgt) {
        c.p += (tgt > c.p ? dt : -dt) * 0.5;
        if (c.p < 0) c.p = 0; else if (c.p > 1) c.p = 1;
        const ang = (1 - smoothstep(0, 1, c.p)) * HALF_PI;
        c.armA.rotation.z = ang;
        c.armB.rotation.z = ang;
      }

      // lights: alternate left/right while active, both dark when idle.
      // state swap assigns shared material refs only — nothing is created.
      const st = c.active ? 1 + phase : 0;
      if (st !== c.lamp) {
        c.lamp = st;
        const mL = st === 1 ? MAT_LIT : MAT_DARK;
        const mR = st === 2 ? MAT_LIT : MAT_DARK;
        for (let j = 0; j < c.lampsL.length; j++) c.lampsL[j].material = mL;
        for (let j = 0; j < c.lampsR.length; j++) c.lampsR[j].material = mR;
      }
    }

    // the bell of the nearest ringing crossing, quieter with distance
    bellT -= dt;
    if (hear && bellD2 < 190 * 190) {
      if (bellT <= 0) {
        bellT = 0.34;
        const f = 1 - Math.sqrt(bellD2) / 190;
        crossingBell(f * Math.sqrt(f));
      }
    } else if (bellT < 0) bellT = 0;
  }

  return { update, list };
}
