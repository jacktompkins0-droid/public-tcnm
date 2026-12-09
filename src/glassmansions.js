// glassmansions.js — modern glass mansions parked beside the little airports.
// Each is a walkable glass house on a stone terrace with an infinity pool, a
// warm wood deck, outdoor furniture, and a name sign — the same modern glass
// look as Jack's Sky Mansion, just a neighborhood of them by the airfields.
//
// Chunky low-poly: one merged PART_MAT mesh per solid cluster, shared
// translucent glass & water materials, no per-frame allocations.
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { domeGeo } from './shapes.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const STONE = 0xd9d3c7, DECK = 0xb4895a, DECK_D = 0x7a5a3a;
const STEEL = 0x2b2f34, WHITE = 0xf4f4ee, CREAM = 0xeae4d8;
const WARM = 0xffd98a, TURF = 0x3f8f4a, WATER = 0x39c0e0;
const PLINTH = 0x6c7075, CARPET = 0xcdb896, BLACK = 0x15171b;

const GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0xbfe6f4, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide,
});
const WATER_MAT = makeWaterMaterial({ color: 0x2a8fb0, opacity: 0.88, scale: 3, strength: 0.35, shore: false });   // pool water (a built basin: no bank, no foam)

// each site: airport-adjacent glass villa (offset clear of the runway strip)
// Offsets sit ~70–110 m off-center so the house is visible from the field
// without blocking takeoff / landing corridors.
// parked well outside the 3× airport pads so the villas stay on their own lots
// Offsets sit ~80–150 m off each airport center so villas never sit on the
// asphalt (runways were relocated 2026-08 to clear tracks / other airports).
const SITES = [
  { name: 'San Antonio Glass House',   x: 96,    z: 874,   yaw: 0.4 },   // (was 100, 850: on the highway)
  { name: 'Austin Sky Villa',          x: 2520,  z: 420,   yaw: -0.5 },
  { name: 'Bandera Glass Estate',      x: 1050,  z: -310,  yaw: 0.2 },   // (was 1100, -280: on the Lone Star Farm spur)
  { name: 'Sandy Pier Glass House',    x: 2350,  z: 100,   yaw: 1.0 },
  { name: 'Houston Hobby Villa',       x: 2300,  z: 1080,  yaw: 0.5 },
  { name: 'Galveston Glass Mansion',   x: 2420,  z: 1550,  yaw: 1.3 },
  { name: 'Spaceport Glass Lodge',     x: 80,    z: 1600,  yaw: -0.2 },
  { name: 'Pinewood Glass Cabin',      x: 120,   z: -1900, yaw: 1.6 },
  { name: 'Telluride Airport Villa',   x: -2850, z: -1750, yaw: 1.0 },
  { name: 'Aspen Field Glass House',   x: -600,  z: 1700,  yaw: 0.15 },
  { name: 'Bergstrom Glass Mansion',   x: 1750,  z: 1150,  yaw: 0.1 },
  // (was 'Houston Hub Glass Estate' at 1550, 1700, beside the big Houston airport: that airport is now on its island,
  //  and the old spot was on the edge of San Antonio International's apron. Now on the mainland shore, looking out at the island.)
  { name: 'Gulf Shore Glass Estate',   x: 1950,  z: 2300,  yaw: 1.4 },
];

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// glowing canvas name plate over the front door
function nameSign(text, w = 5.5) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1d2738';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 36px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // shorten long names so they fit
  const label = text.length > 22 ? text.replace(/\s+(Glass|Villa|Estate|House|Mansion|Lodge|Cabin)\b/g, '') : text;
  ctx.fillText(label.toUpperCase(), 256, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x1d2738 });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.85, 0.12),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// local → world for a site oriented by yaw (forward = +local Z toward the view)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// build one glass mansion at (cx,cz), oriented by yaw
