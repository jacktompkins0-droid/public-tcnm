// signals.js — working block signals + speed limit boards on the double-track main.
// Each main track is divided into ~400m blocks. A mast stands at every block
// boundary, 5.5m to the right of travel, and shows RED when the block it guards
// is occupied, YELLOW when the next block beyond is occupied, else GREEN.
// Exactly 3 shared lamp materials exist; aspects swap material references only.
import * as THREE from 'three';
import { mergeParts, PART_MAT, wrap } from './util.js';
import { heightAt } from './world.js';

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();

// aspect codes (mast.aspect): 0 = green / clear, 1 = yellow / approach, 2 = red / stop
const GREEN = 0, YELLOW = 1, RED = 2;
// once a signal drops to a non-green aspect it HOLDS non-green for this long before it
// is allowed to clear back to green — gives a yielding train time to wait it out.
const HOLD_SECONDS = 45;

// the ONLY 3 lamp materials, pre-created and shared by every signal in the game
const MAT_GREEN = new THREE.MeshLambertMaterial({ color: 0x1d7a36, emissive: 0x2fe060, emissiveIntensity: 0.95 });
const MAT_AMBER = new THREE.MeshLambertMaterial({ color: 0x8a5d10, emissive: 0xf0a91e, emissiveIntensity: 0.95 });
const MAT_RED = new THREE.MeshLambertMaterial({ color: 0x7a1410, emissive: 0xe83024, emissiveIntensity: 0.95 });

// lamp disc slots on the target plate (mast-local Y): red lens over green lens
const RED_Y = 3.82, GREEN_Y = 3.18;

// one lit lamp disc per mast — it swaps material AND slot (top for red/amber,
// bottom for green); the dark unlit lenses are baked into the static geometry
const lampGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.07, 12);
lampGeo.rotateX(Math.PI / 2); // disc faces +Z (toward approaching trains)

// every mast shares ONE merged static geometry: post, target plate, two dark
// lenses, base, and a little ladder hint up the right side
function buildMastGeo() {
  const lens = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10);
  const rail = new THREE.BoxGeometry(0.05, 3.3, 0.05);
  const rung = new THREE.BoxGeometry(0.29, 0.045, 0.05);
  const parts = [
    { geo: new THREE.BoxGeometry(0.55, 0.24, 0.55), color: 0x4f4f56, y: 0.12 },          // base plinth
    { geo: new THREE.BoxGeometry(0.17, 4.2, 0.17), color: 0x4a4a52, y: 2.1 },            // 4.2m dark-gray post
    { geo: new THREE.BoxGeometry(0.24, 0.07, 0.24), color: 0x3a3a40, y: 4.23 },          // cap
    { geo: new THREE.BoxGeometry(0.62, 1.25, 0.07), color: 0x101014, y: 3.5, z: 0.1 },   // black target plate
    { geo: lens, color: 0x26262c, y: RED_Y, z: 0.16, rx: Math.PI / 2 },                  // dark red lens
    { geo: lens, color: 0x26262c, y: GREEN_Y, z: 0.16, rx: Math.PI / 2 },                // dark green lens
    { geo: rail, color: 0x6a6a72, x: 0.27, y: 1.95 },                                    // ladder rails
    { geo: rail, color: 0x6a6a72, x: 0.5, y: 1.95 },
    { geo: rung, color: 0x6a6a72, x: 0.385, y: 0.9 },                                    // ladder rungs
    { geo: rung, color: 0x6a6a72, x: 0.385, y: 1.6 },
    { geo: rung, color: 0x6a6a72, x: 0.385, y: 2.3 },
    { geo: rung, color: 0x6a6a72, x: 0.385, y: 3.0 },
  ];
  return mergeParts(parts);
}

