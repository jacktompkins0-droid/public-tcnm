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
import { heightAt } from './world.js';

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
    { geo: new THREE.BoxGeometry(1.1, 0.22, 0.9), color: CONC, x: -1.35, y: 0.11, z: 0.75 },     // cabinet pad
    { geo: new THREE.BoxGeometry(0.72, 1.15, 0.55), color: SILVER, x: -1.35, y: 0.8, z: 0.75 },  // relay cabinet
    { geo: new THREE.BoxGeometry(0.58, 0.92, 0.04), color: 0xb7bbc1, x: -1.35, y: 0.82, z: 1.03 }, // cabinet door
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

  ASSETS = {
    staticGeo: mergeParts(staticParts),
    armGeo: mergeParts(armParts),
    txtRail: textPlane(1.6, 0.2, 0, 1, 2 / 3, 1),
    txtCross: textPlane(1.6, 0.2, 0, 1, 1 / 3, 2 / 3),
    txtPlate: textPlane(0.68, 0.17, 0.25, 0.75, 0, 1 / 3),
    signMat,
  };
  return ASSETS;
}

// one assembly: merged static mesh + lettering planes + 2 lamp lenses + gate arm
function buildAssembly(k, px, pz, yaw, parent) {
  const g = new THREE.Group();
  g.position.set(px, heightAt(px, pz), pz);
  g.rotation.y = yaw;
  const body = new THREE.Mesh(k.staticGeo, PART_MAT);
  body.castShadow = true;
  body.receiveShadow = true;
  const t1 = new THREE.Mesh(k.txtRail, k.signMat);
  t1.position.set(0, 4.02, 0.045); t1.rotation.z = Math.PI / 4;
  const t2 = new THREE.Mesh(k.txtCross, k.signMat);
  t2.position.set(0, 4.02, 0.115); t2.rotation.z = -Math.PI / 4;
  const tp = new THREE.Mesh(k.txtPlate, k.signMat);
  tp.position.set(0, 2.62, 0.055);
  const lampL = new THREE.Mesh(lampGeo, MAT_DARK);
  lampL.position.set(-0.38, 3.1, 0.2);
  const lampR = new THREE.Mesh(lampGeo, MAT_DARK);
  lampR.position.set(0.38, 3.1, 0.2);
  const arm = new THREE.Mesh(k.armGeo, PART_MAT);
  arm.position.set(0.22, 1.1, 0.36);
  arm.rotation.z = HALF_PI; // start raised
  arm.castShadow = true;
  g.add(body, t1, t2, tp, lampL, lampR, arm);
  parent.add(g);
  return { lampL, lampR, arm };
}

// crossings: [{ x, z, roadYaw }] — roadYaw is the road direction at the crossing
export function buildRealCrossings(scene, crossings) {
  const k = assets();
  const root = new THREE.Group();
  const list = [];

  for (const c of crossings) {
    const dx = Math.sin(c.roadYaw), dz = Math.cos(c.roadYaw);
    const rxv = dz, rzv = -dx; // right-hand side of travel along +roadYaw
    // assembly A guards traffic moving +roadYaw: 9m before the tracks, 4m right
    // of the lane, facing back down the road (its gate spans local +X = the road)
    const a1 = buildAssembly(k, c.x - 9 * dx + 4 * rxv, c.z - 9 * dz + 4 * rzv, c.roadYaw + Math.PI, root);
    // assembly B is the mirror for traffic moving -roadYaw
    const a2 = buildAssembly(k, c.x + 9 * dx - 4 * rxv, c.z + 9 * dz - 4 * rzv, c.roadYaw, root);
    list.push({
      x: c.x, z: c.z, active: false, offT: 0, p: 0, lamp: 0,
      armA: a1.arm, armB: a2.arm,
      l0: a1.lampL, l1: a2.lampL, r0: a1.lampR, r1: a2.lampR,
    });
  }
  scene.add(root);

  let time = 0;

  // isTrainNear(x, z, radius) -> boolean is supplied by the caller each frame
  function update(dt, isTrainNear) {
    time += dt;
    const phase = Math.floor(time * 3.2) % 2; // each lamp flashes ~1.6x per second

    for (let i = 0; i < list.length; i++) {
      const c = list[i];

      // activate while a train is within 130m; arms rise ~2s after it clears
      if (isTrainNear && isTrainNear(c.x, c.z, 130)) {
        c.active = true; c.offT = 0;
      } else if (c.active) {
        c.offT += dt;
        if (c.offT >= 2) c.active = false;
      }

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
        c.l0.material = mL; c.l1.material = mL;
        c.r0.material = mR; c.r1.material = mR;
      }
    }
  }

  return { update };
}
