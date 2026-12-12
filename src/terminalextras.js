// terminalextras.js — two more things at the north end of every big terminal's airside hall (terminal.js calls it):
//
//   FERRARI LOUNGE   free for everybody, no pass, no badge, no coins. A glass-fronted room against the security wall
//                    (x SX-18..SX, the last 35 m before the north end wall): a Rosso Racing grand prix car turning slowly on
//                    a turntable, a red Rosso Racing road car on a plinth, a bar with free drinks, a cabinet with a free
//                    Rosso Racing cap and model car, red armchairs along the glass, the race on a big screen.
//   SKY PLAYGROUND   a smaller playground than the train one, about aeroplanes, just south of the lounge (x SX-18..SX,
//                    30 m long): a kid-size jet you walk into up its cargo ramp (seats, a cockpit with a yoke: E to
//                    "fly"), a little control tower with steps up and a slide down, three spring-rocker planes, a runway
//                    painted on the soft floor, benches for the grown-ups. Fenced, with two gaps on the concourse side.
//
// In the terminal's own frame (metres): +x toward the landside, z along the building, the airside floor's top at FLOOR.
// The gate lounges' carpets end at AX+19.5 and the tree columns stand at AX+20, so both start at SX-18 (= AX+26) and
// leave a 6 m walk along the gates. Everything static is merged; people, signs and the moving bits go in `detail`.
// The Rosso Racing Lounge and Sky Playground are at every big terminal (the five hubs), never at the small airfields.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { CHAR_MAT } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { TEAMS } from './cotarace.js';
import { LOUNGE_DRINKS, LOUNGE_ITEMS } from './loungeitems.js';
import { placeParts, armchair, sofa, coffeeTable, stool, plant, bench, canvasTex, raceTex, plaqueTex, trough } from './lounges.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xc9c7c0 });
const FERRARI = TEAMS.find((t) => t.name === 'Rosso Racing') || TEAMS[0];
const ROSSO = 0xd40000, GIALLO = 0xfff200, NERO = 0x17181b, WHITE = 0xf1f0ec, STEEL = 0x4a4f57, CHROME = 0xc9ced4;

// the racing team's yellow shield with the Italian colours along its top and the letters S F, and the name under it
function shieldTex() {
  return canvasTex('ferrari-shield', 512, 640, (g, W, H) => {
    g.fillStyle = '#d40000'; g.fillRect(0, 0, W, H);
    const sx = 86, sw = W - 172, sy = 40, sh = 430;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw, sy + sh * 0.62);
    g.quadraticCurveTo(sx + sw, sy + sh * 0.9, sx + sw / 2, sy + sh); g.quadraticCurveTo(sx, sy + sh * 0.9, sx, sy + sh * 0.62); g.closePath();
    g.fillStyle = '#fff200'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#17181b'; g.stroke();
    g.save(); g.clip();
    for (const [k, c] of [[0, '#009246'], [1, '#ffffff'], [2, '#ce2b37']]) { g.fillStyle = c; g.fillRect(sx + k * sw / 3, sy, sw / 3 + 1, 46); }
    g.restore();
    g.fillStyle = '#17181b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 150px "Segoe UI", Verdana, sans-serif'; g.fillText('S F', W / 2, sy + sh * 0.6);
    g.fillStyle = '#ffffff'; g.font = 'italic 800 92px "Segoe UI", Verdana, sans-serif'; g.fillText('Rosso Racing', W / 2, 560);
  });
}

// an open tube with an inside and an outside (the walk-in jet's fuselage), along z, centred on the origin
function tube(r, len, t = 0.06, segs = 32) {
  const out = new THREE.CylinderGeometry(r + t, r + t, len, segs, 1, true); out.rotateX(HALF);
  const inn = new THREE.CylinderGeometry(r, r, len, segs, 1, true); inn.rotateX(HALF);
  const idx = inn.index.array; for (let i = 0; i < idx.length; i += 3) { const a = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = a; }   // facing in
  const n = inn.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return { out, inn };
}