// speed board: white square sign on a slim post, black number like a US limit board
function buildBoardGeo() {
  return mergeParts([
    { geo: new THREE.BoxGeometry(0.12, 3.0, 0.12), color: 0x5c5c62, y: 1.5 },
    { geo: new THREE.BoxGeometry(1.16, 1.16, 0.07), color: 0xf4f4ee, y: 2.35 },
  ]);
}

const numberMats = new Map(); // one CanvasTexture material per distinct number
function numberMat(text) {
  let mat = numberMats.get(text);
  if (mat) return mat;
  const canvas = document.createElement('canvas');
  canvas.width = 160; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f8f2';
  ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 10;
  ctx.strokeRect(9, 9, 142, 142);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 86px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 80, 86);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  mat = new THREE.MeshLambertMaterial({ map: tex });
  numberMats.set(text, mat);
  return mat;
}

// find a spot `lateral` m to the RIGHT of travel (project convention: (tan.z, -tan.x),
// same as trackSide/OffsetTrack). Nudges along s to dodge trestle gullies where the
// ground drops away beneath the rails.
const NUDGES = [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60];
function sideSpot(table, s0, lateral, maxNudge = 60) {
  let fallback = null;
  for (const ds of NUDGES) {
    if (Math.abs(ds) > maxNudge) continue;
    const s = wrap(s0 + ds, table.L);
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    const rx = _tan.z, rz = -_tan.x;
    const rl = Math.hypot(rx, rz) || 1;
    const x = _pos.x + (rx / rl) * lateral;
    const z = _pos.z + (rz / rl) * lateral;
    const yaw = Math.atan2(-_tan.x, -_tan.z); // face oncoming traffic (-s direction)
    const g = heightAt(x, z);
    if (!fallback) fallback = { s, x, z, yaw, y: Math.max(g, _pos.y - 1.4) };
    if (_pos.y - g < 2.4 && g < _pos.y + 0.5) return { s, x, z, yaw, y: g };
  }
  return fallback;
}

function setAspect(m, a) {
  m.aspect = a;
  if (a === RED) { m.lamp.material = MAT_RED; m.lamp.position.y = RED_Y; }
  else if (a === YELLOW) { m.lamp.material = MAT_AMBER; m.lamp.position.y = RED_Y; }
  else { m.lamp.material = MAT_GREEN; m.lamp.position.y = GREEN_Y; }
}

// speed restriction zones, as world anchors on the WB line. `a` is the WB-direction
// entry, `b` the WB-direction exit; EB trains meet them in the opposite order.
const ZONE_ANCHORS = [
  { a: [-1140, -330], b: [-1790, -555], limit: 15 }, // the River Canyon run
  { a: [-1960, -500], b: [-1930, 0], limit: 15 },    // Great Horseshoe + summit hairpin
  { a: [1650, -150], b: [1400, -185], limit: 10 },   // Bandera yard
];
const RESUME = '25';

