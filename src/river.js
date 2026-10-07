// river.js — the river ribbon, the bay water, and the harbor: a wooden dock
// with a crane and containers, ships cruising the bay, and a lighthouse.
// The terrain already carves the riverbed and dips the bay floor (world.js);
// this module only adds water surfaces and the floating/standing things.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { SITES } from './route.js';
import { addWalkable, addBlocker, heightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

const CONTAINER_COLORS = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd8d8d8, 0xb8742d, 0x53428a];

// one shared water material for river + bay
const WATER_MAT = new THREE.MeshLambertMaterial({
  color: 0x3f87b8, transparent: true, opacity: 0.82,
  flatShading: true, side: THREE.DoubleSide,
});

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

// =========================== RIVER & BAY WATER ==============================
// riverTrack is an OpenTrack along RIVER_POINTS; its y values are the water
// surface profile. We lay a flat ribbon 0.45 below the control profile so the
// banks (carved 2.4 deep) read as proper riverbanks.
export function buildRiverAndBay(scene, riverTrack) {
  const step = 6;
  const halfW = 6.5;
  const n = Math.max(2, Math.round(riverTrack.L / step));
  const rings = n + 1;
  const verts = new Float32Array(rings * 2 * 3);
  const norms = new Float32Array(rings * 2 * 3);
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * riverTrack.L;
    riverTrack.posAt(s, p);
    riverTrack.tanAt(s, t);
    let rx = t.z, rz = -t.x; // horizontal vector perpendicular to flow
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const y = p.y - 0.45;
    const o = i * 6;
    verts[o] = p.x - rx * halfW; verts[o + 1] = y; verts[o + 2] = p.z - rz * halfW;
    verts[o + 3] = p.x + rx * halfW; verts[o + 4] = y; verts[o + 5] = p.z + rz * halfW;
    norms[o] = 0; norms[o + 1] = 1; norms[o + 2] = 0;
    norms[o + 3] = 0; norms[o + 4] = 1; norms[o + 5] = 0;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = (i + 1) * 2;
    idx.push(a, b, a + 1, a + 1, b, b + 1); // two up-facing triangles per ring
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const riverMesh = new THREE.Mesh(geo, WATER_MAT);
  riverMesh.receiveShadow = true;
  scene.add(riverMesh);

  // the bay: one big quad at sea level
  const bay = SITES.bay;
  const bayGeo = new THREE.PlaneGeometry(bay.x1 - bay.x0, bay.z1 - bay.z0, 1, 1);
  bayGeo.rotateX(-Math.PI / 2);
  const bayMesh = new THREE.Mesh(bayGeo, WATER_MAT);
  bayMesh.position.set((bay.x0 + bay.x1) / 2, bay.waterY, (bay.z0 + bay.z1) / 2);
  bayMesh.receiveShadow = true;
  scene.add(bayMesh);

  // the Gulf-coast expansion waters: Galveston Bay, the open Gulf (endless SE),
  // east ocean, and the ship channel. Open-sea planes are huge on purpose so
  // looking / flying south or east of Houston–Galveston is water forever.
  const seaMeshes = [];
  for (const s of [SITES.galvbay, SITES.galvgulf, SITES.openseaE, SITES.shipchannel]) {
    if (!s) continue;
    const w = s.x1 - s.x0;
    const d = s.z1 - s.z0;
    // Cap segment density: one big quad is enough for flat water (avoids huge
    // vertex counts on the "infinite" basins).
    const g = new THREE.PlaneGeometry(w, d, 1, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, WATER_MAT);
    m.position.set((s.x0 + s.x1) / 2, s.waterY, (s.z0 + s.z1) / 2);
    m.receiveShadow = true;
    m.userData.waterY = s.waterY;
    // Don't frustum-cull giant sea planes (center can be far while edges are near)
    m.frustumCulled = false;
    scene.add(m);
    seaMeshes.push(m);
  }

  let time = 0;
  return {
    update(dt) {
      time += dt;
      riverMesh.position.y = Math.sin(time * 0.6) * 0.05;
      bayMesh.position.y = bay.waterY + Math.sin(time * 0.6 + 1.7) * 0.05;
      for (let i = 0; i < seaMeshes.length; i++) {
        seaMeshes[i].position.y = seaMeshes[i].userData.waterY + Math.sin(time * 0.6 + i * 1.3) * 0.05;
      }
    },
  };
}

