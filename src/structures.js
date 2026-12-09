// structures.js — stations, depots, industries, yard tracks, town buildings
import * as THREE from 'three';
import { CUT_HIDE } from './gfx/settings.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { OffsetTrack, buildTrackMeshes } from './track.js';
import { heightAt, meshHeightAt, addTerrainHole, TUNNEL_INSET, addWalkable, addBlocker, addInterior, addRoomWalls, addTunnelWalk, pushOffRails, carvingTracks, lowerTrackAt, BORES, railsNear, onRoadStrip } from './world.js';
import { TRESTLES, TUNNELS } from './route.js';
import { buildBoxcar, buildGondola, buildTankCar } from './stock.js';
import { addNightLamp, addBuildingLights } from './nightlife.js';

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// gable roof = two slanted boxes
function gableRoof(parts, w, d, baseY, color) {
  const half = w / 2;
  const slope = 0.62;
  const panel = Math.hypot(half + 0.3, (half + 0.3) * slope);
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: -half / 2 - 0.05, y: baseY + (half * slope) / 2, rz: Math.atan(slope) });
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: half / 2 + 0.05, y: baseY + (half * slope) / 2, rz: -Math.atan(slope) });
}

function nameSign(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14502e';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#f0e6c8'; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), 256, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(6, 1.1, 0.14),
    [
      new THREE.MeshLambertMaterial({ color: 0x14502e }),
      new THREE.MeshLambertMaterial({ color: 0x14502e }),
      new THREE.MeshLambertMaterial({ color: 0x14502e }),
      new THREE.MeshLambertMaterial({ color: 0x14502e }),
      new THREE.MeshLambertMaterial({ map: tex }),
      new THREE.MeshLambertMaterial({ map: tex }),
    ],
  );
  mesh.castShadow = true;
  return mesh;
}

// places an object beside the track: s along line, lateral offset (+ = right of travel)
function trackSide(table, s, lateral, obj, extraY = 0) {
  table.posAt(s, _pos);
  table.tanAt(s, _tan);
  const rx = _tan.z, rz = -_tan.x;
  const rl = Math.hypot(rx, rz) || 1;
  const x = _pos.x + (rx / rl) * lateral;
  const z = _pos.z + (rz / rl) * lateral;
  obj.position.set(x, heightAt(x, z) + extraY, z);
  obj.rotation.y = Math.atan2(_tan.x, _tan.z);
  return { x, z, yaw: Math.atan2(_tan.x, _tan.z) };
}

function house(rng) {
  const palette = [0xd8c9a8, 0xc97f6a, 0x9db6c9, 0xc9bb6a, 0xb6c9a0, 0xd9d9d9];
  const wallC = palette[Math.floor(rng() * palette.length)];
  const w = 4.5 + rng() * 2.5, d = 4.5 + rng() * 3, h = 2.8 + rng() * 0.8;
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, d), color: wallC, y: h / 2 },
    { geo: new THREE.BoxGeometry(1.0, 1.6, 0.2), color: 0x5b4632, y: 0.8, z: d / 2 },          // door
    { geo: new THREE.BoxGeometry(w + 0.05, 0.8, 0.8), color: 0x9fd8f0, y: h - 1.0, sx: 0.25, x: -w * 0.22 }, // window
  ];
  gableRoof(parts, w, d, h, 0x7a4a36);
  const mesh = staticMesh(parts);
  mesh.userData.footprint = { halfW: w / 2 + 0.2, halfL: d / 2 + 0.2, h: h + 1.6 };
  return mesh;
}

// Is the strip beside `table` (lateral a0..a1 metres to one side, along s0..s1) clear of every OTHER open track?
function sideClear(table, s0, s1, a0, a1, margin = 1.8) {
  for (let s = s0; s <= s1 + 0.01; s += 3) {
    table.posAt(s, _pos); table.tanAt(s, _tan);
    const rl = Math.hypot(_tan.z, _tan.x) || 1, rx = _tan.z / rl, rz = -_tan.x / rl;
    for (let a = a0; a <= a1 + 0.01; a += (a1 - a0) / 3) {
      const x = _pos.x + rx * a, z = _pos.z + rz * a;
      const gy = heightAt(x, z);
      for (const e of railsNear(x, z, margin)) if ((e.t !== table || Math.abs(e.s - s) > 40) && (Math.abs(e.y - _pos.y) < 6 || Math.abs(e.y - gy) < 6)) return false;
    }
  }
  return true;
}