export function buildSignals(scene, tableWB, tableEB) {
  const root = new THREE.Group();
  const mastGeo = buildMastGeo();
  const boardGeo = buildBoardGeo();
  const faceGeo = new THREE.PlaneGeometry(1.06, 1.06);
  const masts = [];

  // --- block signal masts ----------------------------------------------------
  function buildTableSignals(table) {
    const n = Math.max(2, Math.round(table.L / 400));
    const info = { table, n, blockLen: table.L / n, occ: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const spot = sideSpot(table, i * info.blockLen, 5.5);
      const grp = new THREE.Group();
      grp.position.set(spot.x, spot.y, spot.z);
      grp.rotation.y = spot.yaw;
      const body = new THREE.Mesh(mastGeo, PART_MAT);
      body.castShadow = true;
      body.receiveShadow = true;
      const lamp = new THREE.Mesh(lampGeo, MAT_GREEN);
      lamp.position.set(0, GREEN_Y, 0.21);
      grp.add(body, lamp);
      root.add(grp);
      // the mast at boundary i guards block i (s in [i, i+1)*blockLen ahead of it)
      masts.push({
        tbl: info, table, s: spot.s, x: spot.x, z: spot.z,
        block: i, nextBlock: (i + 1) % n, lamp, group: grp, aspect: GREEN, holdUntil: 0,
      });
    }
    return info;
  }
  const infoWB = buildTableSignals(tableWB);
  const infoEB = buildTableSignals(tableEB);

  // --- speed limit boards on both tracks --------------------------------------
  function placeBoard(table, anchor, text) {
    // boards must stay within ~20m of their spec anchor — cap the gully nudge
    const spot = sideSpot(table, table.closestS(anchor[0], anchor[1]), 5.5, 12);
    const grp = new THREE.Group();
    grp.position.set(spot.x, spot.y, spot.z);
    grp.rotation.y = spot.yaw;
    const body = new THREE.Mesh(boardGeo, PART_MAT);
    body.castShadow = true;
    body.receiveShadow = true;
    const face = new THREE.Mesh(faceGeo, numberMat(text));
    face.position.set(0, 2.35, 0.045);
    grp.add(body, face);
    root.add(grp);
  }
  for (const zn of ZONE_ANCHORS) {
    const lim = String(zn.limit);
    placeBoard(tableWB, zn.a, lim);     // WB enters the zone at a...
    placeBoard(tableWB, zn.b, RESUME);  // ...and resumes track speed at b
    placeBoard(tableEB, zn.b, lim);     // EB runs the other way: enters at b
    placeBoard(tableEB, zn.a, RESUME);
  }

  // zone extents in tableWB s-coordinates (rest of the line is 25 implied)
  const speedZones = ZONE_ANCHORS.map((zn) => ({
    s0: tableWB.closestS(zn.a[0], zn.a[1]),
    s1: tableWB.closestS(zn.b[0], zn.b[1]),
    limit: zn.limit,
  }));

  scene.add(root);

  // --- per-frame update: occupancy then aspects. No allocations. --------------
  let clockT = 0; // seconds since the signals came alive (drives the 45s hold)
  function update(dt, trainEntries) {
    clockT += dt;
    infoWB.occ.fill(0);
    infoEB.occ.fill(0);
    if (trainEntries) {
      for (let i = 0; i < trainEntries.length; i++) {
        const train = trainEntries[i] && trainEntries[i].train;
        if (!train) continue;
        const info = train.track === tableWB ? infoWB : (train.track === tableEB ? infoEB : null);
        if (!info) continue;
        let len = 0;
        const cars = train.cars;
        for (let c = 0; c < cars.length; c++) len += cars[c].length;
        const head = wrap(train.sFront, info.table.L);
        const rear = wrap(head - len, info.table.L);
        let bHead = Math.floor(head / info.blockLen); if (bHead >= info.n) bHead = info.n - 1;
        let bRear = Math.floor(rear / info.blockLen); if (bRear >= info.n) bRear = info.n - 1;
        info.occ[bHead] = 1;
        info.occ[bRear] = 1;
        // long trains: walk rear -> head so the blocks between are held too
        let b = bRear, guard = 0;
        while (b !== bHead && guard++ < info.n) {
          b = (b + 1 === info.n) ? 0 : b + 1;
          info.occ[b] = 1;
        }
      }
    }
    for (let i = 0; i < masts.length; i++) {
      const m = masts[i];
      const occ = m.tbl.occ;
      let a = occ[m.block] ? RED : (occ[m.nextBlock] ? YELLOW : GREEN);
      // 45s hold: when a signal first drops to red/yellow, latch a deadline; while the
      // block is clear again but the deadline hasn't passed, keep it RED (not green yet).
      if (a !== GREEN) { if (m.aspect === GREEN) m.holdUntil = clockT + HOLD_SECONDS; }
      else if (clockT < m.holdUntil) a = RED;
      if (a !== m.aspect) setAspect(m, a);
    }
  }

  return { update, masts, speedZones };
}