// =============================== SHIPS ======================================
// Ship convention matches rolling stock: forward = +Z, waterline at local y=0.
// Hulls extend below y=0 so they sit down into the water.

// 45 m container freighter: dark hull, white bridge castle aft, box stacks
function buildFreighter() {
  const HULL = 0x2b3440;
  const rng = mulberry32(910715);
  const parts = [
    { geo: B(9, 4.2, 36), color: HULL, y: 0.6 },                              // hull (bottom -1.5)
    { geo: B(9.08, 0.8, 36.08), color: 0x8a2f23, y: 0.1 },                    // waterline stripe
    { geo: B(5.4, 4.2, 8.4), color: HULL, x: 1.75, y: 0.6, z: 19.6, ry: -0.42 }, // bow wedge
    { geo: B(5.4, 4.2, 8.4), color: HULL, x: -1.75, y: 0.6, z: 19.6, ry: 0.42 },
    { geo: B(7.4, 4.2, 3.0), color: HULL, y: 0.6, z: -19.2 },                 // stern
    { geo: B(8.6, 0.4, 35.6), color: 0x6e7480, y: 2.85 },                     // main deck
    { geo: B(5.6, 0.36, 5.4), color: 0x6e7480, y: 2.85, z: 20.4 },            // bow deck
    { geo: B(7.4, 5.2, 4.6), color: 0xeceff1, y: 5.6, z: -15.4 },             // bridge castle
    { geo: B(7.46, 0.95, 4.0), color: 0x27303c, y: 7.5, z: -15.4 },           // bridge windows
    { geo: B(9.6, 0.55, 2.1), color: 0xeceff1, y: 8.4, z: -14.9 },            // bridge wings
    { geo: B(1.9, 2.2, 2.3), color: 0xc0392b, y: 9.3, z: -16.4 },             // funnel
    { geo: B(2.0, 0.5, 2.4), color: 0x232326, y: 10.6, z: -16.4 },            // funnel cap
    { geo: B(0.2, 3.4, 0.2), color: 0xd8d8d8, y: 4.6, z: 21.6 },              // bow mast
  ];
  // colorful container stacks on deck
  for (let row = 0; row < 4; row++) {
    const z = -7.6 + row * 6.7;
    for (const x of [-2.9, 0, 2.9]) {
      const tall = rng() < 0.55 ? 2 : 1;
      for (let lvl = 0; lvl < tall; lvl++) {
        const c = CONTAINER_COLORS[Math.floor(rng() * CONTAINER_COLORS.length)];
        parts.push({ geo: B(2.6, 2.4, 6.2), color: c, x, y: 4.3 + lvl * 2.4, z });
      }
    }
  }
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  return g;
}

// little red tugboat with tire fenders
function buildTug() {
  const RED = 0xb8312a;
  const parts = [
    { geo: B(3.4, 2.3, 7.4), color: RED, y: 0.25 },                           // hull (bottom -0.9)
    { geo: B(2.4, 2.3, 2.4), color: RED, y: 0.25, z: 3.6, ry: Math.PI / 4 },  // pointed bow
    { geo: B(3.5, 0.5, 7.5), color: 0x232326, y: 1.2 },                       // black rub rail
    { geo: B(3.0, 0.2, 6.6), color: 0x8a5a30, y: 1.42 },                      // wood deck
    { geo: B(2.2, 1.6, 2.9), color: 0xf2efe6, y: 2.3, z: 0.6 },               // deckhouse
    { geo: B(2.24, 0.55, 2.94), color: 0x27303c, y: 2.75, z: 0.6 },           // windows
    { geo: B(2.4, 0.22, 3.1), color: 0x3a3a3e, y: 3.2, z: 0.6 },              // roof
    { geo: CYL(0.3, 0.36, 1.3, 7), color: 0x232326, y: 3.8, z: -0.5 },        // funnel
    { geo: CYL(0.33, 0.33, 0.32, 7), color: 0xf2c12e, y: 4.1, z: -0.5 },      // yellow band
  ];
  for (const z of [-2.2, 0, 2.2]) {
    for (const side of [-1, 1]) {
      parts.push({
        geo: new THREE.TorusGeometry(0.42, 0.16, 5, 8), color: 0x1a1a1d,
        x: side * 1.78, y: 0.7, z, ry: Math.PI / 2,
      });
    }
  }
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  return g;
}