// stationDefs: STATIONS entries with a `table` attached (their home route)
export function buildStations(scene, stationDefs) {
  const stations = [];
  for (const st of stationDefs) {
    const table = st.table;
    const s = table.closestS(st.anchor[0], st.anchor[1]);
    // (5 Dec 2026) where the platform and depot go: beside the stop on the usual side, unless another track runs there
    // (a junction or a connector laid later ran through the depot at five stations). Then the other side, or slid up to
    // 16 m along the line; the depot can also slide along its platform. Trains still stop at s.
    let sp = s, side = 1, dd = 0;
    const platOK = (ss, sd) => (!table.open || (ss - 22 > 0 && ss + 22 < table.L)) && sideClear(table, ss - 22, ss + 22, Math.min(sd * 1.9, sd * 6.1), Math.max(sd * 1.9, sd * 6.1));
    const depOK = (sc, sd) => sideClear(table, sc - 5.5, sc + 5.5, Math.min(sd * 6.6, sd * 12.4), Math.max(sd * 6.6, sd * 12.4), 2.4);
    if (!(platOK(s, 1) && depOK(s, 1))) {
      let best = null;
      for (const [ds, sd] of [[0, 1], [0, -1], [8, 1], [-8, 1], [8, -1], [-8, -1], [16, 1], [-16, 1], [16, -1], [-16, -1]]) {
        if (!platOK(s + ds, sd)) continue;
        const d = [0, 8, -8, 13, -13, 17, -17].find((q) => depOK(s + ds + q, sd));
        if (d !== undefined) { best = [ds, sd, d]; break; }
      }
      if (best) { sp = s + best[0]; side = best[1]; dd = best[2]; }
    }
    const group = new THREE.Group();

    // platform — walkable
    const platform = staticMesh([{ geo: new THREE.BoxGeometry(4.2, 0.9, 44), color: 0xb8a88e, y: 0 }]);
    const info = trackSide(table, sp, side * 4.0, platform, 0);
    table.posAt(s, _pos);
    platform.position.y = _pos.y + 0.05;
    group.add(platform);
    addWalkable(platform.position.x, platform.position.z, info.yaw, 2.1, 22, _pos.y + 0.5);

    // depot building — hollow so you can walk into the waiting room
    const DW = 9, DD = 4.6, DH = 3.4, WT = 0.32, DOOR = 2.2;
    const wallC = st.depotColor;
    const depotParts = [
      // floor + ceiling
      { geo: new THREE.BoxGeometry(DW - 0.1, 0.16, DD - 0.1), color: 0xc9b89a, y: 0.08 },
      { geo: new THREE.BoxGeometry(DW + 0.2, 0.2, DD + 0.2), color: 0x5a4636, y: DH + 0.05 },
      // back wall
      { geo: new THREE.BoxGeometry(DW, DH, WT), color: wallC, y: DH / 2, z: -DD / 2 + WT / 2 },
      // left / right walls
      { geo: new THREE.BoxGeometry(WT, DH, DD), color: wallC, x: -DW / 2 + WT / 2, y: DH / 2 },
      { geo: new THREE.BoxGeometry(WT, DH, DD), color: wallC, x: DW / 2 - WT / 2, y: DH / 2 },
      // front wall flanks + header over the open doorway (local +Z)
      { geo: new THREE.BoxGeometry((DW - DOOR) / 2, DH, WT), color: wallC, x: -(DOOR + DW) / 4, y: DH / 2, z: DD / 2 - WT / 2 },
      { geo: new THREE.BoxGeometry((DW - DOOR) / 2, DH, WT), color: wallC, x: (DOOR + DW) / 4, y: DH / 2, z: DD / 2 - WT / 2 },
      { geo: new THREE.BoxGeometry(DOOR + 0.2, 0.7, WT), color: wallC, y: DH - 0.35, z: DD / 2 - WT / 2 },
      // open doorway (dark recess) + ticket window glass
      { geo: new THREE.BoxGeometry(DOOR - 0.15, 2.15, 0.08), color: 0x2a2218, y: 1.15, z: DD / 2 - 0.05 },
      { geo: new THREE.BoxGeometry(1.4, 0.9, 0.1), color: 0x9fd8f0, x: -2.6, y: 2.15, z: DD / 2 - 0.02 },
      { geo: new THREE.BoxGeometry(1.4, 0.9, 0.1), color: 0x9fd8f0, x: 2.6, y: 2.15, z: DD / 2 - 0.02 },
      // waiting-room benches + ticket counter
      { geo: new THREE.BoxGeometry(3.2, 0.45, 0.7), color: 0x6e5340, x: -2.2, y: 0.55, z: -0.6 },
      { geo: new THREE.BoxGeometry(3.2, 0.55, 0.18), color: 0x5b4632, x: -2.2, y: 0.95, z: -0.95 },
      { geo: new THREE.BoxGeometry(3.2, 0.45, 0.7), color: 0x6e5340, x: 2.2, y: 0.55, z: -0.6 },
      { geo: new THREE.BoxGeometry(3.2, 0.55, 0.18), color: 0x5b4632, x: 2.2, y: 0.95, z: -0.95 },
      { geo: new THREE.BoxGeometry(2.6, 1.15, 0.9), color: 0x5b4632, y: 0.75, z: -1.6 },
      { geo: new THREE.BoxGeometry(2.7, 0.12, 1.0), color: 0x8a6f52, y: 1.35, z: -1.6 },
      { geo: new THREE.BoxGeometry(0.5, 0.35, 0.35), color: 0x2c2c30, x: 0.7, y: 1.55, z: -1.5 }, // ticket stamp
    ];
    gableRoof(depotParts, 5.2, 9.6, DH, 0x4a3526);
    const depot = staticMesh(depotParts);
    trackSide(table, sp + dd, side * 9.5, depot, 0);
    depot.rotation.y += side * Math.PI / 2;
    group.add(depot);
    // walls with front door gap + walkable floor so you can go inside
    addRoomWalls(depot.position.x, depot.position.z, depot.rotation.y, DW / 2 - 0.05, DD / 2 - 0.05, depot.position.y + DH + 0.3, DOOR / 2);
    addWalkable(depot.position.x, depot.position.z, depot.rotation.y, DW / 2 - 0.35, DD / 2 - 0.35, depot.position.y + 0.16);
    // warm windows glowing after dark
    addBuildingLights(depot.position.x, depot.position.z, depot.position.y, depot.rotation.y, { w: 9, d: 4.6, h: 3.4 });

    // station name sign on posts
    const sign = nameSign(st.name);
    trackSide(table, sp + 14, side * 4.6, sign, 3.0);
    const posts = staticMesh([
      { geo: new THREE.BoxGeometry(0.18, 3.0, 0.18), color: 0x4a3526, x: -2.6, y: 1.5 },
      { geo: new THREE.BoxGeometry(0.18, 3.0, 0.18), color: 0x4a3526, x: 2.6, y: 1.5 },
    ]);
    posts.position.copy(sign.position); posts.position.y -= 3.0;
    posts.rotation.y = sign.rotation.y;
    group.add(sign, posts);

    // a lamp post for the 2000s era feel
    const lamp = staticMesh([
      { geo: new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6), color: 0x3a3a3e, y: 2.2 },
      { geo: new THREE.BoxGeometry(0.7, 0.18, 0.3), color: 0x3a3a3e, y: 4.4, x: 0.25 },
      { geo: new THREE.BoxGeometry(0.34, 0.12, 0.3), color: 0xfff3b0, y: 4.3, x: 0.45 },
    ]);
    const lampInfo = trackSide(table, sp - 16, side * 4.6, lamp);
    group.add(lamp);
    addNightLamp(lampInfo.x, heightAt(lampInfo.x, lampInfo.z) + 4.3, lampInfo.z, 0xfff0c0, 1.8);

    scene.add(group);
    group.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; } });
    stations.push({ name: st.name, state: st.state, s, x: info.x, z: info.z, table });
  }
  return stations;
}