// o: { group, detail, AX, SX, ZL, FLOOR, sign, personParts, mergeColored, blockers, interiors, spots }
export function buildTerminalExtras(o) {
  const { group, detail, SX, ZL, FLOOR, sign, personParts, mergeColored, blockers, interiors, spots } = o;
  const parts = [], glass = [], lights = [], ceil = [], avoid = [], folk = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const pane = (w, h, d, x, y, z, ry = 0) => glass.push({ geo: B(w, h, d), color: 0xffffff, x, y, z, ry });
  const lamp = (w, h, d, color, x, y, z) => lights.push({ geo: B(w, h, d), color, x, y, z });
  const solid = (x0, x1, z0, z1, top, bot = null) => { const b = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, top }; if (bot != null) b.bot = bot; blockers.push(b); return b; };
  const floorZone = (x0, x1, z0, z1, floorY, ceilY) => interiors.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, floorY, ceilY });
  const person = (x, y, z, yaw, look, pose = 'stand', scale = 1) => {
    const g = mergeParts(personParts(look, pose));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(scale, scale, scale)));
    folk.push(g);
  };
  const LOOK = (i) => ({ shirt: [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe0e0e0, 0x1d2738, 0xff6fb5][i % 8], pants: [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a][i % 4],
    skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][(i * 3) % 4], hair: [0x2b1d14, 0x5a3a22, 0xd9b26a, 0x111111][(i * 5) % 4], long: i % 3 === 1 });
  let playerRef = null;
  const moving = [];                                    // things update() turns: { obj, kind, ... }

  // ================================================================ THE FERRARI LOUNGE
  const FX0 = SX - 18, FX1 = SX - 0.35, FZ1 = ZL - 1.2, FZ0 = FZ1 - 34.8, CH = 4.2;
  const U = (u) => FX0 + u;                            // across the room from the glass front (u = 0) to the back wall (u = 17.65)
  const fz = (k) => FZ0 + k;                           // along the room from its south wall
  const DOOR = fz(5.5), DW = 2.4;                      // the open doorway in the glass front
  {
    // floor, a red runner from the door, ceiling with light panels, the room's interior for the camera
    box(FX1 - FX0, 0.02, FZ1 - FZ0, 0x2b2d31, (FX0 + FX1) / 2, FLOOR + 0.01, (FZ0 + FZ1) / 2);
    box(9.0, 0.025, 1.6, ROSSO, U(4.5), FLOOR + 0.022, DOOR);
    box(1.6, 0.025, FZ1 - FZ0 - 11, ROSSO, U(4.0), FLOOR + 0.022, (fz(9.5) + FZ1 - 1.5) / 2);
    box(FX1 - FX0, 0.3, FZ1 - FZ0, 0xe9e7e2, (FX0 + FX1) / 2, FLOOR + CH + 0.15, (FZ0 + FZ1) / 2);
    ceil.push({ geo: B(FX1 - FX0 - 0.1, 0.01, FZ1 - FZ0 - 0.1), color: 0xffffff, x: (FX0 + FX1) / 2, y: FLOOR + CH - 0.004, z: (FZ0 + FZ1) / 2 });
    for (let z = FZ0 + 2.5; z < FZ1 - 1; z += 4) for (const u of [3.5, 8.5, 13.5]) lamp(1.4, 0.02, 1.4, 0xfff4dc, U(u), FLOOR + CH - 0.01, z);
    floorZone(FX0 + 0.1, FX1, FZ0 + 0.1, FZ1 - 0.1, FLOOR, FLOOR + CH);
    // the glass front with steel mullions every 1.5 m, a red band at the foot, the doorway
    for (let z = FZ0; z < FZ1 - 0.01; z += 1.5) {
      const za = z, zb = Math.min(FZ1, z + 1.5), c0 = DOOR - DW / 2, c1 = DOOR + DW / 2;
      const span = (a, b) => { if (b - a < 0.02) return; pane(0.03, CH, b - a, FX0, FLOOR + CH / 2, (a + b) / 2); box(0.05, 0.3, b - a, ROSSO, FX0, FLOOR + 0.15, (a + b) / 2); };
      if (zb <= c0 || za >= c1) span(za, zb); else { span(za, Math.min(zb, c0)); span(Math.max(za, c1), zb); }
      if (z < c0 - 0.05 || z > c1 + 0.05) box(0.08, CH, 0.08, STEEL, FX0, FLOOR + CH / 2, z);
    }
    pane(0.03, CH - 2.6, DW, FX0, FLOOR + 2.6 + (CH - 2.6) / 2, DOOR); box(0.12, 0.12, DW + 0.1, STEEL, FX0, FLOOR + 2.6, DOOR);
    for (const s of [-1, 1]) box(0.14, 2.6, 0.12, STEEL, FX0, FLOOR + 1.3, DOOR + s * (DW / 2 + 0.06));
    solid(FX0 - 0.08, FX0 + 0.08, FZ0, DOOR - DW / 2, FLOOR + CH);
    solid(FX0 - 0.08, FX0 + 0.08, DOOR + DW / 2, FZ1, FLOOR + CH);
    // the fascia over the front with the name, and the sign by the door
    box(0.3, 0.9, FZ1 - FZ0, ROSSO, FX0 - 0.15, FLOOR + CH + 0.25, (FZ0 + FZ1) / 2);
    sign(group, 'FERRARI LOUNGE', '#d40000', '#ffffff', 12, 0.75, FX0 - 0.31, FLOOR + CH + 0.25, (FZ0 + FZ1) / 2, -HALF, { lit: true, font: 'italic 900 96px "Segoe UI", Verdana, sans-serif' });
    sign(group, 'FREE FOR EVERYONE', '#17181b', '#fff200', 2.2, 0.5, FX0 - 0.07, FLOOR + 1.8, DOOR - DW / 2 - 1.3, -HALF, { lit: true, sub: 'No pass, no badge: come in!' });
    // the walls: south and north, white with a red band; the back wall against the security partition
    for (const z of [FZ0, FZ1]) {
      box(FX1 - FX0, CH, 0.2, WHITE, (FX0 + FX1) / 2, FLOOR + CH / 2, z); box(FX1 - FX0, 0.5, 0.22, ROSSO, (FX0 + FX1) / 2, FLOOR + 1.1, z);
      solid(FX0, FX1, z - 0.15, z + 0.15, FLOOR + CH);
    }
    box(0.2, CH, FZ1 - FZ0, WHITE, FX1, FLOOR + CH / 2, (FZ0 + FZ1) / 2); box(0.22, 0.5, FZ1 - FZ0, ROSSO, FX1 - 0.01, FLOOR + 1.1, (FZ0 + FZ1) / 2);
    solid(FX1 - 0.12, FX1 + 0.3, FZ0, FZ1, FLOOR + CH);
    // the shield on the back wall, lit, over the cabinet
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), new THREE.MeshBasicMaterial({ map: shieldTex(), toneMapped: false }));
    sh.position.set(FX1 - 0.12, FLOOR + 2.75, fz(17)); sh.rotation.y = -HALF; detail.add(sh);

    // ---- the host at the door, a plant each side ----
    box(0.7, 1.05, 1.6, ROSSO, U(1.6), FLOOR + 0.525, DOOR - 2.4); box(0.8, 0.05, 1.7, NERO, U(1.6), FLOOR + 1.08, DOOR - 2.4);
    solid(U(1.2), U(2.0), DOOR - 3.25, DOOR - 1.55, FLOOR + 1.1);
    person(U(2.3), FLOOR, DOOR - 2.4, -HALF, { shirt: NERO, pants: NERO, skin: 0xe0b184, hair: 0x2b1d14, long: true });
    placeParts(parts, plant(0x2b2d31), U(0.7), FLOOR, DOOR + DW / 2 + 0.9); solid(U(0.3), U(1.1), DOOR + DW / 2 + 0.5, DOOR + DW / 2 + 1.3, FLOOR + 1.6);
    spots.amenities.push({ x: FX0 - 1.4, z: DOOR, r: 2.0, kind: 'ferrarilounge', label: '🏎️ The Rosso Racing Lounge: free for everyone. Walk in!',
      use: (ctx) => { playerRef = ctx.player || playerRef; ctx.toast('🏎️ "Benvenuti! Welcome to the Rosso Racing Lounge." It is free for everyone: free drinks at the bar, a free Rosso Racing cap and model car from the cabinet, and two Ferraris to look at.', 7500); } });

    // ---- the bar along the back wall at the south end, stools, the bartender ----
    const bU = 14.6, b0 = fz(1.6), b1 = fz(9.6), bz = (b0 + b1) / 2;
    box(0.75, 1.02, b1 - b0, ROSSO, U(bU), FLOOR + 0.51, bz); box(0.86, 0.05, b1 - b0 + 0.1, NERO, U(bU), FLOOR + 1.05, bz);
    lamp(0.04, 0.04, b1 - b0 - 0.1, 0xffd9a0, U(bU) - 0.4, FLOOR + 0.12, bz);
    box(0.5, 1.0, b1 - b0, NERO, U(17.2), FLOOR + 0.5, bz); box(0.55, 0.04, b1 - b0, CHROME, U(17.2), FLOOR + 1.02, bz);
    for (let k = 0; k < 16; k++) { const z = b0 + 0.3 + k * 0.48; P(CYL(0.045, 0.05, 0.3, 14), [0xf6e58d, 0xf39c12, 0xc0392b, 0x2e7d46, 0x5b3a24, 0xff6fb5][k % 6], U(17.2), FLOOR + 1.19, z); }
    box(0.5, 0.45, 0.4, 0x2b2f36, U(17.2), FLOOR + 1.27, b1 - 0.6); box(0.08, 0.1, 0.1, CHROME, U(16.9), FLOOR + 1.2, b1 - 0.6);       // the coffee machine
    solid(U(bU) - 0.43, U(bU) + 0.43, b0, b1, FLOOR + 1.08); solid(U(16.9), FX1, b0, b1, FLOOR + 1.3);
    for (let k = 0; k < 8; k++) placeParts(parts, stool(ROSSO), U(bU) - 0.85, FLOOR, b0 + 0.6 + k * 0.97);
    solid(U(bU) - 1.08, U(bU) - 0.62, b0 + 0.3, b1 - 0.3, FLOOR + 0.8);
    person(U(15.9), FLOOR, bz + 0.6, -HALF, { shirt: 0xf4f4f4, pants: NERO, skin: 0xc68a5a, hair: 0x111111 });
    let drinkNext = 0;
    spots.amenities.push({ x: U(bU) - 1.5, z: bz, r: 2.4, kind: 'ferraribar', label: '🥤 Press E — the Rosso Racing bar: a free drink', use: (ctx) => {
      playerRef = ctx.player || playerRef;
      const id = LOUNGE_DRINKS[drinkNext++ % LOUNGE_DRINKS.length]; ctx.give(id);
      ctx.toast(`${LOUNGE_ITEMS[id].emoji} "Ecco: a ${LOUNGE_ITEMS[id].name.toLowerCase()}, on the house." It is in your backpack. Press E again for a different one.`, 5500);
    } });

    // ---- the Rosso Racing grand prix car on a turntable in the middle of the room, roped off ----
    const cU = 9.8, cz = fz(15.2), R = 3.3;
    P(CYL(R + 0.2, R + 0.3, 0.12, 48), NERO, U(cU), FLOOR + 0.06, cz);
    const table = new THREE.Group(); table.position.set(U(cU), FLOOR + 0.12, cz); detail.add(table);
    const disc = new THREE.Mesh(mergeParts([{ geo: CYL(R, R, 0.1, 48), color: 0x2b2d31, y: 0.05 }, { geo: CYL(R - 0.15, R - 0.15, 0.012, 48), color: ROSSO, y: 0.104 }]), PART_MAT); disc.receiveShadow = true; table.add(disc);
    const f1 = buildF1Car({ base: FERRARI.c[0], accent: FERRARI.c[1], style: FERRARI.style, helmet: FERRARI.helmet, number: 16, team: 'Rosso Racing', wheels: 0xe8322b });
    f1.position.y = 0.11; f1.traverse((m) => { if (m.isMesh) m.castShadow = true; }); table.add(f1);
    moving.push({ obj: table, kind: 'turn', speed: 0.12 });
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = U(cU) + Math.cos(a) * (R + 0.75), z = cz + Math.sin(a) * (R + 0.75); P(CYL(0.035, 0.035, 0.95, 10), CHROME, x, FLOOR + 0.475, z); P(CYL(0.16, 0.16, 0.03, 16), CHROME, x, FLOOR + 0.015, z); P(new THREE.SphereGeometry(0.06, 12, 8), CHROME, x, FLOOR + 0.97, z); }
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * Math.PI * 2, a1 = (k + 1) / 12 * Math.PI * 2, r = R + 0.75; const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r, x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r; P(CYL(0.025, 0.025, Math.hypot(x1 - x0, z1 - z0), 8), 0x8a0000, U(cU) + (x0 + x1) / 2, FLOOR + 0.82, cz + (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), HALF); }
    solid(U(cU) - R - 0.85, U(cU) + R + 0.85, cz - R - 0.85, cz + R + 0.85, FLOOR + 1.1);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshLambertMaterial({ map: plaqueTex(['FERRARI SF-26', 'Charles Driver One  ·  no. 16', 'racing team Rosso Racing', 'Formula One, 2026'], '#17181b', '#f1f0ec', '#fff200') }));
    pl.position.set(U(cU) - R - 0.95, FLOOR + 0.95, cz - 2.2); pl.rotation.set(-0.4, -HALF, 0, 'YXZ'); detail.add(pl);
    P(B(0.06, 0.9, 0.06), CHROME, U(cU) - R - 1.0, FLOOR + 0.45, cz - 2.2); solid(U(cU) - R - 1.15, U(cU) - R - 0.85, cz - 2.55, cz - 1.85, FLOOR + 1.0);
    spots.amenities.push({ x: U(cU) - R - 1.5, z: cz, r: 2.0, kind: 'ferrarif1', label: '🏎️ Rosso Racing SF-26 (no. 16): a real grand prix car on the turntable',
      use: (ctx) => ctx.toast('🏎️ The Rosso Racing SF-26 turns slowly on its turntable. It is about 5.6 m long and weighs about 800 kg with its driver. Look, but please do not touch!', 6500) });

    // ---- a red Rosso Racing road car on a low plinth at the north end ----
    const rU = 9.8, rz = fz(26.6);
    box(3.0, 0.16, 5.6, 0xe9e7e2, U(rU), FLOOR + 0.08, rz); box(3.04, 0.02, 5.64, NERO, U(rU), FLOOR + 0.17, rz);
    const gt = buildRoadCar({ type: 'super', color: ROSSO, accent: NERO, static: true }); gt.position.set(U(rU), FLOOR + 0.18, rz); gt.rotation.y = Math.PI * 0.92; detail.add(gt);
    solid(U(rU) - 1.6, U(rU) + 1.6, rz - 2.9, rz + 2.9, FLOOR + 1.4);
    sign(group, 'FERRARI GRAN TURISMO', '#d40000', '#ffffff', 2.4, 0.4, U(rU) - 1.55, FLOOR + 0.45, rz, -HALF, { lit: true, px: 768 });

    // ---- the merchandise cabinet on the back wall, under the shield ----
    const mz = fz(17), mU = 16.95;
    box(0.6, 0.9, 3.4, NERO, U(mU), FLOOR + 0.45, mz); pane(0.6, 0.9, 3.4, U(mU), FLOOR + 1.35, mz); box(0.62, 0.04, 3.42, NERO, U(mU), FLOOR + 1.82, mz);
    lamp(0.5, 0.02, 3.3, 0xffffff, U(mU), FLOOR + 1.79, mz);
    solid(U(mU) - 0.35, FX1, mz - 1.75, mz + 1.75, FLOOR + 1.85);
    for (const [id, dz, sc] of [['cap_ferrari', -1.1, 1.6], ['cap_ferrari', -0.4, 1.6], ['minicar_ferrari', 0.7, 1]]) {
      const spec = LOUNGE_ITEMS[id]; if (!spec) continue;
      const m = spec.make(); m.position.set(U(mU), FLOOR + 0.92, mz + dz); m.rotation.y = id.startsWith('minicar') ? -HALF + 0.5 : -HALF; m.scale.setScalar(sc); detail.add(m);
    }
    spots.amenities.push({ x: U(mU) - 1.4, z: mz, r: 1.8, kind: 'ferrarimerch', label: '🧢 Press E — a free Rosso Racing cap and model car from the cabinet', use: (ctx) => {
      playerRef = ctx.player || playerRef;
      const id = ['cap_ferrari', 'minicar_ferrari'].find((m) => LOUNGE_ITEMS[m] && !(ctx.owns && ctx.owns(m)));
      if (!id) { ctx.toast('🏁 You already have the Rosso Racing cap and the model car. They are in your backpack.', 4500); return; }
      ctx.give(id); ctx.toast(`${LOUNGE_ITEMS[id].emoji} The ${LOUNGE_ITEMS[id].name}, free! It is in your backpack.${id === 'cap_ferrari' ? ' Press E again for the model car.' : ''}`, 6000);
    } });

    // ---- the big screen with the race on the north wall, a sofa and armchairs in front of it ----
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.0), new THREE.MeshBasicMaterial({ map: raceTex(5), toneMapped: false }));
    tv.position.set(U(13.4), FLOOR + 2.1, FZ1 - 0.2); tv.rotation.y = Math.PI; detail.add(tv);
    box(3.72, 2.12, 0.08, 0x10161c, U(13.4), FLOOR + 2.1, FZ1 - 0.14);
    placeParts(parts, sofa(ROSSO, 2.4), U(13.4), FLOOR, FZ1 - 4.2, Math.PI); solid(U(12.1), U(14.7), FZ1 - 4.7, FZ1 - 3.7, FLOOR + 0.9);
    placeParts(parts, coffeeTable(NERO), U(13.4), FLOOR, FZ1 - 3.0); solid(U(13.0), U(13.8), FZ1 - 3.4, FZ1 - 2.6, FLOOR + 0.5);
    person(U(13.0), FLOOR, FZ1 - 4.22, Math.PI, LOOK(3), 'sit'); person(U(13.9), FLOOR, FZ1 - 4.22, Math.PI, LOOK(6), 'sit', 0.65);
    // pairs of red armchairs along the glass, looking out at the aeroplanes
    let i = 0;
    for (let pzc = fz(11.5); pzc < FZ1 - 2.5; pzc += 4.4, i++) {
      placeParts(parts, armchair(i % 2 ? NERO : ROSSO), U(1.9), FLOOR, pzc - 1.0, 0);
      placeParts(parts, armchair(i % 2 ? NERO : ROSSO), U(1.9), FLOOR, pzc + 1.0, Math.PI);
      placeParts(parts, coffeeTable(), U(1.9), FLOOR, pzc);
      solid(U(1.4), U(2.4), pzc - 1.45, pzc + 1.45, FLOOR + 0.9);
      if (i % 2 === 0) person(U(1.9), FLOOR, pzc - 1.02, 0, LOOK(i * 3 + 1), 'sit');
    }
    // more seats behind the road car and plants in the corners
    placeParts(parts, sofa(NERO, 2.2), U(15.6), FLOOR, fz(23.5), -HALF); solid(U(15.1), U(16.1), fz(22.35), fz(24.65), FLOOR + 0.9);
    placeParts(parts, sofa(NERO, 2.2), U(15.6), FLOOR, fz(28.5), -HALF); solid(U(15.1), U(16.1), fz(27.35), fz(29.65), FLOOR + 0.9);
    placeParts(parts, coffeeTable(ROSSO), U(14.2), FLOOR, fz(26)); solid(U(13.8), U(14.6), fz(25.6), fz(26.4), FLOOR + 0.5);
    person(U(15.6), FLOOR, fz(28.5), -HALF, LOOK(10), 'sit');
    for (const [u, z] of [[16.9, FZ1 - 0.8], [0.8, FZ1 - 0.8], [16.9, fz(11.6)]]) { placeParts(parts, plant(0x2b2d31), U(u), FLOOR, z); solid(U(u) - 0.4, U(u) + 0.4, z - 0.4, z + 0.4, FLOOR + 1.6); }
    person(U(cU) + 3.0, FLOOR, cz + 4.6, Math.PI + 0.6, LOOK(9));                                     // somebody looking at the car
    person(U(cU) - 2.6, FLOOR, cz + 4.4, Math.PI - 0.4, LOOK(12), 'stand', 0.62);                       // and a child
    avoid.push([FX0 - 0.6, FX1 + 0.3, FZ0 - 0.4, FZ1 + 0.4]);
  }

  // ================================================================ THE SKY PLAYGROUND
  const PX0 = SX - 18, PX1 = SX - 0.5, PZ1 = FZ0 - 3.2, PZ0 = PZ1 - 30;
  const SKY = 0x5aa7e0;
  {
    box(PX1 - PX0, 0.04, PZ1 - PZ0, SKY, (PX0 + PX1) / 2, FLOOR + 0.02, (PZ0 + PZ1) / 2);
    for (const [x0, x1, z0, z1] of [[PX0, PX1, PZ0, PZ0 + 0.8], [PX0, PX1, PZ1 - 0.8, PZ1], [PX0, PX0 + 0.8, PZ0, PZ1], [PX1 - 0.8, PX1, PZ0, PZ1]]) box(x1 - x0, 0.045, z1 - z0, 0xf2c12e, (x0 + x1) / 2, FLOOR + 0.023, (z0 + z1) / 2);
    // clouds painted on the soft floor
    for (const [x, z, r] of [[PX0 + 3, PZ0 + 4, 1.1], [PX0 + 13, PZ0 + 3.5, 0.9], [PX0 + 4, PZ1 - 4, 1.0], [PX0 + 15.5, PZ0 + 14, 0.8]]) for (const [dx, dz, k] of [[0, 0, 1], [r * 0.9, 0.2, 0.75], [-r * 0.9, 0.15, 0.7]]) P(CYL(r * k, r * k, 0.01, 24), 0xf4f8fb, x + dx, FLOOR + 0.046, z + dz);
    // the painted runway down the concourse side: grey strip, white centre dashes, threshold bars, a number
    const RX = PX0 + 3.0, rw0 = PZ0 + 2, rw1 = PZ1 - 2;
    box(3.0, 0.01, rw1 - rw0, 0x50555c, RX, FLOOR + 0.046, (rw0 + rw1) / 2);
    for (let z = rw0 + 3; z < rw1 - 3; z += 1.6) box(0.12, 0.012, 0.8, 0xffffff, RX, FLOOR + 0.05, z);
    for (const e of [rw0 + 0.6, rw1 - 0.6]) for (let k = -3; k <= 3; k++) if (k) box(0.18, 0.012, 0.9, 0xffffff, RX + k * 0.35, FLOOR + 0.05, e);
    box(2.6, 0.012, 0.12, 0xf2c12e, PX0 + 6.5, FLOOR + 0.05, PZ0 + 16);                                  // a taxiway line toward the jet
    // the fence: yellow posts and rail, glass panels, 1.0 m; two gaps on the concourse side
    const fence = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.2) return;
      const ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz2 = (z0 + z1) / 2, n = Math.max(1, Math.round(L / 2));
      P(B(0.06, 0.06, L), 0xf2c12e, cx, FLOOR + 1.0, cz2, ry); P(B(0.04, 0.04, L), 0xf2c12e, cx, FLOOR + 0.12, cz2, ry);
      glass.push({ geo: B(0.02, 0.84, L), color: 0xffffff, x: cx, y: FLOOR + 0.56, z: cz2, ry });
      for (let k = 0; k <= n; k++) P(CYL(0.04, 0.04, 1.04, 10), 0x1f4d7a, x0 + (x1 - x0) * k / n, FLOOR + 0.52, z0 + (z1 - z0) * k / n);
      solid(Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05, FLOOR + 1.05);
    };
    const G1 = PZ0 + 6, G2 = PZ1 - 6;
    fence(PX0, PZ0, PX0, G1 - 1.2); fence(PX0, G1 + 1.2, PX0, G2 - 1.2); fence(PX0, G2 + 1.2, PX0, PZ1);
    fence(PX0, PZ0, PX1, PZ0); fence(PX0, PZ1, PX1, PZ1);
    for (const gz of [G1, G2]) for (const s of [-1, 1]) P(CYL(0.08, 0.08, 3.0, 14), 0x1f4d7a, PX0, FLOOR + 1.5, gz + s * 1.25);
    for (const gz of [G1, G2]) {
      box(0.25, 0.8, 2.9, 0x1f4d7a, PX0, FLOOR + 2.9, gz);
      sign(group, '✈ SKY PLAYGROUND', '#1f4d7a', '#f2c12e', 2.7, 0.62, PX0 - 0.14, FLOOR + 2.9, gz, -HALF, { lit: true });
      sign(group, '✈ SKY PLAYGROUND', '#1f4d7a', '#f2c12e', 2.7, 0.62, PX0 + 0.14, FLOOR + 2.9, gz, HALF, { lit: true });
    }
    avoid.push([PX0 - 0.5, PX1 + 0.5, PZ0 - 0.5, PZ1 + 0.5]);
    // benches for the grown-ups along the fence inside, somebody on one
    for (const [z, who] of [[PZ0 + 10.5, 1], [PZ0 + 19.5, 0]]) {
      placeParts(parts, bench(), PX0 + 1.1, FLOOR, z, HALF); solid(PX0 + 0.75, PX0 + 1.45, z - 0.95, z + 0.95, FLOOR + 0.8);
      if (who) person(PX0 + 1.12, FLOOR, z - 0.3, HALF, LOOK(who * 7 + 2), 'sit');
    }
  }

  // ---- the walk-in jet: a kid-size airliner, nose north; up the cargo ramp at the tail into the cabin, the cockpit at the front ----
  const JX = PX1 - 5.2, JT = PZ0 + 9.5, JN = PZ0 + 20.0, JR = 1.35, JF = FLOOR + 0.36;    // its centre line, tail and nose ends of the barrel, radius, cabin floor
  {
    const len = JN - JT, jc = (JT + JN) / 2, JY = FLOOR + JR + 0.02;                     // the barrel's axis height (its belly just off the floor)
    const t = tube(JR, len);
    parts.push({ geo: t.out, color: 0xf4f6f8, x: JX, y: JY, z: jc }, { geo: t.inn, color: 0xdfe6ec, x: JX, y: JY, z: jc });
    // the livery: a blue cheat line and a red belly band (thin rings of the barrel's outside, painted)
    const band = (a0, a1, c) => { const g = new THREE.CylinderGeometry(JR + 0.065, JR + 0.065, len + 0.01, 32, 1, true, a0, a1 - a0); g.rotateX(HALF); parts.push({ geo: g, color: c, x: JX, y: JY, z: jc }); };
    band(1.72, 1.92, 0x1f4d7a); band(4.36, 4.56, 0x1f4d7a); band(-0.6, 0.6, 0xd4141e);          // (theta 0 is the belly, pi/2 the east side)
    // portholes both sides: dark outside, light inside
    for (let z = JT + 1.0; z < JN - 0.7; z += 0.9) for (const s of [-1, 1]) {
      P(CYL(0.16, 0.16, 0.02, 18), 0x1d2738, JX + s * (JR + 0.075), JY + 0.35, z, 0, 0, HALF);
      lamp(0.02, 0.26, 0.26, 0xd8f0ff, JX + s * (JR - 0.01), JY + 0.35, z);
    }
    // the nose: a lathed cap with the cockpit windows
    const NL = 2.3, nr = (dz) => (JR + 0.06) * Math.pow(Math.max(0, 1 - Math.pow(dz / NL, 2.2)), 0.5);   // an ogive, pointed a little
    const prof = []; for (let k = 0; k <= 16; k++) { const dz = NL * k / 16; prof.push(new THREE.Vector2(Math.max(0.001, nr(dz)), dz)); }
    const nose = new THREE.LatheGeometry(prof, 32); nose.rotateX(HALF);
    parts.push({ geo: nose, color: 0xf4f6f8, x: JX, y: JY, z: JN });
    // the cockpit windows, four panes laid on the nose's surface
    { const dz = 1.15, r = nr(dz) + 0.012; for (const f of [-0.95, -0.32, 0.32, 0.95]) P(B(0.5, 0.26, 0.03), 0x1d2738, JX + Math.sin(f * 0.62) * r, JY + Math.cos(f * 0.62) * r - 0.02, JN + dz, -f * 0.55, -0.62, -f * 0.62); }
    // the bulkhead behind the cockpit is open; the nose inside: the dashboard, two little seats, a yoke
    box(1.8, 0.6, 0.5, 0x2b2f36, JX, JF + 0.6, JN + 0.1); lamp(1.5, 0.22, 0.02, 0x3ddc84, JX, JF + 0.78, JN - 0.16);
    for (const s of [-1, 1]) { placeParts(parts, armchair(0x1f4d7a), JX + s * 0.42, JF, JN - 0.9, Math.PI); P(CYL(0.02, 0.02, 0.4, 8), STEEL, JX + s * 0.42, JF + 0.6, JN - 0.25, 0, HALF); box(0.3, 0.05, 0.05, NERO, JX + s * 0.42, JF + 0.62, JN - 0.45); }
    // the cabin: a row of seats on the east side (the aisle stays on the west), the floor
    box(1.9, 0.08, len - 0.2, 0x51617a, JX, JF - 0.04, jc);
    lamp(0.3, 0.02, len - 0.6, 0xfff4dc, JX, JY + JR - 0.03, jc);
    for (let z = JT + 1.6; z < JN - 1.9; z += 1.0) placeParts(parts, armchair(0x2c5f8f), JX + 0.55, JF, z, 0);
    solid(JX + 0.12, JX + 1.0, JT + 1.1, JN - 1.4, JF + 0.8);
    // the tail fin, the tailplane, the wings with their engines (the wings are low: you can not climb on them)
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(2.4, 0); fin.lineTo(0.9, 2.2); fin.lineTo(0.2, 2.2); fin.closePath();
    const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: false }); finG.rotateY(-HALF);
    parts.push({ geo: finG, color: 0x1f4d7a, x: JX + 0.06, y: JY + JR - 0.05, z: JT - 0.6 });
    for (const s of [-1, 1]) {
      P(B(2.2, 0.1, 1.0), 0xf4f6f8, JX + s * (JR + 1.0), JY + 0.3, JT - 0.1, s * -0.25);                              // tailplane
      P(B(3.4, 0.16, 2.0), 0xf4f6f8, JX + s * (JR + 1.7), FLOOR + 0.62, jc + 0.6, s * -0.3);                          // wing
      P(B(0.3, 0.5, 0.6), 0xd4141e, JX + s * (JR + 3.3), FLOOR + 0.92, jc + 0.2, s * -0.3);                          // winglet
      P(CYL(0.34, 0.3, 1.3, 20), 0xc9ced4, JX + s * (JR + 1.4), FLOOR + 0.36, jc + 1.3, 0, HALF);                    // engine
      P(CYL(0.24, 0.24, 0.02, 20), 0x2b2f36, JX + s * (JR + 1.4), FLOOR + 0.36, jc + 1.96, 0, HALF);
      solid(Math.min(JX + s * (JR + 0.05), JX + s * (JR + 3.6)), Math.max(JX + s * (JR + 0.05), JX + s * (JR + 3.6)), jc - 0.9, jc + 2.1, FLOOR + 0.9);
    }
    // the cargo ramp at the tail: four shallow steps up to the cabin floor, yellow edges
    const NR = 4, rL = 0.55;
    for (let k = 0; k < NR; k++) {
      const top = FLOOR + (k + 1) * (JF - FLOOR) / NR, z1 = JT + 0.05 - (NR - 1 - k) * rL, z0 = z1 - rL;
      box(1.6, top - FLOOR, rL, 0x8a8f96, JX, (top + FLOOR) / 2, (z0 + z1) / 2); box(1.6, 0.012, 0.06, 0xf2c12e, JX, top + 0.006, z1 - 0.04);
      floorZone(JX - 0.8, JX + 0.8, z0, z1, top, top + 2.3);
    }
    floorZone(JX - 0.95, JX + 0.95, JT, JN - 0.2, JF, JY + JR - 0.25);
    // the barrel's walls for walking (the curve is held by two straight walls just inside it), the nose and the belly
    for (const s of [-1, 1]) solid(Math.min(JX + s * 0.98, JX + s * (JR + 0.15)), Math.max(JX + s * 0.98, JX + s * (JR + 0.15)), JT - 0.05, JN + 0.1, JY + JR + 0.1);
    solid(JX - JR, JX + JR, JN + 0.05, JN + 1.75, JY + JR);
    sign(group, 'TCNM AIRWAYS  ·  KIDS FLIGHT 1', '#1f4d7a', '#ffffff', 3.2, 0.32, JX - JR - 0.08, JY + 0.82, jc, -HALF, { px: 1024 });
    const lines = ['"This is your captain speaking. We are cleared for take-off!"', '"Flaps set, engines spooling up... rotate!" The yoke pulls back.', '"Ladies and gentlemen, we have reached our cruising height of 35,000 feet."', '"Tower, Kids Flight 1 is lined up on the runway." "Kids Flight 1, cleared to land."'];
    let say = 0;
    spots.amenities.push({ x: JX, z: JN - 0.9, y: JF, r: 1.1, kind: 'kidjet', label: '✈️ Press E — sit in the captain\'s seat and fly!', use: (ctx) => { playerRef = ctx.player || playerRef; ctx.toast('✈️ ' + lines[say++ % lines.length], 5000); } });
    person(JX - 0.4, JF, JN - 2.6, Math.PI, LOOK(5), 'stand', 0.6);
    person(JX + 0.55, JF, JT + 2.6, 0, LOOK(13), 'sit', 0.6);
  }

  // ---- the control tower: steps up to a little cab on a platform, a slide down the south side ----
  const TX = PX0 + 9.5, TZ = PZ0 + 8.5, TPY = FLOOR + 1.5;                    // the tower's middle, the platform's top
  const slidePath = [];
  {
    // platform 2.4 x 2.4 on four posts, a cab of glass with a red roof, a rail round it
    box(2.4, 0.16, 2.4, 0xf2c12e, TX, TPY - 0.08, TZ); for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) P(CYL(0.07, 0.07, TPY - FLOOR, 12), 0x1f4d7a, TX + dx, (TPY + FLOOR) / 2, TZ + dz);
    floorZone(TX - 1.15, TX + 1.15, TZ - 1.15, TZ + 1.15, TPY, TPY + 2.2);
    for (const s of [-1, 1]) { pane(2.2, 1.1, 0.03, TX, TPY + 1.25, TZ + s * 1.1); }
    pane(0.03, 1.1, 2.2, TX + 1.1, TPY + 1.25, TZ);
    for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) P(B(0.08, 1.9, 0.08), WHITE, TX + dx, TPY + 0.95, TZ + dz);
    box(2.4, 0.6, 0.08, WHITE, TX, TPY + 0.3, TZ + 1.1); box(0.08, 0.6, 2.4, WHITE, TX + 1.1, TPY + 0.3, TZ);
    P(new THREE.ConeGeometry(1.75, 0.6, 4), 0xd4141e, TX, TPY + 2.2, TZ, Math.PI / 4); P(CYL(0.04, 0.04, 0.5, 8), STEEL, TX, TPY + 2.7, TZ); P(new THREE.SphereGeometry(0.08, 12, 8), 0xd4141e, TX, TPY + 2.98, TZ);
    box(1.3, 0.5, 0.5, 0x2b2f36, TX + 0.5, TPY + 0.25, TZ + 0.5); lamp(1.1, 0.02, 0.4, 0x3ddc84, TX + 0.5, TPY + 0.51, TZ + 0.5);        // the radar desk
    solid(TX - 1.25, TX + 1.25, TZ + 1.0, TZ + 1.25, TPY + 1.9, TPY - 0.2); solid(TX + 1.0, TX + 1.25, TZ - 1.25, TZ + 1.25, TPY + 1.9, TPY - 0.2);
    solid(TX - 1.25, TX + 1.25, TZ - 1.25, TZ + 1.25, TPY - 0.25);                                                                         // under the platform
    // the steps up the west side (toward the runway), 7 risers
    const NS = 7, rr = (TPY - FLOOR) / NS, run = 0.28;
    for (let k = 0; k < NS; k++) {
      const top = FLOOR + (k + 1) * rr, x1 = TX - 1.2 - (NS - 1 - k) * run, x0 = x1 - run;
      box(run, top - FLOOR, 1.7, 0x1f4d7a, (x0 + x1) / 2, (top + FLOOR) / 2, TZ - 0.3); floorZone(x0, x1, TZ - 1.15, TZ + 0.55, top, top + 2.4);
    }
    const sx0 = TX - 1.2 - NS * run;
    for (const s of [-1, 1]) { const zz = TZ - 0.3 + s * 0.92, L = Math.hypot(NS * run, TPY - FLOOR); P(B(0.05, 0.05, L + 0.2), 0xf2c12e, (sx0 + TX - 1.2) / 2, (TPY + FLOOR) / 2 + 0.85, zz, HALF, 0, Math.atan2(TPY - FLOOR, NS * run)); solid(sx0, TX - 1.2, zz + (s > 0 ? 0.25 : -0.4), zz + (s > 0 ? 0.4 : -0.25), TPY + 0.9); }   // (set back: you are 1.1 m wide)
    sign(group, 'TOWER', '#1f4d7a', '#ffffff', 1.4, 0.36, TX - 1.14, TPY + 2.0, TZ, -HALF, { lit: true, px: 512 });
    // the slide: off the platform's south edge, a straight chute down to a mat
    const y0 = TPY + 0.35, y1 = FLOOR + 0.42, n = 24;
    for (let k = 0; k <= n; k++) { const t = k / n, z = TZ - 1.2 - t * 4.0, y = y0 - (y0 - y1) * (t < 0.85 ? t / 0.85 : 1) + (t < 0.85 ? -0.12 * Math.sin(t / 0.85 * Math.PI) : 0); slidePath.push([TX + 0.1, y, z]); }
    const tr = trough(slidePath, 0.36, 0.05, 14);
    parts.push({ geo: tr.inside, color: 0xf2c12e }, { geo: tr.outside, color: 0x1f4d7a });
    for (const t of [0.35, 0.7]) { const p = slidePath[Math.round(t * n)]; P(B(0.08, p[1] - 0.4 - FLOOR, 0.08), STEEL, p[0], (p[1] - 0.4 + FLOOR) / 2, p[2]); }
    box(1.8, 0.1, 1.8, 0xd4141e, TX + 0.1, FLOOR + 0.05, TZ - 5.9);
    solid(TX - 0.45, TX + 0.65, TZ - 5.0, TZ - 1.25, FLOOR + 1.6);
    avoid.push([TX - 3.6, TX + 1.6, TZ - 6.9, TZ + 1.6]);
    person(TX + 1.5, FLOOR, TZ - 5.6, -2.2, LOOK(4), 'stand', 0.58);
  }
  const slideMount = new THREE.Object3D(); group.add(slideMount);
  const slideRide = { name: 'Tower Slide', emoji: '🛝', board: { x: 0, z: 0 }, mounts: [slideMount], seat: { x: 0, y: -0.72, z: 0 }, camDist: 4, justArrived: false };
  const slideLen = [0]; for (let k = 1; k < slidePath.length; k++) { const a = slidePath[k - 1], b = slidePath[k]; slideLen.push(slideLen[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  let slideS = -1;
  const slideAt = (s) => {
    let k = 1; while (k < slideLen.length - 1 && slideLen[k] < s) k++;
    const a = slidePath[k - 1], b = slidePath[k], f = Math.max(0, Math.min(1, (s - slideLen[k - 1]) / Math.max(1e-6, slideLen[k] - slideLen[k - 1])));
    slideMount.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 0.32, a[2] + (b[2] - a[2]) * f);
    slideMount.rotation.set(0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0);
  };
  slideAt(0);
  const _w = new THREE.Vector3();
  spots.amenities.push({ x: TX, z: TZ - 0.7, y: TPY, r: 1.0, kind: 'skyslide', label: '🛝 Press E — slide down from the control tower', use: (ctx) => {
    playerRef = ctx.player || playerRef;
    const end = slidePath[slidePath.length - 1];
    group.updateMatrixWorld(true); _w.set(end[0], FLOOR, end[2] - 0.9); group.localToWorld(_w);
    slideRide.board = { x: _w.x, z: _w.z - 2, y: _w.y };                    // (main.js puts you at board.z + 2 when you get off)
    slideS = 0; slideRide.justArrived = false; slideAt(0);
    ctx.boardRide(slideRide);
  } });

  // ---- three spring-rocker aeroplanes in a row along the north fence ----
  const rockers = [];
  {
    const cols = [[0xd4141e, 0xf2c12e], [0x2e7d46, 0xffffff], [0xf2c12e, 0x1f4d7a]];
    cols.forEach(([c, a], k) => {
      const x = PX0 + 7.0 + k * 3.0, z = PZ1 - 3.2;
      box(0.9, 0.06, 0.9, 0x2b2f36, x, FLOOR + 0.03, z);
      for (let i = 0; i < 6; i++) P(new THREE.TorusGeometry(0.12, 0.025, 8, 18), STEEL, x, FLOOR + 0.1 + i * 0.06, z, 0, HALF);
      const g = new THREE.Group(); g.position.set(x, FLOOR + 0.45, z); detail.add(g);
      const pl = new THREE.Mesh(mergeParts([
        { geo: CYL(0.2, 0.16, 1.2, 18), color: c, rx: HALF }, { geo: new THREE.SphereGeometry(0.2, 18, 10), color: c, z: 0.6 },
        { geo: B(1.4, 0.06, 0.38), color: a, y: -0.02, z: 0.1 }, { geo: B(0.6, 0.05, 0.22), color: a, y: 0.05, z: -0.52 }, { geo: B(0.05, 0.36, 0.3), color: a, y: 0.2, z: -0.5 },
        { geo: B(0.24, 0.05, 0.3), color: 0x17181b, y: 0.2, z: 0.05 }, { geo: B(0.04, 0.2, 0.04), color: STEEL, y: 0.28, z: 0.32 }, { geo: B(0.3, 0.04, 0.04), color: STEEL, y: 0.38, z: 0.32 },
        { geo: CYL(0.02, 0.02, 0.5, 8), color: 0x2b2f36, z: 0.82, rz: HALF },
      ]), PART_MAT); pl.castShadow = true; g.add(pl);
      solid(x - 0.75, x + 0.75, z - 0.7, z + 0.75, FLOOR + 0.95);
      const R = { g, t: 0, k }; rockers.push(R);
      spots.amenities.push({ x, z: z - 1.2, r: 1.0, kind: 'rocker', label: '✈️ Press E — rock the little plane', use: (ctx) => { R.t = 3.0; ctx.toast(['✈️ Wheee! The little red plane rocks and wobbles.', '✈️ Boing boing! The green plane bounces on its spring.', '✈️ Up, down, up, down: the yellow plane does a loop-the-loop (nearly).'][k], 3500); } });
    });
    person(PX0 + 8.5, FLOOR, PZ1 - 4.6, Math.PI, LOOK(8), 'stand', 0.6);
  }

  // ---------------------------------------------------------------- one mesh each, and the people
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm);
  group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
  if (folk.length) { const fm = new THREE.Mesh(mergeColored(folk), CHAR_MAT); fm.castShadow = true; detail.add(fm); }

  function update(dt) {
    for (const mv of moving) if (mv.kind === 'turn') mv.obj.rotation.y = (mv.obj.rotation.y + dt * mv.speed) % (Math.PI * 2);
    for (const R of rockers) {
      if (R.t > 0) { R.t = Math.max(0, R.t - dt); const a = R.t * 7; R.g.rotation.set(Math.sin(a) * 0.22 * Math.min(1, R.t), 0, Math.cos(a * 0.8) * 0.12 * Math.min(1, R.t)); }
      else R.g.rotation.set(0, 0, 0);
    }
    if (slideS >= 0) {
      slideS += dt * Math.min(5.5, 2.0 + slideS * 0.8);
      if (slideS >= slideLen[slideLen.length - 1]) { slideS = -1; slideRide.justArrived = true; slideAt(0); }
      else slideAt(slideS);
    }
  }
  return { update, avoid, ferrari: { FX0, FX1, FZ0, FZ1, DOOR }, playground: { PX0, PX1, PZ0, PZ1 }, jet: { JX, JT, JN, JF }, tower: { TX, TZ, TPY } };
}
