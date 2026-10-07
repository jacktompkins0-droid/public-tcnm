// gamehideout.js — JACK'S GAME HIDEOUT: a secret neon clubhouse with three real
// playable mini-games (Pac-Man, Tetris, Flappy Bird). Walk up to a cabinet and press E.
//
// Chunky low-poly merged vertex-color meshes (PART_MAT), walkable floor, neon
// signs that pulse in update(). Mini-games are self-contained 2D pop-up overlays
// (same idea as the Aspen lodge Pac-Man / bowling cabinets).
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo } from './shapes.js';
import { createArcade as createPacman } from './aspenmansion.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const CONE = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s);

// --- palette ----------------------------------------------------------------
const CONCRETE = 0x5a5e66, CONCRETE_D = 0x3e4248, DECK = 0x2a2d36;
const STEEL = 0x2b2f34, STEEL_L = 0x565d65, BLACK = 0x12141a, WHITE = 0xf0f0ea;
const NEON_P = 0xff4fd8, NEON_C = 0x4ff0ff, NEON_Y = 0xffe14a, NEON_G = 0x5dff8a;
const RED = 0xd83b2e, BLUE = 0x2e6fd8, PURPLE = 0x8a4bd6, ORANGE = 0xe07a2e;
const CARPET = 0x1a1430, BEAN = 0x3d6bff, COUCH = 0x4a2040, PINE = 0x2f6b3a;

const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0x9ad8f0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
});

// secret pad in the hills east of the drive-in / south of the candy belt
const CX = 780, CZ = -420;