// decorative parked cars on a siding
function parkCars(scene, sidetrack, builders, startS) {
  let s = startS;
  const dummyTrack = sidetrack;
  for (const build of builders) {
    const car = build();
    const center = s + car.length / 2;
    dummyTrack.posAt(center + car.bogieSpacing / 2, _pos);
    const a = _pos.clone();
    dummyTrack.posAt(center - car.bogieSpacing / 2, _pos);
    const b = _pos.clone();
    car.group.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const dir = a.sub(b).normalize();
    car.group.rotation.order = 'YXZ';
    car.group.rotation.y = Math.atan2(dir.x, dir.z);
    car.group.rotation.x = -Math.asin(Math.max(-1, Math.min(1, dir.y)));
    scene.add(car.group);
    s += car.length + 1.2;
  }
}

export function buildYardAndIndustries(scene, table, stations) {
  const bandera = stations[0], cactus = stations[1], eagle = stations[2], rio = stations[3];

  // --- Bandera Junction: a proper Beansburg-style 4-track yard ladder + engine
  // terminal (turntable & roundhouse are planted nearby) + grain elevator
  for (const off of [5.0, 9.5, 14.0, 18.5]) {
    const yard = new OffsetTrack(table, bandera.s - 250, bandera.s - 30, off);
    scene.add(buildTrackMeshes(yard, { closed: false }));
  }
  parkCars(scene, new OffsetTrack(table, bandera.s - 250, bandera.s - 30, 9.5),
    [buildBoxcar, () => buildBoxcar(0x5e6b4a), buildGondola], 30);
  parkCars(scene, new OffsetTrack(table, bandera.s - 250, bandera.s - 30, 14.0),
    [buildTankCar, buildTankCar, () => buildBoxcar(0x8a6a3a)], 70);
  parkCars(scene, new OffsetTrack(table, bandera.s - 250, bandera.s - 30, 18.5),
    [buildGondola, () => buildBoxcar(0x4a5a7a), buildGondola, buildBoxcar], 15);

  // engine shed — open door on +Z so you can walk in among the tools
  const SW = 7, SD = 16, SH = 5, ST = 0.36, SDOOR = 5.2;
  const shedParts = [
    { geo: new THREE.BoxGeometry(SW - 0.2, 0.18, SD - 0.2), color: 0x5a5048, y: 0.1 },
    { geo: new THREE.BoxGeometry(SW, SH, ST), color: 0x8a4a3a, y: SH / 2, z: -SD / 2 + ST / 2 },
    { geo: new THREE.BoxGeometry(ST, SH, SD), color: 0x8a4a3a, x: -SW / 2 + ST / 2, y: SH / 2 },
    { geo: new THREE.BoxGeometry(ST, SH, SD), color: 0x8a4a3a, x: SW / 2 - ST / 2, y: SH / 2 },
    { geo: new THREE.BoxGeometry((SW - SDOOR) / 2, SH, ST), color: 0x8a4a3a, x: -(SDOOR + SW) / 4, y: SH / 2, z: SD / 2 - ST / 2 },
    { geo: new THREE.BoxGeometry((SW - SDOOR) / 2, SH, ST), color: 0x8a4a3a, x: (SDOOR + SW) / 4, y: SH / 2, z: SD / 2 - ST / 2 },
    { geo: new THREE.BoxGeometry(SDOOR + 0.2, 0.7, ST), color: 0x8a4a3a, y: SH - 0.35, z: SD / 2 - ST / 2 },
    { geo: new THREE.BoxGeometry(SDOOR - 0.2, 4.2, 0.12), color: 0x2c2c30, y: 2.15, z: SD / 2 - 0.05 },
    // workbenches + oil drums inside
    { geo: new THREE.BoxGeometry(2.4, 0.9, 0.9), color: 0x5b4632, x: -1.8, y: 0.55, z: -3 },
    { geo: new THREE.BoxGeometry(2.5, 0.12, 1.0), color: 0x6e6e74, x: -1.8, y: 1.05, z: -3 },
    { geo: new THREE.CylinderGeometry(0.45, 0.45, 1.0, 8), color: 0x3a3a42, x: 1.8, y: 0.6, z: -4 },
    { geo: new THREE.CylinderGeometry(0.45, 0.45, 1.0, 8), color: 0xc0392b, x: 1.8, y: 0.6, z: -2.6 },
    { geo: new THREE.BoxGeometry(0.3, 3.2, 0.3), color: 0x4a3526, x: 0, y: 1.7, z: -6 },
  ];
  gableRoof(shedParts, 7, 16, 5, 0x4f4f55);
  const shed = staticMesh(shedParts);
  trackSide(table, bandera.s - 290, 14, shed);
  scene.add(shed);
  addRoomWalls(shed.position.x, shed.position.z, shed.rotation.y, SW / 2 - 0.05, SD / 2 - 0.05, shed.position.y + SH + 0.4, SDOOR / 2);
  addWalkable(shed.position.x, shed.position.z, shed.rotation.y, SW / 2 - 0.4, SD / 2 - 0.4, shed.position.y + 0.18);

  const towerParts = [
    { geo: new THREE.CylinderGeometry(2.2, 2.2, 3.4, 10), color: 0x7a4a36, y: 6.4 },
    { geo: new THREE.ConeGeometry(2.5, 1.4, 10), color: 0x4a3526, y: 8.8 },
  ];
  for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
    towerParts.push({ geo: new THREE.BoxGeometry(0.3, 5.0, 0.3), color: 0x5b4632, x: lx, y: 2.5, z: lz });
  }
  const tower = staticMesh(towerParts);
  trackSide(table, bandera.s + 58, 12, tower);
  scene.add(tower);

  const elevatorParts = [
    { geo: new THREE.BoxGeometry(7, 16, 7), color: 0xc9b89a, y: 8 },
    { geo: new THREE.BoxGeometry(3.4, 3.4, 3.4), color: 0xb8a684, y: 17.7 },
    { geo: new THREE.CylinderGeometry(2.1, 2.1, 12, 10), color: 0xd6c7a8, x: 5.6, y: 6 },
    { geo: new THREE.CylinderGeometry(2.1, 2.1, 12, 10), color: 0xd6c7a8, x: 9.0, y: 6 },
    { geo: new THREE.BoxGeometry(1.0, 0.8, 6), color: 0x8a8a92, y: 12, z: 0, x: 2.5, rz: 0.5 },
  ];
  const elevator = staticMesh(elevatorParts);
  trackSide(table, bandera.s + 130, 22, elevator);   // (22 m out: yard track 1 runs 12 m from the main here)
  scene.add(elevator);
  {
    // main elevator tower + the two silos beside it (local +x)
    const yaw = elevator.rotation.y, c = Math.cos(yaw), sN = Math.sin(yaw);
    addBlocker(elevator.position.x, elevator.position.z, yaw, 3.8, 3.8, elevator.position.y + 16);
    addBlocker(elevator.position.x + 7.3 * c, elevator.position.z - 7.3 * sN, yaw, 4.2, 2.5, elevator.position.y + 12);
  }

  // --- Cactus Flats: oil loading spur with parked tank cars
  const oilSpur = new OffsetTrack(table, cactus.s + 50, cactus.s + 190, 5.2);
  scene.add(buildTrackMeshes(oilSpur, { closed: false }));
  parkCars(scene, oilSpur, [buildTankCar, buildTankCar], 40);
  const oilParts = [
    { geo: new THREE.CylinderGeometry(2.6, 2.6, 6.5, 12), color: 0xd9d9d9, y: 3.25, x: 0 },
    { geo: new THREE.CylinderGeometry(2.6, 2.6, 6.5, 12), color: 0xc9c9c9, y: 3.25, x: 6.4 },
    { geo: new THREE.BoxGeometry(0.4, 5.5, 0.4), color: 0x8a8a92, x: -4.4, y: 2.75 },
    { geo: new THREE.BoxGeometry(4.5, 0.3, 0.3), color: 0x8a8a92, x: -2.4, y: 5.2 },
  ];
  const oil = staticMesh(oilParts);
  trackSide(table, cactus.s + 120, 21, oil);   // (21 m out: yard track 2 runs 12 m from the main here)
  scene.add(oil);
  {
    const yaw = oil.rotation.y, c = Math.cos(yaw), sN = Math.sin(yaw);
    addBlocker(oil.position.x + 3.2 * c, oil.position.z - 3.2 * sN, yaw, 6.2, 2.9, oil.position.y + 6);
  }

  // --- Eagle Pass Summit: mine tipple over a spur + log landing
  const mineSpur = new OffsetTrack(table, eagle.s + 60, eagle.s + 200, 5.2);
  scene.add(buildTrackMeshes(mineSpur, { closed: false }));
  parkCars(scene, mineSpur, [buildGondola, buildGondola], 50);
  const tippleParts = [
    { geo: new THREE.BoxGeometry(8, 5, 6), color: 0x6e5a48, y: 9.5 },
    { geo: new THREE.BoxGeometry(3, 4.5, 3), color: 0x5c4c3e, y: 4.2, x: -4.5 },
    { geo: new THREE.BoxGeometry(2.2, 0.5, 5.5), color: 0x4f4f55, y: 8, z: 2.5, rx: 0.6 },
  ];
  for (const [lx, lz] of [[-3, -2.2], [3, -2.2], [-3, 2.2], [3, 2.2]]) {
    tippleParts.push({ geo: new THREE.BoxGeometry(0.5, 7.4, 0.5), color: 0x4a3526, x: lx, y: 3.7, z: lz });
  }
  gableRoof(tippleParts, 8, 6, 12, 0x3f3f44);
  const tipple = staticMesh(tippleParts);
  trackSide(table, eagle.s + 130, 21, tipple);   // (21 m out: its lean-to stood on yard track 3, 12 m from the main)
  scene.add(tipple);

  const logParts = [
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 9, 8), color: 0x6b4a2c, y: 0.5, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 8.4, 8), color: 0x77553a, y: 0.5, x: 1.1, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 8.7, 8), color: 0x5c4028, y: 1.35, x: 0.55, rx: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.4, 6, 0.4), color: 0x8a6f52, x: -3, y: 3, rz: 0.5 },
    { geo: new THREE.BoxGeometry(0.4, 6, 0.4), color: 0x8a6f52, x: -3, y: 3, rz: -0.5 },
  ];
  const logs = staticMesh(logParts);
  trackSide(table, rio.s - 60, 14, logs);
  scene.add(logs);

  // --- town buildings near every station (on that station's own route)
  const rng = mulberry32(4242);
  for (const st of stations) {
    for (let i = 0; i < 6; i++) {
      const h = house(rng);
      const side = 18 + rng() * 36;
      const along = (rng() - 0.5) * 160;
      // (Dec 2026) and off the roads: a house that would stand on a road or its verge moves along the line
      const fpR = Math.hypot(h.userData.footprint.halfW, h.userData.footprint.halfL);
      const onRoad = (x, z) => onRoadStrip(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => onRoadStrip(x + Math.cos(k * Math.PI / 4) * fpR, z + Math.sin(k * Math.PI / 4) * fpR));
      let placed = null;
      for (let t = 0; t < 7; t++) {
        placed = trackSide(st.table, st.s + along + (t ? (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 24 : 0), side, h);
        const c = pushOffRails(placed.x, placed.z, 9);
        if (!onRoad(c.x, c.z)) break;
      }
      const clear = pushOffRails(placed.x, placed.z, 9);
      if (clear.x !== placed.x || clear.z !== placed.z) {
        h.position.set(clear.x, heightAt(clear.x, clear.z), clear.z);
      }
      h.rotation.y = Math.round(h.rotation.y / (Math.PI / 2)) * (Math.PI / 2) + (rng() > 0.7 ? Math.PI / 2 : 0);
      h.position.y = heightAt(h.position.x, h.position.z);
      const fp = h.userData.footprint;
      addBlocker(h.position.x, h.position.z, h.rotation.y, fp.halfW, fp.halfL, h.position.y + fp.h);
      // a few windows glow warm at night (skip the back wall — houses face the street)
      addBuildingLights(h.position.x, h.position.z, h.position.y, h.rotation.y,
        { w: fp.halfW * 2 - 0.4, d: fp.halfL * 2 - 0.4, h: 3, back: false });
    }
  }
}

