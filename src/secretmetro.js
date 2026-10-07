// secretmetro.js — ULTRA TOP SECRET Shadow Metro.
// Badge-locked door on the Austin Capitol subway platform leads to a deep
// classified station. An automatic black spy train runs the secret loop.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior, addBlocker } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const RAIL_Y = -22.5;           // deeper than public subway (-10.5)
const PLAT_TOP = -21.7;
const ROOM_FLOOR = -22.2;
const ROOM_CEIL = -17.6;

const INK = 0x0a0c12;
const CONC = 0x3a4048;
const WALL = 0x1a2030;
const CYAN = 0x3de0ff;
const GOLD = 0xf2c12e;
const STEEL = 0x5a6068;
const RED = 0xc0392b;

// Capitol public subway platform — BACK WALL (west of tracks), south end of room.
// Platform center ≈ (2055.5, 583); back wall ≈ x 2052.5; room z ≈ 565..601.
// Stair doorway is mid-platform (z≈583); secret door sits clear of it on the wall.
// (Older coords put the door outside the room / unwalkable — unreachable.)
const PUBLIC_DOOR = { x: 2052.6, z: 596, y: -9.7 };

// Secret stations MUST sit on the loop rails (axis-aligned rooms assume
// track runs roughly N–S so the platform can sit at +x). Old coords put
// Shadow Vault at the loop CENTER (2180,620) — 60 m off the track — so the
// auto-train never arrived at the platform. East / west apexes are on-rail.
const VAULT = { x: 2280, z: 620 };     // east apex of the secret loop
const PHANTOM = { x: 2080, z: 620 };   // west apex

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signMat(lines, { bg = '#0a1020', fg = '#cfe3ff', accent = '#3de0ff', size = 34 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i++) {
    g.font = `bold ${i === 0 ? size : Math.round(size * 0.58)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = i === 0 ? accent : fg;
    g.fillText(lines[i], 256, 128 + (i - (lines.length - 1) / 2) * (size * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

// small closed loop under SE Austin — two stations, auto-train forever
const SECRET_POINTS = [
  [2140, RAIL_Y, 560],
  [2180, RAIL_Y, 560],
  [2220, RAIL_Y, 560],
  [2260, RAIL_Y, 575],
  [2280, RAIL_Y, 620],
  [2260, RAIL_Y, 665],
  [2220, RAIL_Y, 680],
  [2180, RAIL_Y, 680],
  [2140, RAIL_Y, 680],
  [2100, RAIL_Y, 665],
  [2080, RAIL_Y, 620],
  [2100, RAIL_Y, 575],
];

function buildStationRoom(scene, cx, cz, name, accent = CYAN) {
  const parts = [
    { geo: B(14, 0.5, 40), color: 0x2a3038, x: cx + 4, y: PLAT_TOP - 0.25, z: cz },
    { geo: B(0.5, 0.1, 40), color: GOLD, x: cx + 1.2, y: PLAT_TOP + 0.02, z: cz },
    { geo: B(0.4, 5.2, 42), color: WALL, x: cx + 10.5, y: ROOM_FLOOR + 2.6, z: cz },
    { geo: B(0.4, 5.2, 42), color: WALL, x: cx - 2.5, y: ROOM_FLOOR + 2.6, z: cz },
    { geo: B(14, 0.35, 42), color: CONC, x: cx + 4, y: ROOM_CEIL, z: cz },
    { geo: B(13.5, 0.12, 0.8), color: accent, x: cx + 4, y: ROOM_CEIL - 0.3, z: cz - 12 },
    { geo: B(13.5, 0.12, 0.8), color: accent, x: cx + 4, y: ROOM_CEIL - 0.3, z: cz + 12 },
    // end walls
    { geo: B(14, 5.2, 0.4), color: WALL, x: cx + 4, y: ROOM_FLOOR + 2.6, z: cz - 20.5 },
    { geo: B(14, 5.2, 0.4), color: WALL, x: cx + 4, y: ROOM_FLOOR + 2.6, z: cz + 20.5 },
    // benches
    { geo: B(1.0, 0.22, 5), color: accent, x: cx + 8.5, y: PLAT_TOP + 0.45, z: cz - 8 },
    { geo: B(1.0, 0.22, 5), color: accent, x: cx + 8.5, y: PLAT_TOP + 0.45, z: cz + 8 },
    // columns
    { geo: B(0.6, 4.4, 0.6), color: accent, x: cx + 6, y: ROOM_FLOOR + 2.2, z: cz - 10 },
    { geo: B(0.6, 4.4, 0.6), color: accent, x: cx + 6, y: ROOM_FLOOR + 2.2, z: cz + 10 },
  ];
  scene.add(staticMesh(parts));
  addWalkable(cx + 4, cz, 0, 6, 18, PLAT_TOP);
  addInterior(cx + 4, cz, 0, 8, 21, ROOM_FLOOR, ROOM_CEIL);

  const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), signMat([name, 'ULTRA CLASSIFIED'], { size: 40 }));
  board.position.set(cx + 10.2, PLAT_TOP + 3.2, cz);
  board.rotation.y = -Math.PI / 2;
  scene.add(board);

  return { x: cx + 4, z: cz, y: PLAT_TOP };
}

/**
 * @returns secret metro API for main.js
 */
export function buildSecretMetro(scene) {
  const root = new THREE.Group();
  root.name = 'secretmetro';
  scene.add(root);

  const table = new TrackTable(SECRET_POINTS);
  root.add(buildTrackMeshes(table, { closed: true }));

  // dim tunnel shell along the secret loop (hollow: side walls + roof only)
  const tunnelParts = [];
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  for (let s = 0; s < table.L; s += 7) {
    table.posAt(s, _p);
    table.tanAt(s, _t);
    const yaw = Math.atan2(_t.x, _t.z);
    const rx = _t.z, rz = -_t.x;
    const rl = Math.hypot(rx, rz) || 1;
    const ux = rx / rl, uz = rz / rl;
    // skip station mouths so platforms stay open
    let nearStop = false;
    for (const st of [VAULT, PHANTOM]) {
      if (Math.hypot(_p.x - st.x, _p.z - st.z) < 28) { nearStop = true; break; }
    }
    if (nearStop) continue;
    tunnelParts.push({ geo: B(0.55, 4.6, 7.2), color: 0x12151c, x: _p.x + ux * 3.2, y: _p.y + 2.2, z: _p.z + uz * 3.2, ry: yaw });
    tunnelParts.push({ geo: B(0.55, 4.6, 7.2), color: 0x12151c, x: _p.x - ux * 3.2, y: _p.y + 2.2, z: _p.z - uz * 3.2, ry: yaw });
    tunnelParts.push({ geo: B(7.0, 0.4, 7.2), color: 0x1a1e28, x: _p.x, y: _p.y + 4.4, z: _p.z, ry: yaw });
  }
  if (tunnelParts.length) {
    const tunnel = staticMesh(tunnelParts);
    tunnel.castShadow = false;
    root.add(tunnel);
  }

  // two secret stations on the loop (on-rail — see VAULT / PHANTOM)
  const vaultPlat = buildStationRoom(scene, VAULT.x, VAULT.z, 'SHADOW VAULT', CYAN);
  const phantomPlat = buildStationRoom(scene, PHANTOM.x, PHANTOM.z, 'PHANTOM DEPOT', RED);

  const stops = [
    { name: 'Shadow Vault', s: table.closestS(VAULT.x, VAULT.z), plat: vaultPlat },
    { name: 'Phantom Depot', s: table.closestS(PHANTOM.x, PHANTOM.z), plat: phantomPlat },
  ];

  // return elevator pad at Shadow Vault (goes back to public door)
  const elevParts = [
    { geo: B(4.5, 0.2, 4.5), color: STEEL, x: vaultPlat.x + 4, y: PLAT_TOP + 0.12, z: vaultPlat.z - 14 },
    { geo: B(4.2, 3.8, 0.25), color: INK, x: vaultPlat.x + 4, y: PLAT_TOP + 2.0, z: vaultPlat.z - 16.1 },
    { geo: B(0.25, 3.8, 4.2), color: INK, x: vaultPlat.x + 6.1, y: PLAT_TOP + 2.0, z: vaultPlat.z - 14 },
    { geo: B(0.25, 3.8, 4.2), color: INK, x: vaultPlat.x + 1.9, y: PLAT_TOP + 2.0, z: vaultPlat.z - 14 },
    { geo: B(1.2, 0.2, 1.2), color: CYAN, x: vaultPlat.x + 4, y: PLAT_TOP + 0.25, z: vaultPlat.z - 14 },
  ];
  scene.add(staticMesh(elevParts));
  const exitPad = { x: vaultPlat.x + 4, z: vaultPlat.z - 14, y: PLAT_TOP };

  // ---- public-side SECRET DOOR (Capitol subway platform) --------------------
  const doorGroup = new THREE.Group();
  doorGroup.position.set(PUBLIC_DOOR.x, PUBLIC_DOOR.y, PUBLIC_DOOR.z);
  // recessed black wall panel + scanner
  const doorShell = staticMesh([
    { geo: B(0.4, 4.2, 5.5), color: WALL, x: 0, y: 2.0, z: 0 },
    { geo: B(0.5, 0.3, 5.6), color: CONC, x: 0, y: 4.2, z: 0 },
    { geo: B(0.5, 0.3, 5.6), color: CONC, x: 0, y: -0.1, z: 0 },
  ]);
  doorGroup.add(doorShell);
  // sliding door leaf (moves when open)
  const doorLeaf = staticMesh([
    { geo: B(0.25, 3.6, 2.4), color: INK, x: 0.15, y: 1.85, z: 0 },
    { geo: B(0.28, 0.15, 2.0), color: CYAN, x: 0.18, y: 3.4, z: 0 },
    { geo: B(0.28, 0.08, 2.0), color: GOLD, x: 0.18, y: 0.4, z: 0 },
  ]);
  doorGroup.add(doorLeaf);
  // badge scanner pad
  const scanner = staticMesh([
    { geo: B(0.35, 0.9, 0.7), color: STEEL, x: 0.45, y: 1.6, z: 1.8 },
    { geo: B(0.12, 0.45, 0.45), color: 0x111318, x: 0.6, y: 1.7, z: 1.8 },
  ]);
  doorGroup.add(scanner);
  const scanLight = new THREE.Mesh(
    B(0.14, 0.14, 0.14),
    new THREE.MeshLambertMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.8, flatShading: true }),
  );
  scanLight.position.set(0.62, 2.15, 1.8);
  doorGroup.add(scanLight);
  // classified plaque
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.1),
    signMat(['RESTRICTED', 'SPY BADGE ONLY'], { size: 36, accent: '#f2c12e', bg: '#100808' }),
  );
  plaque.position.set(0.35, 3.0, -1.6);
  plaque.rotation.y = Math.PI / 2;
  doorGroup.add(plaque);
  scene.add(doorGroup);
  // block walking through closed door
  addBlocker(PUBLIC_DOOR.x, PUBLIC_DOOR.z, 0, 0.5, 2.4, PUBLIC_DOOR.y + 3.5);

  let open = false;
  let openT = 0;
  let discovered = false;
  let t = 0;

  return {
    table,
    stops,
    door: PUBLIC_DOOR,
    vault: vaultPlat,
    exitPad,
    places: [
      { name: 'Shadow Vault (Secret Metro)', x: vaultPlat.x, z: vaultPlat.z, kind: 'secret' },
      { name: 'Phantom Depot', x: phantomPlat.x, z: phantomPlat.z, kind: 'secret' },
    ],
    isOpen() { return open; },
    isDiscovered() { return discovered; },
    markDiscovered() { discovered = true; },
    nearestDoor(px, pz, maxD = 4.5) {
      const d = Math.hypot(px - PUBLIC_DOOR.x, pz - PUBLIC_DOOR.z);
      return d < maxD ? { x: PUBLIC_DOOR.x, z: PUBLIC_DOOR.z, d } : null;
    },
    nearestExit(px, pz, maxD = 4.5) {
      const d = Math.hypot(px - exitPad.x, pz - exitPad.z);
      return d < maxD ? { x: exitPad.x, z: exitPad.z, d } : null;
    },
    /** Attempt to open with badge. Returns { ok, reason }. */
    tryOpen(hasBadge) {
      if (!hasBadge) {
        open = false;
        scanLight.material.color.setHex(RED);
        scanLight.material.emissive.setHex(RED);
        return { ok: false, reason: 'denied' };
      }
      open = true;
      discovered = true;
      openT = 0;
      scanLight.material.color.setHex(CYAN);
      scanLight.material.emissive.setHex(CYAN);
      return { ok: true };
    },
    close() {
      open = false;
      scanLight.material.color.setHex(RED);
      scanLight.material.emissive.setHex(RED);
    },
    /** World spawn just inside Shadow Vault platform after using the door. */
    enterPos() {
      return { x: vaultPlat.x, y: PLAT_TOP + 0.1, z: vaultPlat.z };
    },
    /** World spawn back at the public secret door. */
    exitPos() {
      return { x: PUBLIC_DOOR.x + 1.5, y: PUBLIC_DOOR.y + 0.1, z: PUBLIC_DOOR.z };
    },
    update(dt) {
      t += dt;
      if (open) {
        openT = Math.min(1, openT + dt * 1.6);
        doorLeaf.position.z = openT * 2.6; // slide open
      } else {
        openT = Math.max(0, openT - dt * 2.0);
        doorLeaf.position.z = openT * 2.6;
      }
      // idle scanner blink when closed
      if (!open && scanLight.material) {
        scanLight.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 5);
      }
    },
  };
}