// small white sailboat, anchored
function buildSailboat() {
  const WHITE = 0xf4f4ef;
  const parts = [
    { geo: B(1.9, 1.2, 5.6), color: WHITE, y: 0.25 },                         // hull (bottom -0.35)
    { geo: B(1.35, 1.2, 1.35), color: WHITE, y: 0.25, z: 3.0, ry: Math.PI / 4 }, // bow point
    { geo: B(1.94, 0.28, 5.64), color: 0x2d6dbb, y: 0.62 },                   // blue sheer stripe
    { geo: B(1.6, 0.18, 4.6), color: 0xc9a86a, y: 0.94 },                     // deck
    { geo: B(1.1, 0.5, 1.6), color: WHITE, y: 1.2, z: -1.3 },                 // cockpit coaming
    { geo: CYL(0.07, 0.09, 7.2, 6), color: 0x8a6038, y: 4.4, z: 0.6 },        // mast
    { geo: CYL(0.05, 0.06, 3.0, 6), color: 0x8a6038, y: 1.5, z: -0.8, rx: Math.PI / 2 }, // boom
    { geo: new THREE.ConeGeometry(1.6, 5.4, 3), color: 0xffffff, y: 4.0, z: -0.9, sx: 0.06 }, // mainsail
    { geo: new THREE.ConeGeometry(1.1, 3.6, 3), color: 0xf7f3e2, y: 3.4, z: 1.8, sx: 0.06 }, // jib
    { geo: B(0.05, 0.32, 0.6), color: 0xc0392b, y: 7.7, z: 0.9 },             // pennant
  ];
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  return g;
}