// glowing circles you step on (or click) to spawn a train
export function buildSpawnPads(scene, stations) {
  const pads = [];
  for (const st of stations) {
    const table = st.table;
    const group = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.2, 0.3, 24),
      new THREE.MeshLambertMaterial({ color: 0xf2c12e, emissive: 0x8a6a10, flatShading: true }),
    );
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.34, 20),
      new THREE.MeshLambertMaterial({ color: 0x11203a, emissive: 0x0a1322, flatShading: true }),
    );
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshLambertMaterial({ color: 0xf2c12e, emissive: 0xa87f15, flatShading: true }),
    );
    gem.position.y = 2.6;
    gem.castShadow = true;
    group.add(disc, inner, gem);
    // on dead-end spurs, keep the pad before the bumper
    const sPad = table.open ? Math.min(st.s + 36, table.L - 30) : st.s + 36;
    const info = trackSide(table, sPad, 8.0, group, 0.05);
    scene.add(group);
    pads.push({
      station: st, x: info.x, z: info.z, group, disc, gem,
      clickables: [disc, inner, gem], inside: false,
    });
  }
  return pads;
}

// a classic switch stand: post + a target that shows which way the switch is set
export function buildSwitchStand(scene, table, s) {
  const group = new THREE.Group();
  const post = staticMesh([
    { geo: new THREE.BoxGeometry(0.16, 2.2, 0.16), color: 0x3a3a3e, y: 1.1 },
    { geo: new THREE.BoxGeometry(0.5, 0.18, 0.5), color: 0x2c2c30, y: 0.1 },
  ]);
  const target = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12),
    new THREE.MeshLambertMaterial({ color: 0x37c46a, emissive: 0x0c3a1c, flatShading: true }),
  );
  target.rotation.x = Math.PI / 2; // face along the track
  target.position.y = 2.5;
  target.castShadow = true;
  group.add(post, target);
  const info = trackSide(table, s - 14, 3.2, group, 0);
  scene.add(group);
  return { group, target, x: info.x, z: info.z };
}