export function buildGameHideout(scene) {
  let maxH = -Infinity, minH = Infinity;
  for (let ix = -22; ix <= 22; ix += 6)
    for (let iz = -18; iz <= 18; iz += 6) {
      const h = heightAt(CX + ix, CZ + iz);
      if (h > maxH) maxH = h;
      if (h < minH) minH = h;
    }
  const FY = maxH + 1.2;            // floor height (raised pad)
  const WH = 4.6;                   // wall height
  const RY = FY + WH;               // roof / ceiling
  const baseBottom = Math.min(minH, FY) - 4;

  const anim = { beacons: [], neon: [], screens: [], T: 0 };
  const pacmanPoint = { x: CX, z: CZ };
  const tetrisPoint = { x: CX, z: CZ };
  const flappyPoint = { x: CX, z: CZ };

  function M(parts, mat = PART_MAT) {
    const m = new THREE.Mesh(mergeParts(parts), mat);
    m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  }
  function G(parts) {
    const m = new THREE.Mesh(mergeParts(parts), GLOW_MAT);
    scene.add(m); return m;
  }
  function tile(x, z, w, d, color, y = FY + 0.03) {
    M([{ geo: BX(w, 0.06, d), color, x, y, z }]);
  }
  function wall(x0, z0, x1, z1, h, opt = {}) {
    const T = opt.t || 0.34, baseY = opt.baseY != null ? opt.baseY : FY;
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const mx0 = (x0 + x1) / 2, mz0 = (z0 + z1) / 2;
    const gap = opt.gap || 0, gc = opt.gapAt || 0;
    const segs = [];
    if (gap > 0) {
      const half = len / 2, a1 = gc - gap / 2, b0 = gc + gap / 2;
      if (a1 > -half) segs.push([(-half + a1) / 2, a1 + half]);
      if (b0 < half) segs.push([(b0 + half) / 2, half - b0]);
    } else segs.push([0, len]);
    for (const [off, sl] of segs) {
      const mx = horiz ? mx0 + off : mx0, mz = horiz ? mz0 : mz0 + off;
      const gw = horiz ? sl : T, gd = horiz ? T : sl;
      if (opt.glass) {
        const m = new THREE.Mesh(BX(gw, h, gd), GLASS_MAT);
        m.position.set(mx, baseY + h / 2, mz); m.receiveShadow = true; scene.add(m);
      } else {
        M([{ geo: BX(gw, h, gd), color: opt.color != null ? opt.color : CONCRETE, x: mx, y: baseY + h / 2, z: mz }]);
      }
      if (!opt.noBlock) addBlocker(mx, mz, 0, gw / 2, gd / 2, baseY + h);
    }
  }
  function nameSign(text, x, y, z, w = 8, h = 1.6, opts = {}) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = opts.bg || '#12081c';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = opts.border || '#ff4fd8';
    g.lineWidth = 10; g.strokeRect(8, 8, 496, 112);
    g.fillStyle = opts.color || '#4ff0ff';
    g.font = `bold ${opts.fontSize || 52}px system-ui,Segoe UI,sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 68);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(BX(w, h, 0.12), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(x, y, z); scene.add(m);
    return m;
  }
  function neonStrip(x, y, z, w, d, color) {
    const m = G([{ geo: BX(w, 0.12, d), color, x, y, z }]);
    anim.neon.push({ m, color, ph: Math.random() * 6 });
    return m;
  }

  // =========================================================================
  // 1. PAD + HILL BUNKER SHELL
  // =========================================================================
  const plinthH = FY - baseBottom;
  M([
    { geo: taperBoxGeo(40, 32, 44, 36, plinthH), color: CONCRETE_D, x: CX, y: baseBottom + plinthH / 2, z: CZ },
    { geo: BX(36, 0.4, 28), color: DECK, x: CX, y: FY - 0.15, z: CZ },
  ]);
  addWalkable(CX, CZ, 0, 17, 13, FY);
  tile(CX, CZ, 34, 26, CARPET, FY + 0.04);

  // rock / dirt berm behind the bunker so it feels hidden
  {
    const berm = [];
    for (const [ox, oz, r, h] of [
      [-18, -16, 6, 5], [0, -18, 8, 6.5], [18, -16, 6, 5],
      [-20, 0, 4, 3.5], [20, 0, 4, 3.5], [-12, 14, 3.5, 2.8], [12, 14, 3.5, 2.8],
    ]) {
      const x = CX + ox, z = CZ + oz, g = heightAt(x, z);
      berm.push({ geo: CONE(r, h, 7), color: 0x6a6558, x, y: Math.max(g, FY - 1) + h * 0.35, z });
      berm.push({ geo: CONE(r * 0.7, h * 0.55, 7), color: PINE, x, y: Math.max(g, FY - 1) + h * 0.7, z });
    }
    M(berm);
  }

  // pines around the pad
  {
    const trees = [];
    for (const [ox, oz] of [
      [-28, -10], [-26, 8], [-22, 18], [26, -12], [28, 6], [24, 18],
      [-10, -24], [8, -26], [0, 24], [-30, -2], [30, -4],
    ]) {
      const x = CX + ox, z = CZ + oz, g = heightAt(x, z);
      trees.push({ geo: CYL(0.28, 0.36, 2.0, 6), color: 0x5a3a22, x, y: g + 1.0, z });
      trees.push({ geo: CONE(1.7, 4.2, 7), color: 0x2f6b3a, x, y: g + 3.4, z });
      trees.push({ geo: CONE(1.2, 2.8, 7), color: 0x3c7a48, x, y: g + 5.0, z });
    }
    M(trees);
  }

  // =========================================================================
  // 2. BUILDING — open clubhouse with doorway on the south face
  // =========================================================================
  const X0 = CX - 14, X1 = CX + 14;
  const Z0 = CZ - 11, Z1 = CZ + 11;

  wall(X0, Z0, X1, Z0, WH, { color: CONCRETE });                 // north (back)
  wall(X0, Z0, X0, Z1, WH, { color: CONCRETE });                 // west
  wall(X1, Z0, X1, Z1, WH, { color: CONCRETE });                 // east
  wall(X0, Z1, X1, Z1, WH, { color: CONCRETE, gap: 4.2, gapAt: 0 }); // south door

  // flat roof + neon edge
  M([
    { geo: BX(X1 - X0 + 1.2, 0.35, Z1 - Z0 + 1.2), color: STEEL, x: CX, y: RY + 0.1, z: CZ },
    { geo: BX(X1 - X0 + 1.6, 0.2, 0.5), color: STEEL_L, x: CX, y: RY + 0.35, z: Z1 + 0.2 },
  ]);
  neonStrip(CX, RY + 0.45, Z1 + 0.35, 26, 0.25, NEON_P);
  neonStrip(CX, RY + 0.45, Z0 - 0.35, 26, 0.25, NEON_C);
  neonStrip(X0 - 0.35, RY + 0.45, CZ, 0.25, 20, NEON_Y);
  neonStrip(X1 + 0.35, RY + 0.45, CZ, 0.25, 20, NEON_G);

  // entry canopy + main sign
  M([
    { geo: BX(6.5, 0.25, 2.8), color: STEEL, x: CX, y: FY + 3.6, z: Z1 + 1.5 },
    { geo: BX(0.28, 3.5, 0.28), color: STEEL_L, x: CX - 2.8, y: FY + 1.75, z: Z1 + 2.4 },
    { geo: BX(0.28, 3.5, 0.28), color: STEEL_L, x: CX + 2.8, y: FY + 1.75, z: Z1 + 2.4 },
  ]);
  nameSign("JACK'S GAME HIDEOUT", CX, FY + 4.5, Z1 + 0.4, 14, 1.8, {
    bg: '#0a0614', border: '#ff4fd8', color: '#4ff0ff', fontSize: 40,
  });
  G([
    { geo: new THREE.SphereGeometry(0.22, 8, 6), color: NEON_P, x: CX - 2.8, y: FY + 3.55, z: Z1 + 2.4 },
    { geo: new THREE.SphereGeometry(0.22, 8, 6), color: NEON_C, x: CX + 2.8, y: FY + 3.55, z: Z1 + 2.4 },
  ]);

  // interior ceiling glow bars
  G([
    { geo: BX(24, 0.08, 0.35), color: NEON_C, x: CX, y: RY - 0.3, z: CZ - 4 },
    { geo: BX(24, 0.08, 0.35), color: NEON_P, x: CX, y: RY - 0.3, z: CZ + 4 },
  ]);

  // =========================================================================
  // 3. LOUNGE DECOR — couch, beanbags, snack bar, TV wall
  // =========================================================================
  M([
    // long couch facing the cabinets
    { geo: BX(6.5, 0.7, 1.8), color: COUCH, x: CX, y: FY + 0.4, z: CZ + 5.5 },
    { geo: BX(6.5, 0.9, 0.45), color: 0x5a2850, x: CX, y: FY + 1.0, z: CZ + 6.2 },
    // coffee table
    { geo: BX(3.2, 0.35, 1.4), color: STEEL_L, x: CX, y: FY + 0.35, z: CZ + 3.4 },
    // snack bar (west)
    { geo: BX(4.2, 1.1, 1.6), color: 0x3a3048, x: CX - 9, y: FY + 0.55, z: CZ + 2 },
    { geo: BX(4.4, 0.15, 1.8), color: STEEL_L, x: CX - 9, y: FY + 1.15, z: CZ + 2 },
    // soda fridge
    { geo: BX(1.4, 2.2, 1.2), color: WHITE, x: CX - 9, y: FY + 1.15, z: CZ - 1.2 },
    { geo: BX(1.1, 1.6, 0.12), color: 0x59f0ff, x: CX - 9, y: FY + 1.25, z: CZ - 0.55 },
  ]);
  // beanbags
  for (const [ox, oz, col] of [[-5, 6.5, BEAN], [5, 6.5, 0xff6a3d], [-6.5, 3.5, 0x5dff8a]]) {
    M([{ geo: new THREE.SphereGeometry(0.85, 10, 8), color: col, x: CX + ox, y: FY + 0.55, z: CZ + oz }]);
  }
  nameSign('SNACKS', CX - 9, FY + 2.0, CZ + 2.9, 3.2, 0.7, {
    bg: '#1a1028', border: '#ffe14a', color: '#ffe14a', fontSize: 48,
  });

  // giant "NOW PLAYING" wall screen (own material so color pulse is safe)
  {
    const sx = CX + 9, sz = CZ + 2;
    M([
      { geo: BX(0.4, 3.2, 5.2), color: BLACK, x: sx, y: FY + 1.8, z: sz },
      { geo: BX(1.6, 0.5, 1.6), color: STEEL, x: sx, y: FY + 0.35, z: sz },
    ]);
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x4ff0ff });
    const screen = new THREE.Mesh(BX(0.12, 2.6, 4.4), screenMat);
    screen.position.set(sx - 0.28, FY + 1.9, sz);
    scene.add(screen);
    anim.screens.push({ m: screen, ph: 0 });
    nameSign('NOW PLAYING', sx - 0.5, FY + 3.6, sz, 4.5, 0.7, {
      bg: '#080812', border: '#4ff0ff', color: '#ff4fd8', fontSize: 42,
    });
  }

  // =========================================================================
  // 4. ARCADE CABINETS — Tetris (left) + Flappy Bird (right)
  // =========================================================================
  function buildCabinet(x, z, bodyCol, screenCol, label, labelCol) {
    M([
      { geo: BX(2.0, 2.8, 1.6), color: bodyCol, x, y: FY + 1.4, z },
      { geo: BX(1.8, 1.05, 0.35), color: BLACK, x, y: FY + 2.15, z: z + 0.85, rx: -0.42 },
      { geo: BX(1.9, 0.35, 1.0), color: STEEL_L, x, y: FY + 1.0, z: z + 0.55 }, // control deck
      { geo: CYL(0.12, 0.12, 0.2, 8), color: RED, x: x - 0.35, y: FY + 1.22, z: z + 0.7 },
      { geo: CYL(0.12, 0.12, 0.2, 8), color: BLUE, x: x + 0.35, y: FY + 1.22, z: z + 0.7 },
    ]);
    G([{ geo: BX(1.55, 0.9, 0.1), color: screenCol, x, y: FY + 2.18, z: z + 0.98, rx: -0.42 }]);
    nameSign(label, x, FY + 3.15, z + 0.15, 3.6, 0.75, {
      bg: '#0a0614', border: labelCol, color: labelCol, fontSize: 48,
    });
    addBlocker(x, z, 0, 1.05, 0.9, FY + 2.4);
    return { x, z: z + 1.9 };
  }

  {
    const tz = CZ - 6.5;
    // three real playables: Tetris · Pac-Man · Flappy Bird
    const t = buildCabinet(CX - 5.2, tz, 0x2a1a48, 0x7d5cff, 'TETRIS', '#b89cff');
    tetrisPoint.x = t.x; tetrisPoint.z = t.z;
    const p = buildCabinet(CX, tz, 0xffd21a, 0x1822ff, 'PAC-MAN', '#ffe14a');
    pacmanPoint.x = p.x; pacmanPoint.z = p.z;
    const f = buildCabinet(CX + 5.2, tz, 0x1a3a28, 0x7CFF9B, 'FLAPPY', '#7CFF9B');
    flappyPoint.x = f.x; flappyPoint.z = f.z;

    // side cabinets for atmosphere (not playable)
    for (const [ox, col, sc] of [[-10.2, RED, 0xffd24d], [10.2, PURPLE, 0x59f0ff]]) {
      const x = CX + ox, z = tz - 0.2;
      M([
        { geo: BX(1.5, 2.4, 1.2), color: col, x, y: FY + 1.2, z },
        { geo: BX(1.35, 0.75, 0.28), color: BLACK, x, y: FY + 1.9, z: z + 0.65, rx: -0.45 },
      ]);
      G([{ geo: BX(1.15, 0.6, 0.08), color: sc, x, y: FY + 1.92, z: z + 0.78, rx: -0.45 }]);
      addBlocker(x, z, 0, 0.8, 0.7, FY + 2.0);
    }
    nameSign('ARCADE', CX, RY - 0.7, Z0 + 0.35, 7, 1.1, {
      bg: '#100818', border: '#ffe14a', color: '#ffe14a', fontSize: 56,
    });
  }

  // floor neon chevrons pointing to the cabinets
  G([
    { geo: BX(1.2, 0.04, 0.35), color: 0x7d5cff, x: CX - 5.2, y: FY + 0.06, z: CZ - 3.2 },
    { geo: BX(1.2, 0.04, 0.35), color: NEON_Y, x: CX, y: FY + 0.06, z: CZ - 3.2 },
    { geo: BX(1.2, 0.04, 0.35), color: NEON_G, x: CX + 5.2, y: FY + 0.06, z: CZ - 3.2 },
  ]);

  // outdoor picnic bench so the pad feels lived-in
  M([
    { geo: BX(3.2, 0.15, 1.0), color: 0x8a5a34, x: CX + 10, y: FY + 0.75, z: CZ + 14 },
    { geo: BX(0.15, 0.7, 0.15), color: 0x5f3c20, x: CX + 8.7, y: FY + 0.35, z: CZ + 14 },
    { geo: BX(0.15, 0.7, 0.15), color: 0x5f3c20, x: CX + 11.3, y: FY + 0.35, z: CZ + 14 },
    { geo: BX(3.0, 0.12, 0.45), color: 0x8a5a34, x: CX + 10, y: FY + 0.45, z: CZ + 13.2 },
    { geo: BX(3.0, 0.12, 0.45), color: 0x8a5a34, x: CX + 10, y: FY + 0.45, z: CZ + 14.8 },
  ]);

  return {
    pacmanPoint,
    tetrisPoint,
    flappyPoint,
    spawn: { x: CX, z: Z1 + 4 },
    createPacman,
    createTetris,
    createFlappy,
    places: [
      { name: "Jack's Game Hideout", x: CX, z: CZ + 4, kind: 'secret' },
    ],
    update(dt) {
      anim.T += dt;
      for (const b of anim.neon) {
        const pulse = 0.55 + 0.45 * Math.sin(anim.T * 2.4 + b.ph);
        b.m.scale.set(1, 0.7 + pulse * 0.5, 1);
      }
      for (const s of anim.screens) {
        // cycle the big wall screen between neon hues without allocating
        const t = anim.T * 0.7 + s.ph;
        const r = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t));
        const g = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t + 2.1));
        const bl = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t + 4.2));
        s.m.material.color.setRGB(r, g, bl);
      }
    },
  };
}

// =============================================================================
// Mini-game overlays (capture-phase keys so the world never sees them)
// =============================================================================
function createTetris(ctx) {
  const { keys, toast } = ctx; let ov = null;
  return {
    open() { if (ov) return; if (keys) keys.clear(); ov = runTetris(() => { ov = null; }, toast); },
    close() { if (ov) ov.close(); },
  };
}
function createFlappy(ctx) {
  const { keys, toast } = ctx; let ov = null;
  return {
    open() { if (ov) return; if (keys) keys.clear(); ov = runFlappy(() => { ov = null; }, toast); },
    close() { if (ov) ov.close(); },
  };
}

const isTouchDevice = () =>
  'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1 ||
  window.location.search.includes('touch');

function makeTouchBtn(label, opts = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  const big = opts.big;
  b.style.cssText = `
    pointer-events:auto; touch-action:manipulation; -webkit-tap-highlight-color:transparent;
    user-select:none; border:2px solid rgba(255,255,255,0.45); border-radius:${big ? 18 : 14}px;
    background:${opts.accent || 'rgba(14,24,44,0.88)'}; color:${opts.color || '#fff'};
    font:800 ${big ? 22 : 18}px system-ui,Segoe UI,sans-serif;
    min-width:${big ? 120 : 64}px; min-height:${big ? 64 : 56}px; padding:0 16px;
    box-shadow:0 3px 12px rgba(0,0,0,0.4); cursor:pointer;`;
  let touched = false;
  b.addEventListener('touchstart', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    touched = true;
    if (opts.onPress) opts.onPress();
  }, { passive: false });
  b.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (touched) { touched = false; return; }
    if (opts.onPress) opts.onPress();
  });
  return b;
}

function makeOverlay(titleText, helpText) {
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(6,8,16,0.88);font-family:system-ui,Segoe UI,sans-serif;color:#eef;padding:10px;box-sizing:border-box;touch-action:none;';
  root.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const title = document.createElement('div');
  title.textContent = titleText;
  title.style.cssText = 'font-weight:800;font-size:22px;letter-spacing:2px;margin-bottom:8px;text-shadow:0 2px 8px #000';
  const info = document.createElement('div');
  info.style.cssText = 'font-size:15px;margin-bottom:10px;min-height:20px;color:#ffe79a;text-align:center;padding:0 12px';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'background:#000;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,0.6);max-width:min(92vw,420px);max-height:62vh;image-rendering:pixelated;touch-action:none;';
  const help = document.createElement('div');
  help.textContent = helpText;
  help.style.cssText = 'font-size:13px;margin-top:10px;color:#9fb0c8;text-align:center;padding:0 12px';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;margin-top:14px;pointer-events:auto;';
  root.append(title, info, canvas, help, controls);
  document.body.appendChild(root);
  document.body.classList.add('tcnm-minigame');
  if (!document.getElementById('tcnm-minigame-css')) {
    const st = document.createElement('style');
    st.id = 'tcnm-minigame-css';
    st.textContent = 'body.tcnm-minigame #touch-stick,body.tcnm-minigame #touch-buttons,body.tcnm-minigame #touch-zoom{display:none!important}';
    document.head.appendChild(st);
  }
  return {
    root, canvas, info, controls, help,
    destroy: () => { document.body.classList.remove('tcnm-minigame'); root.remove(); },
  };
}

// =============================================================================
// TETRIS — classic 10×20 stacker (keyboard + touch)
// =============================================================================
function runTetris(onClose, toast) {
  const touch = isTouchDevice();
  const ui = makeOverlay(
    'TETRIS',
    touch
      ? 'Arrows move/rotate · Soft drop ↓ · Hard drop ⤓ · Quit when done'
      : '← → move  ·  ↑ / X rotate  ·  ↓ soft drop  ·  Space hard drop  ·  Esc / E quit'
  );
  const COLS = 10, ROWS = 20, CELL = 24;
  const cv = ui.canvas; cv.width = COLS * CELL + 8; cv.height = ROWS * CELL + 8;
  const g = cv.getContext('2d');

  // shapes as 4 rotation states of [r,c] cells
  const SHAPES = {
    I: [[[1,0],[1,1],[1,2],[1,3]], [[0,2],[1,2],[2,2],[3,2]], [[2,0],[2,1],[2,2],[2,3]], [[0,1],[1,1],[2,1],[3,1]]],
    O: [[[0,1],[0,2],[1,1],[1,2]], [[0,1],[0,2],[1,1],[1,2]], [[0,1],[0,2],[1,1],[1,2]], [[0,1],[0,2],[1,1],[1,2]]],
    T: [[[0,1],[1,0],[1,1],[1,2]], [[0,1],[1,1],[1,2],[2,1]], [[1,0],[1,1],[1,2],[2,1]], [[0,1],[1,0],[1,1],[2,1]]],
    S: [[[0,1],[0,2],[1,0],[1,1]], [[0,1],[1,1],[1,2],[2,2]], [[0,1],[0,2],[1,0],[1,1]], [[0,1],[1,1],[1,2],[2,2]]],
    Z: [[[0,0],[0,1],[1,1],[1,2]], [[0,2],[1,1],[1,2],[2,1]], [[0,0],[0,1],[1,1],[1,2]], [[0,2],[1,1],[1,2],[2,1]]],
    J: [[[0,0],[1,0],[1,1],[1,2]], [[0,1],[0,2],[1,1],[2,1]], [[1,0],[1,1],[1,2],[2,2]], [[0,1],[1,1],[2,0],[2,1]]],
    L: [[[0,2],[1,0],[1,1],[1,2]], [[0,1],[1,1],[2,1],[2,2]], [[1,0],[1,1],[1,2],[2,0]], [[0,0],[0,1],[1,1],[2,1]]],
  };
  const COLORS = {
    I: '#4ff0ff', O: '#ffe14a', T: '#c06bff', S: '#5dff8a',
    Z: '#ff5a6a', J: '#4a7dff', L: '#ff9a3c',
  };
  const BAG = Object.keys(SHAPES);

  const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  let piece = null, nextType = null, score = 0, lines = 0, level = 1;
  let over = false, dropAcc = 0, dropMs = 700;
  let bag = [];

  function pullType() {
    if (!bag.length) bag = BAG.slice().sort(() => Math.random() - 0.5);
    return bag.pop();
  }
  function spawn() {
    const type = nextType || pullType();
    nextType = pullType();
    piece = { type, rot: 0, r: 0, c: 3 };
    if (!fits(piece)) { over = true; piece = null; }
  }
  function cells(p) {
    return SHAPES[p.type][p.rot].map(([r, c]) => [p.r + r, p.c + c]);
  }
  function fits(p) {
    for (const [r, c] of cells(p)) {
      if (c < 0 || c >= COLS || r >= ROWS) return false;
      if (r >= 0 && board[r][c]) return false;
    }
    return true;
  }
  function lock() {
    for (const [r, c] of cells(piece)) {
      if (r < 0) { over = true; return; }
      board[r][c] = piece.type;
    }
    // clear lines
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every(Boolean)) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      const pts = [0, 100, 300, 500, 800];
      score += pts[cleared] * level;
      lines += cleared;
      level = 1 + Math.floor(lines / 10);
      dropMs = Math.max(120, 700 - (level - 1) * 55);
    }
    spawn();
  }
  function move(dr, dc) {
    if (!piece || over) return;
    const n = { ...piece, r: piece.r + dr, c: piece.c + dc };
    if (fits(n)) piece = n;
    else if (dr > 0) lock();
  }
  function rotate() {
    if (!piece || over) return;
    const n = { ...piece, rot: (piece.rot + 1) % 4 };
    // wall kicks
    for (const kick of [0, -1, 1, -2, 2]) {
      const t = { ...n, c: n.c + kick };
      if (fits(t)) { piece = t; return; }
    }
  }
  function hardDrop() {
    if (!piece || over) return;
    while (fits({ ...piece, r: piece.r + 1 })) piece.r++;
    score += 2;
    lock();
  }

  spawn();

  function draw() {
    g.fillStyle = '#0a0c14'; g.fillRect(0, 0, cv.width, cv.height);
    // grid
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = 4 + c * CELL, y = 4 + r * CELL;
      g.fillStyle = board[r][c] ? COLORS[board[r][c]] : '#141824';
      g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      if (board[r][c]) {
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(x + 2, y + 2, CELL - 6, 4);
      }
    }
    // ghost
    if (piece && !over) {
      let gr = piece.r;
      while (fits({ ...piece, r: gr + 1 })) gr++;
      g.globalAlpha = 0.25;
      for (const [r, c] of cells({ ...piece, r: gr })) {
        if (r < 0) continue;
        g.fillStyle = COLORS[piece.type];
        g.fillRect(4 + c * CELL + 1, 4 + r * CELL + 1, CELL - 2, CELL - 2);
      }
      g.globalAlpha = 1;
      for (const [r, c] of cells(piece)) {
        if (r < 0) continue;
        const x = 4 + c * CELL, y = 4 + r * CELL;
        g.fillStyle = COLORS[piece.type];
        g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(x + 2, y + 2, CELL - 6, 4);
      }
    }
    ui.info.textContent = `SCORE ${score}   LINES ${lines}   LV ${level}` +
      (nextType ? `   NEXT ${nextType}` : '');
    if (over) {
      g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, cv.height / 2 - 36, cv.width, 72);
      g.fillStyle = '#ff8a8a'; g.font = 'bold 28px system-ui'; g.textAlign = 'center';
      g.fillText('GAME OVER', cv.width / 2, cv.height / 2);
      g.fillStyle = '#cfe'; g.font = '14px system-ui';
      g.fillText(touch ? 'Tap Quit to leave' : 'Esc / E to leave', cv.width / 2, cv.height / 2 + 26);
      g.textAlign = 'start';
    }
  }

  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); close(); return; }
    if (over) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { move(0, -1); e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { move(0, 1); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { move(1, 0); score += 1; e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') { rotate(); e.preventDefault(); }
    else if (e.code === 'Space') { hardDrop(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKey, true);

  // touch controls
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:center;';
  row.append(
    makeTouchBtn('◀', { onPress: () => move(0, -1) }),
    makeTouchBtn('▶', { onPress: () => move(0, 1) }),
    makeTouchBtn('↻', { onPress: () => rotate() }),
    makeTouchBtn('▼', { onPress: () => { move(1, 0); score += 1; } }),
    makeTouchBtn('⤓', { onPress: () => hardDrop(), accent: 'rgba(40,80,160,0.92)' }),
  );
  if (touch) ui.controls.appendChild(row);
  ui.controls.appendChild(makeTouchBtn('✕ Quit', {
    accent: 'rgba(160,40,40,0.9)',
    onPress: () => close(),
  }));

  let raf = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!over && piece) {
      dropAcc += dt * 1000;
      if (dropAcc >= dropMs) { dropAcc = 0; move(1, 0); }
    }
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    ui.destroy();
    if (toast) toast(over ? `🧱 Tetris — ${score} pts, ${lines} lines!` : `🧱 Tetris — ${score} pts!`);
    onClose();
  }
  return { close };
}

// =============================================================================
// FLAPPY BIRD — tap / space to flap through pipes
// =============================================================================
function runFlappy(onClose, toast) {
  const touch = isTouchDevice();
  const ui = makeOverlay(
    'FLAPPY BIRD',
    touch
      ? 'Tap FLAP (or the screen) to fly · Quit when done'
      : 'Space / ↑ / W / click to flap  ·  Esc or E to quit'
  );
  const W = 360, H = 520;
  const cv = ui.canvas; cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  const GROUND = H - 70;
  const bird = { x: 90, y: H * 0.42, vy: 0, r: 14, alive: true };
  const pipes = [];
  let score = 0, best = 0, tSpawn = 0, started = false, over = false;
  try { best = parseInt(localStorage.getItem('tcnm_flappy_best') || '0', 10) || 0; } catch (_) {}

  const GRAV = 1400, FLAP = -380, PIPE_W = 52, GAP = 128, SPEED = 160;

  function reset() {
    bird.y = H * 0.42; bird.vy = 0; bird.alive = true;
    pipes.length = 0; score = 0; tSpawn = 0; started = false; over = false;
  }
  function flap() {
    if (over) { reset(); return; }
    started = true;
    if (bird.alive) bird.vy = FLAP;
  }
  function addPipe() {
    const minTop = 60, maxTop = GROUND - GAP - 60;
    const top = minTop + Math.random() * (maxTop - minTop);
    pipes.push({ x: W + 20, top, gap: GAP, scored: false });
  }

  function draw() {
    // sky
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4ec0f0'); sky.addColorStop(1, '#b8e8ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // clouds
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [cx, cy, r] of [[60, 70, 28], [200, 50, 22], [300, 90, 30]]) {
      g.beginPath(); g.arc(cx, cy, r, 0, 7); g.arc(cx + 22, cy + 4, r * 0.8, 0, 7); g.fill();
    }
    // pipes
    for (const p of pipes) {
      g.fillStyle = '#3daa3a';
      g.fillRect(p.x, 0, PIPE_W, p.top);
      g.fillRect(p.x, p.top + p.gap, PIPE_W, GROUND - (p.top + p.gap));
      g.fillStyle = '#2f8a2e';
      g.fillRect(p.x - 3, p.top - 16, PIPE_W + 6, 16);
      g.fillRect(p.x - 3, p.top + p.gap, PIPE_W + 6, 16);
      g.fillStyle = '#5dff8a';
      g.fillRect(p.x + 6, 8, 8, Math.max(0, p.top - 24));
    }
    // ground
    g.fillStyle = '#c2a15a'; g.fillRect(0, GROUND, W, H - GROUND);
    g.fillStyle = '#5a9a3a'; g.fillRect(0, GROUND, W, 14);
    // bird
    const wing = Math.sin(performance.now() / 80) * 5;
    g.save();
    g.translate(bird.x, bird.y);
    g.rotate(clamp(bird.vy / 700, -0.5, 0.7));
    g.fillStyle = '#ffe14a';
    g.beginPath(); g.ellipse(0, 0, bird.r + 2, bird.r, 0, 0, 7); g.fill();
    g.fillStyle = '#ff9a3c';
    g.beginPath(); g.ellipse(-4, wing, 8, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(6, -4, 5, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(7.5, -4, 2.2, 0, 7); g.fill();
    g.fillStyle = '#ff5a3a';
    g.beginPath(); g.moveTo(12, 0); g.lineTo(20, 3); g.lineTo(12, 6); g.closePath(); g.fill();
    g.restore();

    // score
    g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 4;
    g.font = 'bold 42px system-ui'; g.textAlign = 'center';
    g.strokeText(String(score), W / 2, 54); g.fillText(String(score), W / 2, 54);
    g.font = '14px system-ui'; g.fillStyle = '#1a3a20';
    g.fillText(`BEST ${best}`, W / 2, 78);

    if (!started && !over) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(40, H / 2 - 28, W - 80, 56);
      g.fillStyle = '#fff'; g.font = 'bold 20px system-ui';
      g.fillText(touch ? 'Tap to flap!' : 'Press Space to flap!', W / 2, H / 2 + 6);
    }
    if (over) {
      g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, H / 2 - 50, W, 100);
      g.fillStyle = '#ff8a8a'; g.font = 'bold 28px system-ui';
      g.fillText('GAME OVER', W / 2, H / 2 - 10);
      g.fillStyle = '#cfe'; g.font = '15px system-ui';
      g.fillText(`Score ${score} · Best ${best}`, W / 2, H / 2 + 18);
      g.fillText(touch ? 'Tap FLAP to retry · Quit to leave' : 'Space = retry · Esc / E = leave', W / 2, H / 2 + 40);
    }
    g.textAlign = 'start';
    ui.info.textContent = started
      ? (over ? `Final score ${score}` : `Flying… score ${score}`)
      : 'Get ready!';
  }

  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); close(); return; }
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault(); flap();
    }
  }
  window.addEventListener('keydown', onKey, true);
  const onPointer = (e) => { e.preventDefault(); flap(); };
  cv.addEventListener('pointerdown', onPointer);

  ui.controls.appendChild(makeTouchBtn('🪽 FLAP', {
    big: true, accent: 'rgba(40,120,60,0.95)',
    onPress: () => flap(),
  }));
  ui.controls.appendChild(makeTouchBtn('✕ Quit', {
    accent: 'rgba(160,40,40,0.9)',
    onPress: () => close(),
  }));

  let raf = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    if (started && bird.alive) {
      bird.vy += GRAV * dt;
      bird.y += bird.vy * dt;
      tSpawn += dt;
      if (tSpawn > 1.45) { tSpawn = 0; addPipe(); }
      for (const p of pipes) {
        p.x -= SPEED * dt;
        if (!p.scored && p.x + PIPE_W < bird.x) {
          p.scored = true; score++;
          if (score > best) {
            best = score;
            try { localStorage.setItem('tcnm_flappy_best', String(best)); } catch (_) {}
          }
        }
        // collision
        const withinX = bird.x + bird.r * 0.7 > p.x && bird.x - bird.r * 0.7 < p.x + PIPE_W;
        if (withinX) {
          const topOk = bird.y - bird.r * 0.7 > p.top;
          const botOk = bird.y + bird.r * 0.7 < p.top + p.gap;
          if (!topOk || !botOk) { bird.alive = false; over = true; }
        }
      }
      while (pipes.length && pipes[0].x < -PIPE_W - 10) pipes.shift();
      if (bird.y + bird.r > GROUND || bird.y - bird.r < 0) {
        bird.alive = false; over = true;
        bird.y = clamp(bird.y, bird.r, GROUND - bird.r);
      }
    } else if (over) {
      bird.vy += GRAV * dt * 0.5;
      bird.y = Math.min(GROUND - bird.r, bird.y + bird.vy * dt);
    }
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    cv.removeEventListener('pointerdown', onPointer);
    ui.destroy();
    if (toast) toast(`🐦 Flappy Bird — ${score} pts (best ${best})!`);
    onClose();
  }
  return { close };
}
