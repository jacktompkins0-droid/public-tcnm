// bulletlounge.js — the Lone Star Bullet Express waiting lounge.
//
// When you board a bullet train you don't drive it: you step into this hidden
// high-speed lounge (parked far off the map). Pick a station, the scenery
// blurs past for ~20 seconds, then you're dropped at your destination and the
// train vanishes from the rails.
//
// Pattern mirrors sleeperberth.js: separate room + cam anchor + scrolling window.
import * as THREE from 'three';
import { clamp } from './util.js';

const HIDDEN = new THREE.Vector3(22000, 0, 22000);
const TRIP_SEC = 20;

const lit = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
const flat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...opts });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function meshAt(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function buildBulletLounge(scene) {
  const group = new THREE.Group();
  group.position.copy(HIDDEN);
  scene.add(group);

  // ----- sleek modern coach interior (silver / blue / white) -----
  const W = 1.7, LEN = 4.2, H = 2.55;
  const WALL = lit(0xe8eef4);
  const ACCENT = lit(0x1f5fd6);
  const FLOOR = lit(0x2a3340);
  const CEIL = lit(0xd4dbe6);
  const SEAT = lit(0x1a3a6e);
  const SEAT_CUSH = lit(0x2a5a9e);
  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    group.add(m); return m;
  };

  add(box(2 * W, 0.08, 2 * LEN), FLOOR, 0, 0, 0);
  add(box(2 * W, 0.08, 2 * LEN), CEIL, 0, H, 0);
  add(box(0.1, H, 2 * LEN), WALL, -W, H / 2, 0);          // aisle wall
  add(box(2 * W, H, 0.1), WALL, 0, H / 2, -LEN);           // rear
  add(box(2 * W, H, 0.1), WALL, 0, H / 2, LEN);            // front
  // blue stripe along floor
  add(box(2 * W - 0.2, 0.06, 0.12), ACCENT, 0, 0.06, -LEN + 0.2);
  add(box(2 * W - 0.2, 0.06, 0.12), ACCENT, 0, 0.06, LEN - 0.2);

  // window wall on +X (big panoramic glass)
  add(box(0.1, 0.55, 2 * LEN), WALL, W, 0.28, 0);          // sill
  add(box(0.1, 0.45, 2 * LEN), WALL, W, 2.35, 0);          // header
  add(box(0.1, 1.55, 0.4), WALL, W, 1.25, LEN - 0.2);
  add(box(0.1, 1.55, 0.4), WALL, W, 1.25, -LEN + 0.2);
  add(box(0.04, 1.5, 2 * LEN - 0.9),
    new THREE.MeshLambertMaterial({ color: 0x9fd8f0, transparent: true, opacity: 0.12 }),
    W - 0.03, 1.25, 0);

  // luggage rack
  add(box(0.55, 0.06, 2 * LEN - 0.6), lit(0xaeb6c0), -0.55, 2.15, 0);
  add(box(0.06, 0.35, 2 * LEN - 0.6), lit(0x8a929c), -0.3, 2.0, 0);

  // pairs of seats facing the window (+X), down the car
  for (let i = 0; i < 5; i++) {
    const z = -LEN + 1.1 + i * 1.45;
    // seat base + back
    add(box(0.85, 0.45, 0.7), SEAT, 0.55, 0.4, z);
    add(box(0.85, 0.7, 0.18), SEAT, 0.55, 0.9, z - 0.28);
    add(box(0.8, 0.12, 0.6), SEAT_CUSH, 0.55, 0.64, z);
    // armrests
    add(box(0.1, 0.35, 0.55), lit(0x1a2a40), 0.15, 0.55, z);
    add(box(0.1, 0.35, 0.55), lit(0x1a2a40), 0.95, 0.55, z);
  }

  // center aisle runner
  add(box(0.7, 0.03, 2 * LEN - 0.4), lit(0x3a4a5c), -0.55, 0.05, 0);

  // door at front (fake)
  add(box(1.1, 2.0, 0.08), lit(0xc9d0d8), -0.3, 1.05, LEN - 0.06);
  add(box(0.35, 0.5, 0.05), lit(0x7ec8e8), -0.3, 1.3, LEN - 0.02);

  // ceiling LEDs
  for (let i = 0; i < 6; i++) {
    const z = -LEN + 0.8 + i * 1.3;
    add(box(0.9, 0.06, 0.25),
      new THREE.MeshLambertMaterial({ color: 0xf0f6ff, emissive: 0xa8c8ff, emissiveIntensity: 0.7 }),
      0, H - 0.06, z);
  }

  // room light
  const lamp = new THREE.PointLight(0xd0e4ff, 1.15, 14, 2);
  lamp.position.set(0, H - 0.3, 0);
  group.add(lamp);

  // ----- destination / trip display (front of car) -----
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 240;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  const screen = new THREE.Mesh(box(2.4, 0.9, 0.05),
    new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0.2, 2.15, LEN - 0.12);
  group.add(screen);

  // ----- window scenery (scrolls during the trip) -----
  const ZH = 50;
  add(box(0.1, 50, 2 * ZH + 24), flat(0x7eb8e0), 55, 12, 0); // sky
  const ground = new THREE.Mesh(box(120, 0.1, 2 * ZH + 24), flat(0xb8a06a));
  ground.position.set(28, -0.2, 0);
  group.add(ground);

  const layers = [];
  const makeLayer = (count, factor, build) => {
    const els = [];
    for (let i = 0; i < count; i++) {
      const z = -ZH + (i + 0.5) * (2 * ZH / count);
      const el = build(i);
      el.position.z = z;
      group.add(el);
      els.push(el);
    }
    layers.push({ els, factor });
  };
  makeLayer(8, 0.12, (i) => {
    const g = new THREE.Group();
    const h = 7 + (i % 3) * 3, w = 8 + (i % 2) * 3;
    g.add(meshAt(box(w, h, w * 0.7), flat(i % 2 ? 0xa86840 : 0x8c5a38), 0, h / 2, 0));
    g.position.x = 48;
    return g;
  });
  makeLayer(12, 0.4, (i) => {
    const h = 2.5 + (i % 4) * 1.2;
    const m = meshAt(box(7, h, 5), flat(i % 2 ? 0x6a8a4a : 0x8a9a55), 0, h / 2, 0);
    m.position.x = 22;
    return m;
  });
  makeLayer(24, 1.0, (i) => {
    const g = new THREE.Group();
    if (i % 2 === 0) {
      g.add(meshAt(box(0.2, 4.5, 0.2), flat(0x5a4a30), 0, 2.25, 0));
      g.add(meshAt(box(0.15, 0.15, 1.4), flat(0x4a3a28), 0, 4.2, 0));
    } else {
      g.add(meshAt(box(1.2, 1.8, 1.2), flat(0x6a7a8a), 0, 0.9, 0));
      g.add(meshAt(box(1.4, 0.3, 1.4), flat(0x8a9aaa), 0, 1.9, 0));
    }
    g.position.x = 5.5;
    return g;
  });

  // cam: standing in the aisle looking toward seats / window
  const camAnchor = new THREE.Object3D();
  camAnchor.position.set(-0.4, 1.55, 0.2);
  group.add(camAnchor);
  const eyeOffset = new THREE.Vector3(0, 0, 0);
  group.updateMatrixWorld(true);

  // ----- trip state -----
  let phase = 'idle'; // idle | choose | travel | done
  let dest = null;
  let tripT = 0;
  let speedFeel = 0; // scenery scroll rate

  function drawScreen() {
    const W2 = canvas.width, H2 = canvas.height;
    ctx.fillStyle = '#0a1428';
    ctx.fillRect(0, 0, W2, H2);
    // header bar
    ctx.fillStyle = '#1f5fd6';
    ctx.fillRect(0, 0, W2, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚄  LONE STAR BULLET EXPRESS', 16, 20);

    if (phase === 'choose' || phase === 'idle') {
      ctx.fillStyle = '#9fd8f0';
      ctx.font = '18px "Segoe UI", sans-serif';
      ctx.fillText('Welcome aboard', 16, 70);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px "Segoe UI", sans-serif';
      ctx.fillText('Where would you like to go?', 16, 110);
      ctx.fillStyle = '#c9d6ea';
      ctx.font = '16px "Segoe UI", sans-serif';
      ctx.fillText('Pick a station on the screen · trip ~20 seconds', 16, 150);
      ctx.fillStyle = '#f2c12e';
      ctx.font = '15px "Segoe UI", sans-serif';
      ctx.fillText('Sit back — doors will close automatically', 16, 185);
    } else if (phase === 'travel' && dest) {
      const pct = clamp(tripT / TRIP_SEC, 0, 1);
      const left = Math.max(0, Math.ceil(TRIP_SEC - tripT));
      ctx.fillStyle = '#9fd8f0';
      ctx.font = '16px "Segoe UI", sans-serif';
      ctx.fillText('NOW TRAVELING TO', 16, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px "Segoe UI", sans-serif';
      ctx.fillText(dest.name.toUpperCase().slice(0, 22), 16, 105);
      if (dest.state) {
        ctx.fillStyle = '#f2c12e';
        ctx.font = '18px "Segoe UI", sans-serif';
        ctx.fillText(dest.state, 16, 138);
      }
      // progress bar
      ctx.fillStyle = '#1a2a44';
      ctx.fillRect(16, 165, W2 - 32, 28);
      ctx.fillStyle = '#3de0ff';
      ctx.fillRect(16, 165, (W2 - 32) * pct, 28);
      ctx.fillStyle = '#0a1428';
      ctx.font = 'bold 16px "Segoe UI", sans-serif';
      ctx.fillText(`${Math.round(pct * 100)}%  ·  ${left}s remaining  ·  ${Math.round(180 + pct * 120)} mph`, 28, 180);
    } else if (phase === 'done' && dest) {
      ctx.fillStyle = '#7fe39a';
      ctx.font = 'bold 28px "Segoe UI", sans-serif';
      ctx.fillText('NOW ARRIVING', 16, 90);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px "Segoe UI", sans-serif';
      ctx.fillText(dest.name.toUpperCase().slice(0, 22), 16, 140);
      ctx.fillStyle = '#c9d6ea';
      ctx.font = '18px "Segoe UI", sans-serif';
      ctx.fillText('Doors opening…', 16, 180);
    }
    tex.needsUpdate = true;
  }
  drawScreen();

  return {
    group,
    TRIP_SEC,
    cabInfo: () => ({ group: camAnchor, offset: eyeOffset }),
    defaultYaw: Math.PI * 0.35, // look toward seats / window
    defaultPitch: 0.05,
    getPhase: () => phase,
    getDest: () => dest,

    /** Call when the player first boards — waiting for a destination pick. */
    openForChoose() {
      phase = 'choose';
      dest = null;
      tripT = 0;
      speedFeel = 0;
      drawScreen();
    },

    /** Start the ~20s trip to a station { name, state?, x, z }. */
    startTrip(station) {
      dest = station;
      phase = 'travel';
      tripT = 0;
      speedFeel = 0;
      drawScreen();
    },

    cancel() {
      phase = 'idle';
      dest = null;
      tripT = 0;
      speedFeel = 0;
      drawScreen();
    },

    /**
     * @returns {'travel'|'arrive'|null}  'arrive' once when the trip finishes
     */
    update(dt) {
      if (phase === 'travel') {
        tripT += dt;
        // ease up to high-speed scenery, ease down near arrival
        const p = clamp(tripT / TRIP_SEC, 0, 1);
        const ramp = p < 0.15 ? p / 0.15 : (p > 0.85 ? (1 - p) / 0.15 : 1);
        speedFeel = 55 * ramp;
        // scroll scenery
        const span = 2 * ZH;
        for (const layer of layers) {
          const dz = -speedFeel * layer.factor * dt;
          for (const el of layer.els) {
            let z = el.position.z + dz;
            if (z > ZH) z -= span; else if (z < -ZH) z += span;
            el.position.z = z;
          }
        }
        if (Math.floor(tripT * 4) !== Math.floor((tripT - dt) * 4)) drawScreen();
        if (tripT >= TRIP_SEC) {
          phase = 'done';
          drawScreen();
          return 'arrive';
        }
        return 'travel';
      }
      return null;
    },
  };
}