// timber trestles: wherever a track crosses a trestle gully, plant a row of
// bents — cap beam under the deck, four posts down to the gully floor, and
// waler braces tying tall bents together. One merged mesh per gully.
// Bridges, built automatically. ANYWHERE a track ends up well above the ground —
// a declared trestle gully, a causeway over water, or one line crossing over
// another — it gets deck girders and timber bents, so no track ever floats.
// Bents never stand on a lower track: the bridge simply spans it.
export function buildTrestles(scene) {
  const TIMBER = 0x6b4f2e;
  const CAP = 0x55401f;
  const placed = new Map();           // 6 m cells → deck points already built (route tables share rails)
  const cellKey = (x, z) => Math.round(x / 6) * 100003 + Math.round(z / 6);
  const taken = (x, y, z) => {
    const cx = Math.round(x / 6), cz = Math.round(z / 6);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const arr = placed.get((cx + i) * 100003 + (cz + j));
      if (!arr) continue;
      for (let k = 0; k < arr.length; k += 3) {
        if (Math.abs(arr[k + 1] - y) < 2 && (arr[k] - x) ** 2 + (arr[k + 2] - z) ** 2 < 12.5) return true;
      }
    }
    return false;
  };
  let parts = [];
  const flush = () => { if (parts.length) { scene.add(staticMesh(parts)); parts = []; } };
  for (const table of carvingTracks()) {
    if (table.__yardFlat || table.__road) continue;
    let sinceBent = 99;
    for (let s = 0; s < table.L - 1; s += 4.5) {
      table.posAt(s, _pos);
      sinceBent += 4.5;
      const capY = _pos.y - 0.62;
      if (capY - heightAt(_pos.x, _pos.z) < 2.0) continue; // on the ground or a low embankment
      const px = _pos.x, pz = _pos.z;
      if (taken(px, _pos.y, pz)) continue;
      const k = cellKey(px, pz);
      let arr = placed.get(k);
      if (!arr) placed.set(k, arr = []);
      arr.push(px, _pos.y, pz);
      table.tanAt(s, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      const il = 1 / Math.hypot(_tan.x, _tan.z);
      const lxn = _tan.z * il, lzn = -_tan.x * il; // lateral across the track
      // deck: two girders under the rails, a walkway plank and guard timbers
      for (const off of [-0.75, 0.75]) {
        parts.push({ geo: new THREE.BoxGeometry(0.34, 0.62, 4.75), color: CAP, x: px + lxn * off, y: capY + 0.02, z: pz + lzn * off, ry: yaw });
      }
      for (const off of [-1.75, 1.75]) {
        parts.push({ geo: new THREE.BoxGeometry(0.2, 0.2, 4.75), color: TIMBER, x: px + lxn * off, y: capY + 0.42, z: pz + lzn * off, ry: yaw });
      }
      if (sinceBent < 8.5) continue;
      sinceBent = 0;
      // a bent: cap beam + four posts down to the ground (never onto a lower track)
      let posts = 0, lowest = capY;
      const bent = [];
      for (const off of [-2.7, -0.95, 0.95, 2.7]) {
        const wx = px + lxn * off, wz = pz + lzn * off;
        if (lowerTrackAt(wx, wz, capY - 2.5)) continue;
        const gp = heightAt(wx, wz) - 0.4;
        const hh = Math.max(1.0, capY - gp);
        lowest = Math.min(lowest, gp);
        bent.push({ geo: new THREE.BoxGeometry(0.42, hh, 0.42), color: TIMBER, x: wx, y: gp + hh / 2, z: wz, ry: yaw });
        posts++;
      }
      if (posts < 4) continue;                 // over another track: span it, no pier here
      parts.push({ geo: new THREE.BoxGeometry(7.2, 0.5, 0.55), color: CAP, x: px, y: capY - 0.5, z: pz, ry: yaw });
      for (const b of bent) parts.push(b);
      // waler braces every ~3.2m of height on the tall ones
      for (let wy = capY - 3.4; wy > lowest + 1.2; wy -= 3.2) {
        parts.push({ geo: new THREE.BoxGeometry(6.6, 0.3, 0.34), color: CAP, x: px, y: wy, z: pz, ry: yaw });
      }
    }
    if (parts.length > 3000) flush();
  }
  flush();
}