function buildOne(scene, site, anim) {
  const { name, x: CX, z: CZ, yaw } = site;
  // sample ground — lift the pad a little so it sits cleanly on slopes
  let maxH = -Infinity;
  for (let ix = -16; ix <= 16; ix += 4)
    for (let iz = -14; iz <= 14; iz += 4) {
      const [wx, wz] = lw(CX, CZ, yaw, ix, iz);
      const h = heightAt(wx, wz);
      if (h > maxH) maxH = h;
    }
  const FY = maxH + 0.6;
  const WH = 4.2; // wall height

  const solids = [];
  // plinth + terrace deck
  solids.push({ geo: B(34, 0.7, 28), color: PLINTH, y: FY - 0.35 });
  solids.push({ geo: B(32, 0.08, 26), color: STONE, y: FY + 0.02 });
  solids.push({ geo: B(18, 0.07, 12), color: DECK, y: FY + 0.06, z: 4 });
  // turf strip behind the house
  solids.push({ geo: B(28, 0.06, 2.4), color: TURF, y: FY + 0.05, z: -11 });

  // house footprint in local coords: x[-11,11] z[-9,3]
  const HX0 = -11, HX1 = 11, HZ0 = -9, HZ1 = 3;
  // solid steel frame posts at corners
  for (const [lx, lz] of [[HX0, HZ0], [HX1, HZ0], [HX0, HZ1], [HX1, HZ1]]) {
    solids.push({ geo: B(0.28, WH + 0.3, 0.28), color: STEEL, x: lx, y: FY + WH / 2, z: lz });
  }
  // roof fascia (solid white frame) + interior floor
  solids.push({ geo: B(23.2, 0.35, 0.7), color: WHITE, y: FY + WH + 0.15, z: HZ1 + 0.2 });
  solids.push({ geo: B(23.2, 0.35, 0.7), color: WHITE, y: FY + WH + 0.15, z: HZ0 - 0.2 });
  solids.push({ geo: B(0.7, 0.35, 13), color: WHITE, x: HX0 - 0.2, y: FY + WH + 0.15, z: (HZ0 + HZ1) / 2 });
  solids.push({ geo: B(0.7, 0.35, 13), color: WHITE, x: HX1 + 0.2, y: FY + WH + 0.15, z: (HZ0 + HZ1) / 2 });
  solids.push({ geo: B(21.5, 0.06, 11.5), color: CARPET, y: FY + 0.04, z: (HZ0 + HZ1) / 2 });

  // entry canopy
  solids.push({ geo: B(5.5, 0.25, 2.6), color: WHITE, y: FY + 3.1, z: HZ1 + 1.3 });
  solids.push({ geo: B(0.22, 3.0, 0.22), color: STEEL, x: -2.3, y: FY + 1.5, z: HZ1 + 2.4 });
  solids.push({ geo: B(0.22, 3.0, 0.22), color: STEEL, x: 2.3, y: FY + 1.5, z: HZ1 + 2.4 });

  // simple interior furniture (sofa, table, beds) so it reads as a home
  solids.push({ geo: B(3.6, 0.7, 1.5), color: 0x4a6a8a, x: -5, y: FY + 0.45, z: -2 });
  solids.push({ geo: B(3.6, 0.55, 0.4), color: 0x3a5570, x: -5, y: FY + 1.0, z: -2.7 });
  solids.push({ geo: B(1.4, 0.55, 1.4), color: DECK_D, x: 0, y: FY + 0.4, z: -1 });
  solids.push({ geo: B(2.2, 0.45, 3.4), color: 0x8a4a3a, x: 6, y: FY + 0.35, z: -4 });
  solids.push({ geo: B(2.0, 0.35, 0.55), color: CREAM, x: 6, y: FY + 0.75, z: -5.3 });
  // kitchen counter
  solids.push({ geo: B(4.5, 0.95, 0.7), color: WHITE, x: -6, y: FY + 0.55, z: 1.2 });
  solids.push({ geo: B(4.5, 0.08, 0.75), color: STEEL, x: -6, y: FY + 1.05, z: 1.2 });

  // infinity pool on the front deck
  solids.push({ geo: B(10.5, 0.5, 5.2), color: STEEL, y: FY + 0.15, z: 8.2 });
  // outdoor lounge chairs
  for (const lx of [-7, -4.5, 4.5, 7]) {
    solids.push({ geo: B(1.4, 0.25, 2.0), color: WHITE, x: lx, y: FY + 0.25, z: 5.5 });
    solids.push({ geo: B(1.4, 0.7, 0.35), color: WHITE, x: lx, y: FY + 0.55, z: 4.7, rx: -0.35 });
  }
  // planter boxes
  for (const lx of [-14, 14]) {
    solids.push({ geo: B(1.6, 0.7, 4.5), color: DECK_D, x: lx, y: FY + 0.4, z: 0 });
    solids.push({ geo: B(1.4, 0.35, 4.2), color: TURF, x: lx, y: FY + 0.85, z: 0 });
  }

  // a parked sports car by the side drive
  solids.push({ geo: B(2.0, 0.55, 4.4), color: 0x1f4d7a, x: 14, y: FY + 0.55, z: 6 });
  solids.push({ geo: B(1.85, 0.45, 1.6), color: 0x20262e, x: 14, y: FY + 1.1, z: 5.6 });
  solids.push({ geo: B(1.9, 0.35, 1.3), color: 0x1f4d7a, x: 14, y: FY + 0.95, z: 7.4 });
  for (const [dx, dz] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) {
    solids.push({ geo: C(0.32, 0.28, 8), color: BLACK, x: 14 + dx, y: FY + 0.32, z: 6 + dz, rz: Math.PI / 2 });
  }

  // group everything, rotate to face the airport / view
  const group = new THREE.Group();
  group.position.set(CX, 0, CZ);
  group.rotation.y = yaw;
  group.add(staticMesh(solids));

  // glass walls (translucent, separate material) — four sides with front door gap
  function glassPanel(lx0, lz0, lx1, lz1, gap = 0) {
    const horiz = Math.abs(lx1 - lx0) >= Math.abs(lz1 - lz0);
    const len = Math.hypot(lx1 - lx0, lz1 - lz0);
    const mx = (lx0 + lx1) / 2, mz = (lz0 + lz1) / 2;
    const T = 0.18;
    const segs = [];
    if (gap > 0) {
      const half = len / 2;
      const a1 = -gap / 2, b0 = gap / 2;
      if (a1 > -half) segs.push([(-half + a1) / 2, a1 + half]);
      if (b0 < half) segs.push([(b0 + half) / 2, half - b0]);
    } else segs.push([0, len]);
    for (const [off, sl] of segs) {
      const px = horiz ? mx + off : mx, pz = horiz ? mz : mz + off;
      const gw = horiz ? sl : T, gd = horiz ? T : sl;
      const m = new THREE.Mesh(B(gw, WH, gd), GLASS_MAT);
      m.position.set(px, FY + WH / 2, pz);
      m.receiveShadow = true;
      group.add(m);
    }
  }
  glassPanel(HX0, HZ0, HX1, HZ0);                 // back
  glassPanel(HX0, HZ0, HX0, HZ1);                 // west
  glassPanel(HX1, HZ0, HX1, HZ1);                 // east
  glassPanel(HX0, HZ1, HX1, HZ1, 3.6);            // front + door gap

  // glass roof
  {
    const roof = new THREE.Mesh(B(22.4, 0.22, 12.4), GLASS_MAT);
    roof.position.set(0, FY + WH + 0.05, (HZ0 + HZ1) / 2);
    group.add(roof);
  }

  // pool water (shimmers in update)
  {
    const water = new THREE.Mesh(B(9.6, 0.2, 4.4), WATER_MAT);
    water.position.set(0, FY + 0.28, 8.2);
    group.add(water);
    anim.water.push({ m: water, y0: FY + 0.28, ph: (CX + CZ) * 0.01 });
  }

  // warm porch lights (pulse)
  for (const lx of [-2.3, 2.3]) {
    const bulb = new THREE.Mesh(B(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color: WARM }));
    bulb.position.set(lx, FY + 2.9, HZ1 + 2.4);
    group.add(bulb);
    anim.beacons.push({ m: bulb, ph: lx });
  }

  // name sign over the door (world-facing, but parented so it rotates with house)
  const sign = nameSign(name);
  sign.position.set(0, FY + WH - 0.5, HZ1 + 0.2);
  group.add(sign);

  // a few decorative rocks at the plinth edge
  for (const [lx, lz, r] of [[-15, 10, 1.4], [15, 11, 1.6], [-13, -12, 1.2], [14, -11, 1.3]]) {
    const rock = new THREE.Mesh(domeGeo(r, 7), PART_MAT);
    // domeGeo alone has no vertex colors — use a simple Lambert rock
    rock.material = new THREE.MeshLambertMaterial({ color: 0x8d9298, flatShading: true });
    rock.position.set(lx, FY - 0.4, lz);
    rock.castShadow = true;
    group.add(rock);
  }

  scene.add(group);

  // walkables & blockers in world space (yaw-aligned rectangles)
  addWalkable(CX, CZ, yaw, 17, 14, FY);
  // house shell: the glass box is x -11..11, z -9..3 (HX0..HZ1). (It used to be a 24 x 14 m block centred on the
  // plinth, which stood 4 m out past the glass front into the terrace and stopped 2 m short of the back wall.)
  { const [hx, hz] = lw(CX, CZ, yaw, 0, (HZ0 + HZ1) / 2); addBlocker(hx, hz, yaw, (HX1 - HX0) / 2 + 0.1, (HZ1 - HZ0) / 2 + 0.1, FY + WH); }
  const [px, pz] = lw(CX, CZ, yaw, 0, 8.2);
  addBlocker(px, pz, yaw, 5.5, 2.8, FY + 0.6);      // pool rim

  return { x: CX, z: CZ, name };
}

export function buildGlassMansions(scene) {
  const anim = { water: [], beacons: [], T: 0 };
  const places = [];

  for (const site of SITES) {
    const p = buildOne(scene, site, anim);
    places.push({ name: site.name, x: p.x, z: site.z, kind: 'secret' });
  }

  function update(dt) {
    anim.T += dt;
    const T = anim.T;
    for (const w of anim.water) w.m.position.y = w.y0 + Math.sin(T * 1.6 + w.ph) * 0.03;
    for (const bk of anim.beacons) {
      const s = 0.75 + 0.4 * (0.5 + 0.5 * Math.sin(T * 3 + bk.ph));
      bk.m.scale.setScalar(s);
    }
  }

  return { update, places, sites: SITES.map((s) => ({ ...s })) };   // (sites: homedelivery.js brings parcels to each one's door)
}