// =============================== HARBOR =====================================
export function buildHarbor(scene) {
  const group = new THREE.Group();
  const waterY = SITES.bay.waterY;

  // ---- wooden dock pier: (1855,-455) -> (1855,-525), deck top y = 1.3 ----
  const DX = 1855;
  const dockParts = [];
  let flip = false;
  for (let z = -456; z >= -524; z -= 1.7) { // plank deck
    dockParts.push({ geo: B(14, 0.22, 1.45), color: flip ? 0x8a6038 : 0x7c5631, x: DX, y: 1.19, z });
    flip = !flip;
  }
  for (const ox of [-5.8, 0, 5.8]) { // stringers under the planks
    dockParts.push({ geo: B(0.55, 0.5, 70), color: 0x5d4126, x: DX + ox, y: 0.83, z: -490 });
  }
  for (const ox of [-6.85, 6.85]) { // edge bumper beams
    dockParts.push({ geo: B(0.3, 0.42, 70), color: 0x4a3526, x: DX + ox, y: 1.42, z: -490 });
  }
  for (let z = -459; z >= -523; z -= 8) { // posts down into the water
    for (const ox of [-6.4, 6.4]) {
      dockParts.push({ geo: CYL(0.3, 0.36, 5.4, 7), color: 0x55391f, x: DX + ox, y: -1.5, z });
    }
  }
  for (const z of [-468, -490, -512]) { // bollards
    for (const ox of [-6.2, 6.2]) {
      dockParts.push({ geo: CYL(0.16, 0.22, 0.65, 6), color: 0x33363b, x: DX + ox, y: 1.6, z });
    }
  }

  // ---- stacked shipping containers waiting on the dock (4) ----
  const stacks = [
    { x: 1850.6, z: -466, colors: [0, 1] },
    { x: 1850.6, z: -473.4, colors: [2, 4] },
  ];
  for (const st of stacks) {
    for (let i = 0; i < st.colors.length; i++) {
      const y = 2.58 + i * 2.55;
      dockParts.push({ geo: B(2.5, 2.55, 6.4), color: CONTAINER_COLORS[st.colors[i]], x: st.x, y, z: st.z });
      dockParts.push({ geo: B(2.54, 2.45, 0.35), color: 0x1d1d20, x: st.x, y, z: st.z + 3.1 }); // door ribs
    }
  }

  // ---- harbor crane: tower + jib reaching west over the berth ----
  const CX = 1859, CZ = -512;
  dockParts.push(
    { geo: B(3.4, 0.8, 3.4), color: 0x2f3438, x: CX, y: 1.7, z: CZ },            // pedestal
    { geo: B(2.0, 9.4, 2.0), color: 0xe8a33d, x: CX, y: 6.8, z: CZ },            // tower
    { geo: B(2.2, 0.28, 2.2), color: 0x3a3a3e, x: CX, y: 4.6, z: CZ },           // brace bands
    { geo: B(2.2, 0.28, 2.2), color: 0x3a3a3e, x: CX, y: 7.8, z: CZ },
    { geo: B(2.7, 1.9, 2.5), color: 0xd7dade, x: CX - 0.4, y: 12.45, z: CZ },    // cab
    { geo: B(1.9, 0.8, 2.54), color: 0x9fd8f0, x: CX - 0.8, y: 12.65, z: CZ },   // cab glass
    { geo: B(14, 0.85, 1.05), color: 0xe8a33d, x: CX - 8, y: 11.9, z: CZ },      // jib
    { geo: B(4.6, 0.7, 1.0), color: 0xe8a33d, x: CX + 2.2, y: 11.9, z: CZ },     // counter-jib
    { geo: B(1.3, 2.0, 1.7), color: 0x2f3438, x: CX + 4.0, y: 11.0, z: CZ },     // counterweight
    { geo: B(0.7, 2.0, 0.7), color: 0xe8a33d, x: CX, y: 14.4, z: CZ },           // apex post
    { geo: B(13.9, 0.14, 0.14), color: 0x3a3a3e, x: CX - 6.8, y: 13.8, z: CZ, rz: 0.217 },  // tie bar
    { geo: B(5.1, 0.14, 0.14), color: 0x3a3a3e, x: CX + 2.0, y: 13.75, z: CZ, rz: -0.66 }, // counter tie
  );

  const dockMesh = bodyMesh(dockParts);
  dockMesh.receiveShadow = true;
  group.add(dockMesh);
  addWalkable(1855, -490, 0, 7, 35, 1.3);

  // hanging hook on its own pivot at the jib tip so it can sway
  const hook = new THREE.Group();
  hook.position.set(CX - 13.6, 11.5, CZ);
  hook.add(bodyMesh([
    { geo: B(0.07, 6.2, 0.07), color: 0x26262a, y: -3.1 },     // cable
    { geo: B(0.6, 0.75, 0.4), color: 0xb8312a, y: -6.55 },     // block
    { geo: B(0.12, 0.5, 0.3), color: 0x33363b, y: -7.15 },     // hook shank
    { geo: B(0.12, 0.14, 0.45), color: 0x33363b, y: -7.42, z: 0.1 },
  ]));
  group.add(hook);

  // ---- lighthouse on the bay's east shore (just outside the carved water rect,
  // which now reaches the old 2150 spot — the bay is dredged so nothing pokes
  // through the water, so the lighthouse stands on dry land at the east edge) ----
  const lhX = 2285, lhZ = -520;
  const lh = new THREE.Group();
  lh.position.set(lhX, heightAt(lhX, lhZ) - 0.2, lhZ);
  addBlocker(lhX, lhZ, 0, 2.5, 2.5, lh.position.y + 16);
  const RED = 0xc0392b, WHITE = 0xf2f1ea;
  const radii = [2.15, 1.95, 1.75, 1.55, 1.35];
  const lhParts = [
    { geo: CYL(2.6, 3.0, 1.4, 10), color: 0x9aa0a8, y: 0.7 },                 // plinth
    { geo: CYL(2.05, 2.05, 0.4, 10), color: 0x33363b, y: 11.6 },              // gallery deck
    { geo: new THREE.TorusGeometry(1.85, 0.07, 5, 14), color: 0x33363b, y: 12.2, rx: Math.PI / 2 }, // railing
    { geo: new THREE.ConeGeometry(1.25, 1.3, 8), color: RED, y: 14.0 },       // lamp roof
    { geo: B(0.9, 1.6, 0.4), color: 0x5b3a28, y: 2.2, z: 2.05 },              // door (land side)
    { geo: B(3.2, 2.3, 2.8), color: WHITE, x: 4.4, y: 1.15, z: 1.0 },         // keeper's hut
    { geo: B(3.6, 0.5, 3.2), color: RED, x: 4.4, y: 2.55, z: 1.0 },           // hut roof
  ];
  for (let i = 0; i < 4; i++) { // red & white striped tower
    lhParts.push({ geo: CYL(radii[i + 1], radii[i], 2.5, 10), color: i % 2 ? RED : WHITE, y: 2.65 + i * 2.5 });
  }
  lh.add(bodyMesh(lhParts));
  const lampMat = new THREE.MeshLambertMaterial({
    color: 0xfff4c0, emissive: 0xffd75e, emissiveIntensity: 0.8, flatShading: true,
  });
  const lamp = new THREE.Mesh(CYL(0.8, 0.9, 1.5, 8), lampMat);
  lamp.position.y = 12.6;
  lh.add(lamp);
  group.add(lh);

  // ---- ships ----
  // freighter cruises a slow oval kept inside the deep middle of the bay
  const OV = { cx: 1850, cz: -635, rx: 250, rz: 38, w: 0.016 };
  const freighter = buildFreighter();
  freighter.position.set(OV.cx + OV.rx, waterY, OV.cz);
  group.add(freighter);

  const tug = buildTug();
  tug.position.set(OV.cx + OV.rx + 30, waterY, OV.cz);
  group.add(tug);

  const sail = buildSailboat();
  sail.position.set(1870, waterY, -635);
  sail.rotation.y = 2.4;
  group.add(sail);

  scene.add(group);

  let time = 0;
  let ang = 0;
  return {
    update(dt) {
      time += dt;

      // freighter: parametric oval, heading follows the motion direction
      ang += OV.w * dt;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      freighter.position.set(
        OV.cx + OV.rx * ca,
        waterY + Math.sin(time * 0.5) * 0.06,
        OV.cz + OV.rz * sa,
      );
      freighter.rotation.y = Math.atan2(-OV.rx * sa, OV.rz * ca);
      freighter.rotation.z = Math.sin(time * 0.45) * 0.012;

      // tugboat circles near the freighter
      const b = time * 0.2;
      const cb = Math.cos(b), sb = Math.sin(b);
      tug.position.set(
        freighter.position.x + cb * 30,
        waterY + Math.sin(time * 0.9 + 2) * 0.07,
        freighter.position.z + sb * 18,
      );
      tug.rotation.y = Math.atan2(-sb * 30, cb * 18);
      tug.rotation.z = Math.sin(time * 0.8) * 0.03;

      // sailboat bobs at anchor
      sail.position.y = waterY + Math.sin(time * 0.7 + 1.0) * 0.09;
      sail.rotation.z = Math.sin(time * 0.55) * 0.05;
      sail.rotation.x = Math.sin(time * 0.42 + 0.7) * 0.03;

      // crane hook sways, lighthouse lamp glows
      hook.rotation.x = Math.sin(time * 0.6) * 0.05;
      hook.rotation.z = Math.sin(time * 0.47 + 1.3) * 0.05;
      lampMat.emissiveIntensity = 0.75 + 0.25 * Math.sin(time * 2.2);
    },
  };
}