// ---- the works at a tunnel mouth -------------------------------------------------------------------
// The land is a 9 m grid of flat triangles, so where it climbs from the cutting up over the tunnel it would lie across
// the rails in front of the portal. Here: a hole in the drawn ground over the way in, walls of cut stone up each side
// of the cutting to meet the hillside, and a head wall over the portal carried up to the ground above it.
//   table, s: the portal; out: +1 if the open air is toward larger s, -1 if toward smaller; hw: half the opening;
//   crown: height of the top of the opening over the rails. Adds boxes to parts.
const MOUTH_LEN = 13;
function mouthWorks(table, s, out, hw, crown, parts) {
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  table.posAt(s, P); table.tanAt(s, T);
  const il = 1 / (Math.hypot(T.x, T.z) || 1), tx = T.x * il, tz = T.z * il, lx = tz, lz = -tx, rail = P.y, yaw = Math.atan2(tx, tz);
  const STONE = 0x857c70, CAP = 0x9a9082;
  let top = rail + crown + 1;
  // the cutting walls, in 2 m pieces outward from the portal, each as high as the ground behind it
  for (let k = 0; k < MOUTH_LEN; k += 2) {
    const sk = s + out * (k + 1);
    table.posAt(sk, P); table.tanAt(sk, T);
    const jl = 1 / (Math.hypot(T.x, T.z) || 1), ax = T.z * jl, az = -T.x * jl, y0 = P.y;
    for (const sd of [-1, 1]) {
      let g = y0 + 0.6;
      for (const o of [hw + 0.6, hw + 2.2, hw + 4.2]) g = Math.max(g, meshHeightAt(P.x + ax * sd * o, P.z + az * sd * o) + 0.35);
      g = Math.min(g, y0 + crown + 14);
      if (g < y0 + 0.9) continue;
      const h = g - (y0 - 0.9);
      parts.push({ geo: new THREE.BoxGeometry(1.0, h, 2.08), color: k % 4 ? STONE : 0x7b7266, x: P.x + ax * sd * (hw + 0.5), y: y0 - 0.9 + h / 2, z: P.z + az * sd * (hw + 0.5), ry: Math.atan2(T.x, T.z) });
      parts.push({ geo: new THREE.BoxGeometry(1.3, 0.3, 2.1), color: CAP, x: P.x + ax * sd * (hw + 0.5), y: g + 0.15, z: P.z + az * sd * (hw + 0.5), ry: Math.atan2(T.x, T.z) });
      if (k === 0) top = Math.max(top, g);
    }
  }
  // the head wall over the portal, up to the ground above it
  table.posAt(s, P);
  let g = rail + crown + 1;
  for (let o = -hw - 4; o <= hw + 4; o += 2) g = Math.max(g, meshHeightAt(P.x + lx * o, P.z + lz * o) + 0.6, meshHeightAt(P.x + lx * o + tx * out * 2, P.z + lz * o + tz * out * 2) + 0.6);
  g = Math.min(g, rail + crown + 16);
  top = Math.max(top, g);
  const hb = g - (rail + crown - 0.2);
  parts.push({ geo: new THREE.BoxGeometry(hw * 2 + 9, hb, 1.6), color: STONE, x: P.x + tx * out * 0.6, y: rail + crown - 0.2 + hb / 2, z: P.z + tz * out * 0.6, ry: yaw });
  parts.push({ geo: new THREE.BoxGeometry(hw * 2 + 10, 0.45, 2.0), color: CAP, x: P.x + tx * out * 0.6, y: g + 0.2, z: P.z + tz * out * 0.6, ry: yaw });
  // the ground is not drawn over the way in
  const sm = s + out * (MOUTH_LEN / 2 - 0.3);
  table.posAt(sm, P);
  addTerrainHole(P.x, (rail - 0.45 + top + 0.5) / 2, P.z, yaw, hw - 0.05, (top + 0.5 - (rail - 0.45)) / 2, MOUTH_LEN / 2 + 0.6);
}

