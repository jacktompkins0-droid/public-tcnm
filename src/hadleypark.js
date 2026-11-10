// hadleypark.js — HADLEY ELLA VICTORY theme park.
// A colorful family park on the Hill Country plain (near San Antonio), with
// rideable rides (Ferris wheel, unicorn carousel, Victory coaster, tea cups),
// snack booths, balloons, and a big name arch. Same boarding contract as
// Six Flags: rides[] with board / mounts / seat for main.js boardRide().
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, wrap } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { heightAt, addWalkable, addBlocker } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 9) => new THREE.ConeGeometry(r, h, seg);

// park palette — pink, purple, mint, gold, sky
const PINK = 0xff6fb5, PINK_LT = 0xffb3d9, PURPLE = 0xa855f7, MINT = 0x5eead4;
const GOLD = 0xf2c12e, SKY = 0x7dd3fc, CREAM = 0xfff7ed, WHITE = 0xfaf8f5;
const STEEL = 0x9ca3af, DARK = 0x2a2430, TEAL = 0x14b8a6;
const FLAG_COLS = [PINK, PURPLE, MINT, GOLD, SKY, 0xf472b6, 0xc084fc, TEAL];

const CX = 500;   // park center (Hill Country plain, SW of San Antonio)
const CZ = 880;
const Y = 7.0;    // matches FLAT_PAD

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _t = new THREE.Vector3();

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signMaterial(lines, { bg = '#2a1038', fg = '#fff7ed', accent = '#ff6fb5', size = 40 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  // candy-stripe border
  g.strokeStyle = accent; g.lineWidth = 14; g.strokeRect(8, 8, 496, 240);
  g.strokeStyle = '#f2c12e'; g.lineWidth = 4; g.strokeRect(22, 22, 468, 212);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    g.font = `bold ${i === 0 ? size : Math.round(size * 0.58)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = i === 0 ? accent : fg;
    g.fillText(lines[i], 256, 128 + (i - (n - 1) / 2) * (size * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

function makeSign(lines, opts) {
  const grp = new THREE.Group();
  grp.add(staticMesh([
    { geo: B(0.2, 3.4, 0.2), color: STEEL, y: 1.7 },
    { geo: B(5.2, 2.6, 0.18), color: DARK, y: 3.7 },
  ]));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.3), signMaterial(lines, opts));
  face.position.set(0, 3.7, 0.12);
  grp.add(face);
  return grp;
}

// ============================== BUILD PARK ==================================

export function buildHadleyPark(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const rides = [];
  const balloons = [];
  const updaters = [];

  // --- plaza pad ---
  group.add(staticMesh([
    { geo: B(160, 0.4, 140), color: 0xd4c4a8, x: CX, y: Y - 0.05, z: CZ },
    { geo: B(120, 0.18, 100), color: 0xf0e6d0, x: CX, y: Y + 0.12, z: CZ },
    // colored walkway rings
    { geo: CYL(38, 0.2, 32), color: PINK_LT, x: CX, y: Y + 0.15, z: CZ },
    { geo: CYL(28, 0.18, 28), color: MINT, x: CX, y: Y + 0.16, z: CZ },
    { geo: CYL(16, 0.16, 24), color: GOLD, x: CX, y: Y + 0.17, z: CZ },
  ]));
  addWalkable(CX, CZ, 0, 72, 62, Y + 0.25);

  // --- entrance arch (south side, faces the approach) ---
  {
    const az = CZ - 58;
    const arch = [];
    for (const dx of [-10, 10]) {
      arch.push({ geo: B(2.2, 12, 2.2), color: PURPLE, x: CX + dx, y: Y + 5.5, z: az });
      arch.push({ geo: B(2.4, 1.2, 2.4), color: GOLD, x: CX + dx, y: Y + 11.5, z: az });
    }
    arch.push({ geo: B(24, 3.2, 2.6), color: PINK, x: CX, y: Y + 12.2, z: az });
    arch.push({ geo: B(24.5, 0.5, 2.8), color: GOLD, x: CX, y: Y + 13.9, z: az });
    // flag poles on top
    for (let i = 0; i < 7; i++) {
      const fx = CX - 9 + i * 3;
      arch.push({ geo: B(0.12, 2.4, 0.12), color: WHITE, x: fx, y: Y + 15.2, z: az });
      arch.push({ geo: B(1.1, 0.75, 0.1), color: FLAG_COLS[i % FLAG_COLS.length], x: fx + 0.6, y: Y + 16.0, z: az });
    }
    group.add(staticMesh(arch));
    // name board on the arch
    const title = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 2.6),
      signMaterial(['HADLEY · ELLA · VICTORY', 'THEME PARK'], { size: 36, accent: '#ffd6ec', bg: '#5b1d7a' }),
    );
    title.position.set(CX, Y + 12.2, az + 1.4);
    group.add(title);
    const sub = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 1.4),
      signMaterial(['Welcome friends!', 'Press E on the rides'], { size: 32, accent: '#f2c12e', bg: '#2a1038' }),
    );
    sub.position.set(CX, Y + 9.6, az + 1.3);
    group.add(sub);
  }

  // ticket booths by the gate
  for (const dx of [-18, 18]) {
    group.add(staticMesh([
      { geo: B(4.5, 3.2, 3.5), color: CREAM, x: CX + dx, y: Y + 1.6, z: CZ - 52 },
      { geo: B(5.0, 0.4, 4.0), color: PINK, x: CX + dx, y: Y + 3.4, z: CZ - 52 },
      { geo: B(2.2, 1.0, 0.15), color: DARK, x: CX + dx, y: Y + 1.8, z: CZ - 50.2 },
      { geo: B(5.2, 0.8, 0.5), color: GOLD, x: CX + dx, y: Y + 3.0, z: CZ - 50.0, rx: 0.4 },
    ]));
    addBlocker(CX + dx, CZ - 52, 0, 2.4, 1.9, Y + 3.5);
  }

  // --- HADLEY'S FERRIS WHEEL (west side) -----------------------------------
  {
    const fx = CX - 38, fz = CZ + 8;
    const fw = new THREE.Group();
    fw.position.set(fx, Y, fz);
    group.add(fw);
    const hubY = 16.5;
    fw.add(staticMesh([
      { geo: B(8, 0.9, 5.5), color: STEEL, y: 0.4 },
      { geo: B(0.8, 17.5, 0.8), color: PINK, x: -2.4, y: hubY / 2, z: -1.6, rz: -0.28 },
      { geo: B(0.8, 17.5, 0.8), color: PINK, x: 2.4, y: hubY / 2, z: -1.6, rz: 0.28 },
      { geo: B(0.8, 17.5, 0.8), color: PURPLE, x: -2.4, y: hubY / 2, z: 1.6, rz: -0.28 },
      { geo: B(0.8, 17.5, 0.8), color: PURPLE, x: 2.4, y: hubY / 2, z: 1.6, rz: 0.28 },
      { geo: CYL(0.55, 5.0, 10), color: GOLD, y: hubY, rx: Math.PI / 2 },
    ]));
    const wheel = new THREE.Group();
    wheel.position.y = hubY;
    fw.add(wheel);
    const wparts = [
      { geo: new THREE.TorusGeometry(14, 0.42, 6, 28), color: PINK },
      { geo: CYL(0.9, 1.8, 10), color: GOLD, rx: Math.PI / 2 },
    ];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      wparts.push({ geo: B(0.28, 13.5, 0.28), color: PURPLE, x: -Math.sin(a) * 6.7, y: Math.cos(a) * 6.7, rz: a });
    }
    wheel.add(staticMesh(wparts));
    const gondolas = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const gd = new THREE.Group();
      gd.position.set(Math.cos(a) * 14, Math.sin(a) * 14, 0);
      gd.add(staticMesh([
        { geo: B(0.14, 1.0, 0.14), color: STEEL, y: -0.5 },
        { geo: B(1.8, 1.3, 1.4), color: FLAG_COLS[i % FLAG_COLS.length], y: -1.65 },
        { geo: B(2.0, 0.28, 1.6), color: WHITE, y: -0.95 },
        { geo: B(1.6, 0.5, 0.12), color: GOLD, y: -1.3, z: 0.72 },
      ]));
      wheel.add(gd);
      gondolas.push(gd);
    }
    updaters.push((dt) => {
      wheel.rotation.z += 0.16 * dt;
      for (const gd of gondolas) gd.rotation.z = -wheel.rotation.z;
    });
    rides.push({
      name: "Hadley's Ferris Wheel", emoji: '🎡',
      board: { x: fx, z: fz + 4 },
      mounts: gondolas, seat: { x: 0, y: -2.0, z: 0 }, camDist: 24,
    });
    const label = makeSign(["Hadley's", 'Ferris Wheel'], { accent: '#ff6fb5' });
    label.position.set(fx, Y, fz + 18);
    group.add(label);
  }

  // --- ELLA'S UNICORN CAROUSEL (center-east) --------------------------------
  {
    const cx = CX + 22, cz = CZ + 6;
    const carou = new THREE.Group();
    carou.position.set(cx, Y, cz);
    group.add(carou);
    carou.add(staticMesh([
      { geo: CYL(8.0, 0.55, 16), color: PINK_LT, y: 0.28 },
      { geo: CYL(0.55, 5.8, 10), color: PURPLE, y: 3.2 },
      { geo: CYL(7.8, 0.2, 16), color: GOLD, y: 0.55 },
    ]));
    const spin = new THREE.Group();
    spin.position.y = 0.55;
    carou.add(spin);
    const roof = [{ geo: CONE(8.4, 3.4, 12), color: PINK, y: 6.6 }];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      roof.push({
        geo: B(3.0, 0.22, 1.1), color: i % 2 ? GOLD : WHITE,
        x: Math.cos(a) * 4.0, y: 6.7, z: Math.sin(a) * 4.0, ry: -a, rz: -0.38,
      });
    }
    spin.add(staticMesh(roof));

    const mounts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const h = new THREE.Group();
      h.position.set(Math.cos(a) * 5.2, 1.55, Math.sin(a) * 5.2);
      h.rotation.y = Math.PI - a;
      const col = FLAG_COLS[i % FLAG_COLS.length];
      // unicorn: horse body + spiral horn + mane
      h.add(staticMesh([
        { geo: B(0.14, 3.4, 0.14), color: GOLD, y: 0.5 },
        { geo: B(0.55, 0.75, 1.55), color: col, y: 0.25 },
        { geo: B(0.42, 0.65, 0.48), color: col, y: 0.9, z: 0.72 },
        { geo: B(0.18, 0.45, 0.18), color: WHITE, y: 1.35, z: 0.95, rx: -0.5 }, // horn
        { geo: B(0.12, 0.4, 0.35), color: PINK_LT, y: 1.15, z: 0.55 }, // mane
        { geo: B(0.1, 0.35, 0.1), color: col, y: 0.5, z: -0.85, rz: 0.4 }, // tail
      ]));
      spin.add(h);
      mounts.push({ g: h, base: 1.55, ph: i * 0.9 });
    }
    updaters.push((dt) => {
      spin.rotation.y += 0.6 * dt;
      for (const h of mounts) {
        h.g.position.y = h.base + Math.sin(spin.rotation.y * 3.2 + h.ph) * 0.32;
      }
    });
    rides.push({
      name: "Ella's Unicorn Carousel", emoji: '🦄',
      board: { x: cx, z: cz + 10 },
      mounts: mounts.map((h) => h.g), seat: { x: 0, y: 0.85, z: 0 }, camDist: 14,
    });
    const label = makeSign(["Ella's Unicorn", 'Carousel'], { accent: '#c084fc' });
    label.position.set(cx + 12, Y, cz + 14);
    group.add(label);
  }

  // --- VICTORY COASTER (north loop) ----------------------------------------
  {
    const cPts = [
      [CX - 20, Y + 1.0, CZ + 42],
      [CX - 5, Y + 5.5, CZ + 50],
      [CX + 15, Y + 10.0, CZ + 52],
      [CX + 35, Y + 7.0, CZ + 48],
      [CX + 48, Y + 3.0, CZ + 38],
      [CX + 50, Y + 6.5, CZ + 22],
      [CX + 40, Y + 11.0, CZ + 10],
      [CX + 22, Y + 8.0, CZ + 4],
      [CX + 5, Y + 3.5, CZ + 8],
      [CX - 12, Y + 2.0, CZ + 18],
      [CX - 25, Y + 5.0, CZ + 28],
      [CX - 28, Y + 2.5, CZ + 38],
    ];
    const ct = new TrackTable(cPts, 2048);
    group.add(buildTrackMeshes(ct, { closed: true }));
    const posts = [];
    const pn = Math.floor(ct.L / 8);
    for (let i = 0; i < pn; i++) {
      ct.posAt(i * 8, _a);
      const g0 = heightAt(_a.x, _a.z);
      const ph = _a.y - 0.4 - g0;
      if (ph < 1.4) continue;
      posts.push({ geo: B(0.42, ph, 0.42), color: PURPLE, x: _a.x, y: g0 + ph / 2, z: _a.z });
    }
    group.add(staticMesh(posts));

    const trainCars = [];
    for (let i = 0; i < 5; i++) {
      const cg = new THREE.Group();
      cg.add(staticMesh([
        { geo: B(1.75, 0.75, 2.7), color: FLAG_COLS[i % FLAG_COLS.length], y: 0.48 },
        { geo: B(1.35, 0.4, 2.2), color: DARK, y: 0.8 },
        { geo: B(1.8, 0.55, 0.55), color: GOLD, y: 0.72, z: 1.25 },
        { geo: B(0.2, 0.5, 0.2), color: WHITE, x: 0.6, y: 1.1, z: -0.8 },
        { geo: B(0.2, 0.5, 0.2), color: WHITE, x: -0.6, y: 1.1, z: -0.8 },
      ]));
      group.add(cg);
      trainCars.push(cg);
    }
    const coaster = { s: 5, v: 14 };
    updaters.push((dt) => {
      ct.tanAt(coaster.s, _t);
      coaster.v = clamp(coaster.v - 9.8 * _t.y * dt, 7, 26);
      coaster.s = wrap(coaster.s + coaster.v * dt, ct.L);
      for (let i = 0; i < trainCars.length; i++) {
        const s = wrap(coaster.s - i * 3.0, ct.L);
        ct.posAt(s, _a);
        ct.posAt(wrap(s + 2.0, ct.L), _b);
        const cg = trainCars[i];
        cg.position.set(_a.x, _a.y + 0.15, _a.z);
        cg.lookAt(_b.x, _b.y + 0.15, _b.z);
      }
    });
    rides.push({
      name: 'Victory Coaster', emoji: '🎢',
      board: { x: CX - 18, z: CZ + 40 },
      mounts: trainCars, seat: { x: 0, y: 0.55, z: -0.1 }, camDist: 15,
    });
    const label = makeSign(['Victory', 'Coaster!'], { accent: '#f2c12e', bg: '#3a1050' });
    label.position.set(CX - 32, Y, CZ + 48);
    group.add(label);
  }

  // --- SPINNING TEA CUPS (southwest plaza) ----------------------------------
  {
    const tx = CX - 18, tz = CZ - 22;
    const base = new THREE.Group();
    base.position.set(tx, Y, tz);
    group.add(base);
    base.add(staticMesh([
      { geo: CYL(9.5, 0.5, 18), color: MINT, y: 0.25 },
      { geo: CYL(0.4, 1.2, 10), color: GOLD, y: 0.9 },
    ]));
    const platter = new THREE.Group();
    platter.position.y = 0.55;
    base.add(platter);
    platter.add(staticMesh([
      { geo: CYL(8.8, 0.25, 18), color: CREAM, y: 0 },
    ]));
    const cups = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cup = new THREE.Group();
      cup.position.set(Math.cos(a) * 5.5, 0.4, Math.sin(a) * 5.5);
      const col = FLAG_COLS[i % FLAG_COLS.length];
      cup.add(staticMesh([
        { geo: CYL(1.3, 1.1, 12), color: col, y: 0.55 },
        { geo: CYL(1.45, 0.2, 12), color: WHITE, y: 1.15 },
        { geo: B(0.25, 0.9, 0.7), color: GOLD, x: 1.4, y: 0.7 }, // handle
        { geo: B(1.0, 0.15, 1.0), color: DARK, y: 0.35 }, // seat pad
      ]));
      platter.add(cup);
      cups.push({ g: cup, spin: 0.8 + (i % 3) * 0.35 });
    }
    updaters.push((dt) => {
      platter.rotation.y += 0.7 * dt;
      for (const c of cups) c.g.rotation.y += c.spin * dt;
    });
    rides.push({
      name: 'Victory Tea Cups', emoji: '🍵',
      board: { x: tx, z: tz + 11 },
      mounts: cups.map((c) => c.g), seat: { x: 0, y: 0.7, z: 0 }, camDist: 12,
    });
    const label = makeSign(['Spinning', 'Tea Cups'], { accent: '#5eead4', bg: '#14302c' });
    label.position.set(tx - 12, Y, tz);
    group.add(label);
  }

  // --- Drop tower (visual + boardable cabin) --------------------------------
  {
    const dx = CX + 40, dz = CZ - 20;
    const tower = new THREE.Group();
    tower.position.set(dx, Y, dz);
    group.add(tower);
    tower.add(staticMesh([
      { geo: B(3.2, 28, 3.2), color: STEEL, y: 14 },
      { geo: B(4.0, 1.2, 4.0), color: PINK, y: 28.5 },
      { geo: B(5.5, 0.8, 5.5), color: GOLD, y: 0.4 },
      { geo: B(0.3, 28, 0.3), color: PURPLE, x: 1.8, y: 14 },
      { geo: B(0.3, 28, 0.3), color: PURPLE, x: -1.8, y: 14 },
    ]));
    const cabin = new THREE.Group();
    cabin.position.set(0, 2.5, 2.2);
    cabin.add(staticMesh([
      { geo: B(3.6, 2.0, 2.4), color: SKY, y: 1.0 },
      { geo: B(3.8, 0.3, 2.6), color: GOLD, y: 2.15 },
      { geo: B(3.4, 0.8, 0.15), color: DARK, y: 1.3, z: 1.25 },
      { geo: B(0.8, 0.5, 0.8), color: WHITE, x: -1.0, y: 0.6, z: 0.2 },
      { geo: B(0.8, 0.5, 0.8), color: WHITE, x: 1.0, y: 0.6, z: 0.2 },
    ]));
    tower.add(cabin);
    const drop = { y: 2.5, v: 0, phase: 'up', t: 0 };
    updaters.push((dt) => {
      drop.t += dt;
      if (drop.phase === 'up') {
        drop.y += 4.5 * dt;
        if (drop.y > 22) { drop.y = 22; drop.phase = 'hold'; drop.t = 0; }
      } else if (drop.phase === 'hold') {
        if (drop.t > 1.4) { drop.phase = 'down'; drop.v = 0; }
      } else {
        drop.v += 28 * dt;
        drop.y -= drop.v * dt;
        if (drop.y < 2.5) { drop.y = 2.5; drop.phase = 'up'; drop.v = 0; }
      }
      cabin.position.y = drop.y;
    });
    rides.push({
      name: 'Hadley Drop Tower', emoji: '🗼',
      board: { x: dx, z: dz + 6 },
      mounts: [cabin], seat: { x: 0, y: 0.9, z: 0.1 }, camDist: 18,
    });
    const label = makeSign(['Hadley', 'Drop Tower'], { accent: '#7dd3fc' });
    label.position.set(dx + 10, Y, dz);
    group.add(label);
  }

  // --- snack / gift booths --------------------------------------------------
  const booths = [
    [CX + 8, CZ - 35, PINK, 'Candy'],
    [CX - 8, CZ - 35, MINT, 'Ice Cream'],
    [CX + 30, CZ + 5, GOLD, 'Gifts'],
    [CX - 45, CZ - 15, PURPLE, 'Popcorn'],
  ];
  for (const [bx, bz, col] of booths) {
    group.add(staticMesh([
      { geo: B(4.2, 2.8, 3.4), color: CREAM, x: bx, y: Y + 1.4, z: bz },
      { geo: B(4.8, 0.35, 3.8), color: col, x: bx, y: Y + 2.95, z: bz },
      { geo: B(3.2, 1.0, 0.15), color: DARK, x: bx, y: Y + 1.7, z: bz + 1.75 },
      { geo: B(5.0, 0.7, 0.4), color: col, x: bx, y: Y + 2.5, z: bz + 1.9, rx: 0.45 },
    ]));
    for (let i = 0; i < 5; i++) {
      group.add(staticMesh([{
        geo: B(0.85, 0.55, 0.3),
        color: i % 2 ? WHITE : col,
        x: bx - 1.7 + i * 0.85, y: Y + 2.55, z: bz + 2.0, rx: 0.5,
      }]));
    }
  }

  // --- fountain centerpiece -------------------------------------------------
  {
    const fountain = new THREE.Group();
    fountain.position.set(CX, Y, CZ);
    group.add(fountain);
    fountain.add(staticMesh([
      { geo: CYL(5.5, 0.7, 16), color: STEEL, y: 0.35 },
      { geo: CYL(3.5, 0.5, 14), color: SKY, y: 0.9 },
      { geo: CYL(0.5, 3.5, 10), color: GOLD, y: 2.5 },
      { geo: CONE(1.4, 1.2, 10), color: PINK, y: 4.5 },
    ]));
    const jets = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const j = new THREE.Mesh(
        CYL(0.12, 1.2, 6),
        new THREE.MeshLambertMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7, flatShading: true }),
      );
      j.position.set(Math.cos(a) * 2.2, 1.5, Math.sin(a) * 2.2);
      fountain.add(j);
      jets.push({ m: j, ph: i * 1.1 });
    }
    updaters.push((dt, t) => {
      for (const j of jets) {
        j.m.scale.y = 0.7 + 0.5 * Math.sin(t * 3 + j.ph);
        j.m.position.y = 1.2 + j.m.scale.y * 0.5;
      }
    });
  }

  // --- balloons on poles ----------------------------------------------------
  const bMats = FLAG_COLS.slice(0, 6).map((c) =>
    new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, flatShading: true }));
  const bSpots = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    bSpots.push([CX + Math.cos(a) * 55, CZ + Math.sin(a) * 48]);
  }
  const poleParts = [];
  bSpots.forEach(([bx, bz], i) => {
    poleParts.push({ geo: B(0.14, 5.0, 0.14), color: STEEL, x: bx, y: Y + 2.3, z: bz });
    const bm = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), bMats[i % 6]);
    bm.position.set(bx, Y + 5.2, bz);
    group.add(bm);
    balloons.push({ m: bm, base: Y + 5.2, ph: i * 0.7 });
  });
  group.add(staticMesh(poleParts));

  // --- perimeter fence posts + bunting ---
  const fence = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = CX + Math.cos(a) * 68;
    const pz = CZ + Math.sin(a) * 58;
    fence.push({ geo: B(0.2, 1.6, 0.2), color: GOLD, x: px, y: Y + 0.8, z: pz });
    fence.push({
      geo: B(2.2, 0.5, 0.08), color: FLAG_COLS[i % FLAG_COLS.length],
      x: px + Math.cos(a + 0.08) * 1.1, y: Y + 1.5, z: pz + Math.sin(a + 0.08) * 1.1,
      ry: -a,
    });
  }
  group.add(staticMesh(fence));

  // welcome plaque near entrance
  const welcome = makeSign(['Hadley · Ella · Victory', 'Theme Park', 'Ride everything!'], {
    accent: '#ff6fb5', size: 30,
  });
  welcome.position.set(CX + 14, Y, CZ - 48);
  welcome.rotation.y = -0.35;
  group.add(welcome);

  let t = 0;
  function update(dt) {
    t += dt;
    const d = Math.min(dt, 0.1);
    for (const u of updaters) u(d, t);
    for (const bl of balloons) {
      bl.m.position.y = bl.base + Math.sin(t * 1.7 + bl.ph) * 0.4;
    }
  }

  return {
    update,
    rides,
    places: [{ name: 'Hadley Ella Victory Park', x: CX, z: CZ, kind: 'attraction' }],
    unlockZones: [{
      id: 'hadley',
      x: CX, z: CZ, r: 90,
      defId: 'hadley',
      toast: '🎉 Welcome to Hadley Ella Victory Park — Victory Express unlocked!',
    }],
    center: { x: CX, z: CZ },
  };
}