// mountain tunnels: a dark tube with stone portals where a track bores through.
// Terrain roofs over the rails (world.js); this builds the visible shell and
// registers walk-through interior zones so the player can hike the bore.
export function buildTunnels(scene, tables) {
  const STONE = 0x6e655a;
  for (const t of TUNNELS) {
    // find the table that actually runs through this bore
    const mx = (t.x1 + t.x2) / 2, mz = (t.z1 + t.z2) / 2;
    let table = null, sMid = 0;
    for (const tb of tables) {
      const n = tb.nearest(mx, mz, 48);
      if (n && n.d < 24) { table = tb; sMid = tb.closestS(mx, mz); break; }
    }
    if (!table) continue;
    const halfLen = Math.hypot(t.x2 - t.x1, t.z2 - t.z1) / 2;
    const wide = !!t.wide;
    const side = wide ? 8.6 : 4.2;
    addTunnelWalk(table, sMid - halfLen, sMid + halfLen, wide ? 7.2 : 3.4);
    const span = wide ? 19 : 9.6;
    const parts = [];
    const roofParts = [];   // ceilings: hidden by the tunnel cutaway so you can see in from above
    let lastInterior = -1e9;
    // walls start a little inside the mouth so you can see down the bore
    const deadFar = t.mouth === 'start';
    const farStop = deadFar ? halfLen - 2 : halfLen - TUNNEL_INSET - 3;
    for (let ds = -halfLen + TUNNEL_INSET + 3; ds <= farStop; ds += 6) {
      const s = sMid + ds;
      table.posAt(s, _pos);
      table.tanAt(s, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      const il = 1 / (Math.hypot(_tan.x, _tan.z) || 1);
      const lxn = _tan.z * il, lzn = -_tan.x * il;
      for (const off of [-side, side]) {
        parts.push({
          geo: new THREE.BoxGeometry(1.1, 7.2, 6.4), color: 0x5a534a,
          x: _pos.x + lxn * off, y: _pos.y + 3.0, z: _pos.z + lzn * off, ry: yaw,
        });
      }
      roofParts.push({ geo: new THREE.BoxGeometry(span, 0.7, 6.4), color: 0x6a6258, x: _pos.x, y: _pos.y + 6.7, z: _pos.z, ry: yaw });
      if (Math.round(ds / 6) % 2 === 0) {
        parts.push({
          geo: new THREE.BoxGeometry(0.7, 0.45, 0.35), color: 0xfff1b0,
          x: _pos.x + lxn * (side - 1.1), y: _pos.y + 3.2, z: _pos.z + lzn * (side - 1.1), ry: yaw,
        });
      }
      if (ds - lastInterior >= 28) {
        addInterior(_pos.x, _pos.z, yaw, wide ? 7.2 : 4.0, 16, _pos.y - 0.55, _pos.y + 6.4);
        lastInterior = ds;
      }
    }
    // the portals: a stone frame round the opening, then the cutting walls, head wall and hole (mouthWorks)
    const portalEnds = deadFar ? [-halfLen + TUNNEL_INSET] : [-halfLen + TUNNEL_INSET, halfLen - TUNNEL_INSET];
    for (const ds of portalEnds) {
      const s = sMid + ds, out = ds < 0 ? -1 : 1;
      table.posAt(s, _pos);
      table.tanAt(s, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      const il = 1 / (Math.hypot(_tan.x, _tan.z) || 1);
      const lxn = _tan.z * il, lzn = -_tan.x * il;
      for (const off of [-(side + 0.4), side + 0.4]) parts.push({ geo: new THREE.BoxGeometry(1.6, 7.0, 1.8), color: 0x9a9082, x: _pos.x + lxn * off, y: _pos.y + 3.2, z: _pos.z + lzn * off, ry: yaw });
      parts.push({ geo: new THREE.BoxGeometry(span + 2.4, 1.2, 1.8), color: 0x9a9082, x: _pos.x, y: _pos.y + 7.3, z: _pos.z, ry: yaw });
      mouthWorks(table, s, out, side + 0.9, 7.6, parts);
    }
    if (deadFar) {
      table.posAt(sMid + halfLen - 1, _pos);
      table.tanAt(sMid + halfLen - 1, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      parts.push({
        geo: new THREE.BoxGeometry(span, 7.2, 1.2), color: STONE,
        x: _pos.x, y: _pos.y + 3.2, z: _pos.z, ry: yaw,
      });
    }
    scene.add(staticMesh(parts));
    if (roofParts.length) { const roof = staticMesh(roofParts); scene.add(roof); CUT_HIDE.push(roof); }
  }
}


// ---- bores: lined, lit, walk-in tunnels that follow their track ------------------------------
// One per entry in world.js BORES (made by addBore / autoBores). The lining is a
// horseshoe arch swept along the rails, so it bends with the line; each end gets
// a cut-stone portal. Inside it is lit by its own lamps, not by the sun.
let _boreMats = null;
function boreMaterials() {
  if (_boreMats) return _boreMats;
  // stone-block lining: v runs up the wall and over the arch, u along the tunnel.
  // One tile = one 24 m lamp bay: brightest beside the lamp, dim between lamps.
  const W = 512, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rng = mulberry32(0xb0e5);
  const rows = 14, cols = 24;
  for (let r = 0; r < rows; r++) {
    for (let q = -1; q < cols; q++) {
      const x = (q + (r % 2 ? 0.5 : 0)) * (W / cols), y = r * (H / rows);
      const u = ((x + W / cols / 2) / W + 1) % 1;
      const lamp = 0.5 + 0.5 * Math.cos((u - 0.5) * Math.PI * 2);          // 1 at the lamp (middle of the bay)
      const up = r / (rows - 1);                                           // 0 floor … 1 other side
      const side = Math.min(up, 1 - up) * 2;                               // 0 at the walls' feet, 1 at the crown
      const k = (0.30 + 0.62 * lamp * (1 - 0.45 * side)) * (0.86 + 0.28 * rng());
      const tint = rng();
      g.fillStyle = `rgb(${Math.round(128 * k + tint * 8)},${Math.round(117 * k + tint * 5)},${Math.round(102 * k)})`;
      g.fillRect(x + 1, y + 1, W / cols - 2, H / rows - 2);
    }
  }
  g.globalAlpha = 0.5; g.fillStyle = '#1b1814';
  for (let r = 0; r <= rows; r++) g.fillRect(0, r * (H / rows) - 1, W, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  _boreMats = {
    shell: new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
    floor: new THREE.MeshBasicMaterial({ color: 0x3b3833, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
  };
  return _boreMats;
}

// inner outline of the bore, from the left foot up over the arch to the right foot: [across, up]
function boreOutline(wide) {
  const hw = wide ? 8.4 : 3.75, spring = wide ? 2.4 : 2.9, rise = wide ? 4.3 : 3.75;
  const pts = [[-hw, -0.62], [-hw, spring]];
  const seg = wide ? 14 : 10;
  for (let i = 1; i < seg; i++) { const a = Math.PI * (i / seg); pts.push([-hw * Math.cos(a), spring + rise * Math.sin(a)]); }
  pts.push([hw, spring], [hw, -0.62]);
  return { pts, hw, crown: spring + rise };
}

export function buildBores(scene) {
  if (!BORES.length) return;
  const mats = boreMaterials();
  const pos = new THREE.Vector3(), tan = new THREE.Vector3();
  const STONE = 0x8a8072, STONE2 = 0x766d61, CAP = 0x9a9082;
  for (const b of BORES) {
    const tb = b.table;
    const { pts, hw, crown } = boreOutline(b.wide);
    const K = pts.length;
    const len = b.s1 - b.s0;
    const n = Math.max(2, Math.round(len / 4) + 1);
    const P = new Float32Array(n * K * 3), UV = new Float32Array(n * K * 2);
    const F = new Float32Array(n * 2 * 3);
    const lamps = [];
    let lastInterior = -1e9;
    for (let i = 0; i < n; i++) {
      const s = b.s0 + (len * i) / (n - 1);
      tb.posAt(s, pos); tb.tanAt(s, tan);
      const il = 1 / (Math.hypot(tan.x, tan.z) || 1);
      const lx = tan.z * il, lz = -tan.x * il;       // across the track
      for (let k = 0; k < K; k++) {
        const o = (i * K + k) * 3;
        P[o] = pos.x + lx * pts[k][0]; P[o + 1] = pos.y + pts[k][1]; P[o + 2] = pos.z + lz * pts[k][0];
        UV[(i * K + k) * 2] = (s - b.s0) / 24; UV[(i * K + k) * 2 + 1] = k / (K - 1);
      }
      F[i * 6] = pos.x - lx * hw; F[i * 6 + 1] = pos.y - 0.6; F[i * 6 + 2] = pos.z - lz * hw;
      F[i * 6 + 3] = pos.x + lx * hw; F[i * 6 + 4] = pos.y - 0.6; F[i * 6 + 5] = pos.z + lz * hw;
      // a lamp in the middle of each 24 m bay, on alternate walls
      const bay = Math.floor((s - b.s0) / 24), mid = b.s0 + bay * 24 + 12;
      if (mid < b.s1 - 6 && Math.abs(s - mid) <= len / (n - 1) / 2 + 1e-6) {
        const sd = bay % 2 ? 1 : -1;
        lamps.push({ geo: new THREE.BoxGeometry(0.34, 0.26, 0.7), color: 0xffe9a8, x: pos.x + lx * sd * (hw - 0.25), y: pos.y + 3.5, z: pos.z + lz * sd * (hw - 0.25), ry: Math.atan2(tan.x, tan.z) });
      }
      if (s - lastInterior >= 28) {
        addInterior(pos.x, pos.z, Math.atan2(tan.x, tan.z), b.wide ? 7.2 : 4.0, 16, pos.y - 0.55, pos.y + 6.4);
        lastInterior = s;
      }
    }
    const idx = [], fidx = [];
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < K - 1; k++) {
        const a = i * K + k, c2 = a + K;
        idx.push(a, c2, a + 1, a + 1, c2, c2 + 1);
      }
      const a = i * 2;
      fidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    shellGeo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    shellGeo.setIndex(idx);
    shellGeo.computeBoundingSphere();
    const shell = new THREE.Mesh(shellGeo, mats.shell);
    shell.matrixAutoUpdate = false;
    scene.add(shell);
    CUT_HIDE.push(shell);                              // the see-in cutaway lifts the lining off
    const floorGeo = new THREE.BufferGeometry();
    floorGeo.setAttribute('position', new THREE.BufferAttribute(F, 3));
    floorGeo.setIndex(fidx);
    floorGeo.computeBoundingSphere();
    const floor = new THREE.Mesh(floorGeo, mats.floor);
    floor.matrixAutoUpdate = false;
    scene.add(floor);
    if (lamps.length) scene.add(new THREE.Mesh(mergeParts(lamps), mats.lamp));

    // cut-stone portals
    const parts = [];
    for (const [s, dir] of [[b.s0, -1], [b.s1, 1]]) {
      tb.posAt(s, pos); tb.tanAt(s, tan);
      const yaw = Math.atan2(tan.x, tan.z);
      const il = 1 / (Math.hypot(tan.x, tan.z) || 1);
      const fx = tan.x * il * dir, fz = tan.z * il * dir;    // pointing out of the mountain
      const lx = tan.z * il, lz = -tan.x * il;
      const at = (across, up, out) => ({ x: pos.x + lx * across + fx * out, y: pos.y + up, z: pos.z + lz * across + fz * out });
      // ring of arch stones following the outline
      for (let k = 0; k < K - 1; k++) {
        const a = pts[k], c2 = pts[k + 1];
        const mx = (a[0] + c2[0]) / 2, my = (a[1] + c2[1]) / 2;
        const segLen = Math.hypot(c2[0] - a[0], c2[1] - a[1]);
        const ang = Math.atan2(c2[1] - a[1], c2[0] - a[0]);
        const nl = Math.hypot(mx, my - 1.2) || 1;
        const ox = (mx / nl) * 0.45, oy = ((my - 1.2) / nl) * 0.45;       // set the ring outside the opening
        const p3 = at(mx + ox, my + oy, 0.4);
        parts.push({ geo: new THREE.BoxGeometry(segLen + 0.12, 0.95, 1.9), color: k % 2 ? STONE : CAP, ...p3, ry: yaw, rz: ang * (dir > 0 ? 1 : 1) });
      }
      // head wall above the arch, a coping course, and wing walls stepping down each side
      const span = hw * 2 + 3.4;
      parts.push({ geo: new THREE.BoxGeometry(span + 7, 3.2, 1.5), color: STONE2, ...at(0, crown + 2.2, 0.1), ry: yaw });
      parts.push({ geo: new THREE.BoxGeometry(span + 8, 0.5, 1.9), color: CAP, ...at(0, crown + 4.05, 0.1), ry: yaw });
      for (const sd of [-1, 1]) {
        parts.push({ geo: new THREE.BoxGeometry(3.6, crown + 1.4, 1.5), color: STONE2, ...at(sd * (hw + 2.6), (crown + 1.4) / 2 - 0.7, 0.1), ry: yaw });
        parts.push({ geo: new THREE.BoxGeometry(5.5, crown - 1.2, 1.3), color: STONE, ...at(sd * (hw + 6.6), (crown - 1.2) / 2 - 0.7, 1.4), ry: yaw + sd * dir * 0.5 });
        parts.push({ geo: new THREE.BoxGeometry(5.9, 0.4, 1.6), color: CAP, ...at(sd * (hw + 6.6), crown - 1.7, 1.4), ry: yaw + sd * dir * 0.5 });
      }
      parts.push({ geo: new THREE.BoxGeometry(1.0, 1.5, 2.1), color: CAP, ...at(0, crown + 0.55, 0.45), ry: yaw });   // keystone
      mouthWorks(tb, s + dir * 1.2, dir, hw + 1.2, crown + 4.3, parts);
    }
    scene.add(staticMesh(parts));
  }
}
