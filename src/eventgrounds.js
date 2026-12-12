// eventgrounds.js — dedicated seasonal festival grounds east of Bandera Junction.
// The pad is permanent; dressing (tents, stage, props, lights) swaps with the
// active event theme from events.js. When no festival is live, a quiet plaza
// with a "next event" board stays visible so the place is always findable.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { EVENT_GROUNDS, getActiveEvent, getNextEvent, formatEventRange } from './events.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 9) => new THREE.ConeGeometry(r, h, seg);

const GLOW = new THREE.MeshLambertMaterial({
  color: 0x3de0ff, emissive: 0x1a88aa, emissiveIntensity: 0.9, flatShading: true,
});
const WARM_GLOW = new THREE.MeshLambertMaterial({
  color: 0xffd98a, emissive: 0xff9a2e, emissiveIntensity: 0.85, flatShading: true,
});
const RED_GLOW = new THREE.MeshLambertMaterial({
  color: 0xff6a6a, emissive: 0xb22234, emissiveIntensity: 0.75, flatShading: true,
});

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signMaterial(lines, { bg = '#0c1428', fg = '#eaf6ff', accent = '#3de0ff', size = 42 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    g.font = `bold ${i === 0 ? size : Math.round(size * 0.62)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = i === 0 ? accent : fg;
    g.fillText(lines[i], 256, 128 + (i - (n - 1) / 2) * (size * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

function makeSignBoard(lines, opts) {
  const grp = new THREE.Group();
  grp.add(staticMesh([
    { geo: B(0.18, 3.2, 0.18), color: 0x3a342c, y: 1.6 },
    { geo: B(4.6, 2.4, 0.16), color: 0x1a2230, y: 3.5 },
  ]));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), signMaterial(lines, opts));
  face.position.set(0, 3.5, 0.1);
  grp.add(face);
  return grp;
}

// theme palettes
const THEMES = {
  future: {
    pad: 0x2a3348, tent: [0x6a3de0, 0x3de0ff, 0xa855f7], stage: 0x1a2230,
    accent: 0x3de0ff, flag: [0x3de0ff, 0xa855f7, 0xffffff],
    title: ['🚀 NOVA FUTURES', 'FESTIVAL · BANDERA'],
    sub: ['Unlock 10 trains!', 'Finish missions here'],
    bg: '#0a1020', accentHex: '#3de0ff', glow: GLOW,
  },
  summer: {
    pad: 0xc9b87a, tent: [0x36b3a8, 0xf2c12e, 0xff8c42], stage: 0xe8d9a8,
    accent: 0x36b3a8, flag: [0x36b3a8, 0xf2c12e, 0xffffff],
    title: ['☀️ SUMMER SPLASH', 'FAIRGROUNDS · BANDERA'],
    sub: ['Beach trains await!', 'Missions unlock stock'],
    bg: '#1a3a40', accentHex: '#5ee0d0', glow: WARM_GLOW,
  },
  july4: {
    pad: 0xb8b4a8, tent: [0xb22234, 0xf4f4f6, 0x3c3b6e], stage: 0x3c3b6e,
    accent: 0xb22234, flag: [0xb22234, 0xf4f4f6, 0x3c3b6e],
    title: ['🇺🇸 STARS & STRIPES', 'WEEK · BANDERA'],
    sub: ['Parade trains!', 'Complete 10 missions'],
    bg: '#1a1a3a', accentHex: '#f2c12e', glow: RED_GLOW,
  },
  minecraft: {
    pad: 0x5a8a4a, tent: [0x2ecc71, 0x8b5a2b, 0x3de0ff], stage: 0x3a5a30,
    accent: 0x2ecc71, flag: [0x2ecc71, 0x8b5a2b, 0xf2c12e],
    title: ["⛏ CRAFTER'S FESTIVAL", 'BANDERA · MINE & BUILD'],
    sub: ['Jobs → pickaxe → mine!', 'Green Mining Subway'],
    bg: '#0a1a10', accentHex: '#5ee0a0', glow: GLOW,
  },
  racing: {
    pad: 0x2a2a2e, tent: [0xdc0000, 0xf2f2f2, 0x1a1a1a], stage: 0x1a1a1a,
    accent: 0xdc0000, flag: [0xdc0000, 0xf2f2f2, 0x111111],
    title: ['🏎️ TX Speedway GRAND PRIX', 'RACE WEEK · AUSTIN'],
    sub: ['Practice to checkered flag', 'Unlock the Race Jet'],
    bg: '#140808', accentHex: '#ff2a2a', glow: RED_GLOW,
  },
  harvest: {
    pad: 0xc4a46a, tent: [0xc4682a, 0x8a3a1a, 0xf2c12e], stage: 0x6a3a22,
    accent: 0xc4682a, flag: [0xc4682a, 0xf2c12e, 0x6a3a22],
    title: ['🦃 HARVEST FAIR', 'BANDERA'],
    sub: ['Pie, pecans, family', 'Finish the missions'],
    bg: '#2a1408', accentHex: '#f2a14a', glow: WARM_GLOW,
  },
  holiday: {
    pad: 0x3a5a40, tent: [0xb22234, 0x1f6b3a, 0xf4f4f6], stage: 0x1a3a28,
    accent: 0xb22234, flag: [0xb22234, 0x1f6b3a, 0xf4f4f6],
    title: ['🎄 CHRISTMAS', 'ON THE RAILS'],
    sub: ['Cocoa trains!', 'Holly Jet awaits'],
    bg: '#0e1a12', accentHex: '#ff5a5a', glow: RED_GLOW,
  },
  winter: {
    pad: 0xd5dde6, tent: [0x9fd8f0, 0xf4f7fb, 0x3a6a9a], stage: 0x2a4a6a,
    accent: 0x3a6a9a, flag: [0x9fd8f0, 0xffffff, 0x3a6a9a],
    title: ['❄️ WINTER FAIR', 'BANDERA'],
    sub: ['Lights and cocoa', 'Warm trains'],
    bg: '#101820', accentHex: '#9fd8f0', glow: GLOW,
  },
  valentine: {
    pad: 0xf0c9d4, tent: [0xff6fb5, 0xffd0e0, 0xc8102e], stage: 0x7a2048,
    accent: 0xff6fb5, flag: [0xff6fb5, 0xffffff, 0xc8102e],
    title: ['💗 VALENTINE', 'EXPRESS'],
    sub: ['Pink trains', 'Heart Jet prize'],
    bg: '#2a1020', accentHex: '#ff8ac4', glow: WARM_GLOW,
  },
  texas: {
    pad: 0x8a9a6a, tent: [0x4a3a8a, 0x3a5dae, 0xf4f4f6], stage: 0x2a2a55,
    accent: 0x6a4ea0, flag: [0x3a5dae, 0xf4f4f6, 0xc8102e],
    title: ['⭐ TEXAS FESTIVAL', 'BANDERA'],
    sub: ['Lone star trains', 'Bluebonnets too'],
    bg: '#12102a', accentHex: '#8aa0ff', glow: GLOW,
  },
  spring: {
    pad: 0xb7d49a, tent: [0x7ac46a, 0xf2e08a, 0xffb7d5], stage: 0x3a6a30,
    accent: 0x5aaa40, flag: [0x7ac46a, 0xf2e08a, 0xffb7d5],
    title: ['🌸 SPRING FAIR', 'BANDERA'],
    sub: ['Eggs and blossoms', 'Easy missions'],
    bg: '#102010', accentHex: '#8ad070', glow: WARM_GLOW,
  },
  fiesta: {
    pad: 0xe8c56a, tent: [0xe23b6a, 0xf2c12e, 0x3a8ad4], stage: 0x8a2040,
    accent: 0xe23b6a, flag: [0xe23b6a, 0xf2c12e, 0x3a8ad4],
    title: ['🎉 FIESTA', 'SAN ANTONIO'],
    sub: ['Confetti trains', 'Fiesta Jet'],
    bg: '#2a1018', accentHex: '#ff4a7a', glow: WARM_GLOW,
  },
  rodeo: {
    pad: 0xc4a882, tent: [0x8a4a28, 0xc9a23f, 0x5a3820], stage: 0x4a3018,
    accent: 0xc9a23f, flag: [0x8a4a28, 0xf4f4f6, 0xc9a23f],
    title: ['🤠 RODEO WEEK', 'BANDERA'],
    sub: ['Broncs and trains', 'Rodeo Jet'],
    bg: '#1c140c', accentHex: '#f2c12e', glow: WARM_GLOW,
  },
  school: {
    pad: 0xe6d27a, tent: [0xf2c12e, 0x2563c9, 0xf4f4f6], stage: 0x1a3a6a,
    accent: 0x2563c9, flag: [0xf2c12e, 0x2563c9, 0xf4f4f6],
    title: ['📚 BACK TO SCHOOL', 'BANDERA'],
    sub: ['Pencil trains', 'New year, new stock'],
    bg: '#101828', accentHex: '#6aa0ff', glow: GLOW,
  },
  fair: {
    pad: 0xd4b06a, tent: [0xc8102e, 0xf2c12e, 0x1d3f8f], stage: 0x6a3018,
    accent: 0xc8102e, flag: [0xc8102e, 0xf2c12e, 0x1d3f8f],
    title: ['🎟️ STATE FAIR', 'OF TEXAS'],
    sub: ['Corny dogs!', 'Big Tex Jet'],
    bg: '#241408', accentHex: '#f2c12e', glow: WARM_GLOW,
  },
  bake: {
    pad: 0xe8c9a0, tent: [0xf3e2c4, 0xe07a4a, 0xf2c12e], stage: 0x8a4a30,
    accent: 0xe07a4a, flag: [0xf3e2c4, 0xe07a4a, 0xc45a32],
    title: ['🍞 BAKERY WEEK', 'BANDERA'],
    sub: ['Flour, Oven, Big Boy', 'then Gold Castle'],
    bg: '#2a160e', accentHex: '#f2c12e', glow: WARM_GLOW,
  },
  idle: {
    pad: 0x8a8678, tent: [0x6e6a60, 0x9a9688, 0x5a564c], stage: 0x5a564c,
    accent: 0xf2c12e, flag: [0xf2c12e, 0xe8e4d8, 0x6e6a60],
    title: ['🎪 EVENT FAIRGROUNDS', 'NEAR BANDERA'],
    sub: ['Check back soon', 'for the next festival'],
    bg: '#1c2018', accentHex: '#f2c12e', glow: WARM_GLOW,
  },
};

function tentParts(parts, x, y, z, w, d, color, peakColor) {
  // floor + peaked canopy
  parts.push({ geo: B(w, 0.12, d), color: 0xe8e0d0, x, y: y + 0.06, z });
  parts.push({ geo: B(w * 0.95, 2.2, d * 0.95), color, x, y: y + 1.2, z });
  parts.push({ geo: B(w * 0.5, 0.9, d * 0.5), color: peakColor, x, y: y + 2.7, z });
  parts.push({ geo: CONE(w * 0.28, 1.1, 8), color: peakColor, x, y: y + 3.5, z });
  // poles
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push({
      geo: CYL(0.08, 2.4, 6), color: 0x4a4030,
      x: x + sx * (w * 0.42), y: y + 1.2, z: z + sz * (d * 0.42),
    });
  }
}

function boothParts(parts, x, y, z, color) {
  parts.push({ geo: B(3.2, 2.4, 2.4), color, x, y: y + 1.2, z });
  parts.push({ geo: B(3.4, 0.25, 2.6), color: 0xf2e8c8, x, y: y + 2.5, z });
  parts.push({ geo: B(1.4, 0.9, 0.12), color: 0x1a2230, x, y: y + 1.5, z: z + 1.25 }); // window
  parts.push({ geo: B(0.12, 2.0, 0.12), color: 0x3a342c, x: x - 1.4, y: y + 1.0, z: z + 1.1 });
  parts.push({ geo: B(0.12, 2.0, 0.12), color: 0x3a342c, x: x + 1.4, y: y + 1.0, z: z + 1.1 });
}

function stageParts(parts, x, y, z, theme) {
  parts.push({ geo: B(14, 0.9, 8), color: theme.stage, x, y: y + 0.45, z });
  parts.push({ geo: B(14.4, 0.2, 8.4), color: theme.accent, x, y: y + 0.95, z });
  // backdrop arch
  parts.push({ geo: B(12, 5.5, 0.4), color: theme.stage, x, y: y + 3.5, z: z - 3.6 });
  parts.push({ geo: B(12.4, 0.5, 0.5), color: theme.accent, x, y: y + 6.3, z: z - 3.6 });
  // stairs front center
  for (let i = 0; i < 3; i++) {
    parts.push({
      geo: B(3.2 - i * 0.3, 0.28, 0.7), color: 0xc9c4b0,
      x, y: y + 0.2 + i * 0.28, z: z + 4.2 + i * 0.15,
    });
  }
}

function flagPole(parts, x, y, z, colors) {
  parts.push({ geo: CYL(0.07, 6.5, 6), color: 0x8a8a92, x, y: y + 3.25, z });
  parts.push({ geo: B(1.6, 1.0, 0.06), color: colors[0], x: x + 0.85, y: y + 5.8, z });
  parts.push({ geo: B(1.6, 0.35, 0.07), color: colors[1], x: x + 0.85, y: y + 6.2, z });
  parts.push({ geo: B(1.6, 0.35, 0.07), color: colors[2 % colors.length], x: x + 0.85, y: y + 5.5, z });
}

function crowdDots(parts, rng, cx, cz, y, n) {
  const shirts = [0x3de0ff, 0xa855f7, 0xf2c12e, 0xb22234, 0x36b3a8, 0xff6fb5, 0xffffff];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r = 8 + rng() * 22;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    const c = shirts[(i + Math.floor(rng() * 7)) % shirts.length];
    parts.push({ geo: B(0.35, 0.7, 0.3), color: 0x2a3040, x, y: y + 0.45, z }); // legs
    parts.push({ geo: B(0.55, 0.7, 0.4), color: c, x, y: y + 1.0, z }); // body
    parts.push({ geo: B(0.38, 0.38, 0.38), color: 0xf0c49a, x, y: y + 1.55, z }); // head
  }
}

/**
 * @param {THREE.Scene} scene
 * @returns {{ update:(dt:number)=>void, getCenter:()=>{x:number,z:number,r:number}, setTheme:(id:string|null)=>void }}
 */
export function buildEventGrounds(scene) {
  const CX = EVENT_GROUNDS.x;
  const CZ = EVENT_GROUNDS.z;
  const Y = heightAt(CX, CZ);

  const root = new THREE.Group();
  scene.add(root);

  // permanent plaza pad (always visible)
  const padParts = [
    { geo: B(88, 0.35, 72), color: 0x7a766c, x: CX, y: Y + 0.12, z: CZ },
    { geo: B(90, 0.18, 74), color: 0x5a564c, x: CX, y: Y - 0.05, z: CZ },
    // path toward Bandera station (west-ish)
    { geo: B(48, 0.2, 5.5), color: 0x9a9688, x: CX - 40, y: Y + 0.1, z: CZ + 8 },
  ];
  root.add(staticMesh(padParts));
  addWalkable(CX, CZ, 0, 46, 38, Y + 0.3);   // (cx, cz, yaw, halfW, halfL, topY) — the yaw was missing, which made the ground height NaN here
  // light blockers so you don't walk through stage
  addBlocker(CX, CZ - 10, 0, 7.5, 4.5, Y + 6);

  // themed dressing group — rebuilt when theme changes
  let dress = new THREE.Group();
  root.add(dress);
  let glowMeshes = [];
  let tAcc = 0;
  let currentThemeId = null;

  function rebuild(themeId) {
    root.remove(dress);
    dress.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    dress = new THREE.Group();
    root.add(dress);
    glowMeshes = [];

    const theme = THEMES[themeId] || THEMES.idle;
    currentThemeId = themeId || 'idle';
    const rng = mulberry32(9001 + (themeId ? themeId.length * 17 : 0));
    const parts = [];

    // colored inner plaza
    parts.push({ geo: B(70, 0.12, 56), color: theme.pad, x: CX, y: Y + 0.28, z: CZ });

    // ring of tents
    const tentColors = theme.tent;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const tx = CX + Math.cos(a) * 28;
      const tz = CZ + Math.sin(a) * 22;
      tentParts(parts, tx, Y, tz, 7 + (i % 2), 6, tentColors[i % tentColors.length], tentColors[(i + 1) % tentColors.length]);
    }

    // booths near entrance (west edge toward Bandera)
    boothParts(parts, CX - 28, Y, CZ + 14, tentColors[0]);
    boothParts(parts, CX - 28, Y, CZ + 2, tentColors[1 % tentColors.length]);
    boothParts(parts, CX - 28, Y, CZ - 10, tentColors[2 % tentColors.length]);

    // main stage on the east side
    stageParts(parts, CX + 8, Y, CZ - 8, theme);

    // flag poles
    flagPole(parts, CX - 18, Y, CZ - 22, theme.flag);
    flagPole(parts, CX + 22, Y, CZ + 18, theme.flag);
    flagPole(parts, CX + 22, Y, CZ - 22, theme.flag);

    // low barrier posts
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = CX + Math.cos(a) * 42;
      const pz = CZ + Math.sin(a) * 34;
      parts.push({ geo: CYL(0.12, 1.1, 6), color: 0x8a8a92, x: px, y: Y + 0.55, z: pz });
      parts.push({ geo: new THREE.SphereGeometry(0.16, 8, 6), color: theme.accent, x: px, y: Y + 1.15, z: pz });
    }

    // little festival crowd (static minifigs)
    if (themeId && themeId !== 'idle') {
      crowdDots(parts, rng, CX, CZ + 6, Y, 22);
    }

    dress.add(staticMesh(parts));

    // entrance arch facing Bandera (west)
    const arch = staticMesh([
      { geo: B(1.2, 6.5, 1.2), color: theme.stage, x: CX - 44, y: Y + 3.25, z: CZ + 8 - 5 },
      { geo: B(1.2, 6.5, 1.2), color: theme.stage, x: CX - 44, y: Y + 3.25, z: CZ + 8 + 5 },
      { geo: B(12, 1.4, 1.4), color: theme.accent, x: CX - 44, y: Y + 6.8, z: CZ + 8 },
    ]);
    dress.add(arch);

    // big title sign on arch
    const title = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 2.4),
      signMaterial(theme.title, { bg: theme.bg, accent: theme.accentHex, size: 40 }),
    );
    title.position.set(CX - 43.2, Y + 6.8, CZ + 8);
    title.rotation.y = Math.PI / 2;
    dress.add(title);

    // mission board near booths
    const board = makeSignBoard(theme.sub, { bg: theme.bg, accent: theme.accentHex, size: 36 });
    board.position.set(CX - 24, Y, CZ + 20);
    board.rotation.y = 0.4;
    dress.add(board);

    // glowing lamps (animated in update)
    const lampMat = theme.glow;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = CX + Math.cos(a) * 24;
      const lz = CZ + Math.sin(a) * 18;
      const pole = staticMesh([
        { geo: CYL(0.1, 3.2, 6), color: 0x3a3a42, x: lx, y: Y + 1.6, z: lz },
      ]);
      dress.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), lampMat);
      bulb.position.set(lx, Y + 3.4, lz);
      dress.add(bulb);
      glowMeshes.push(bulb);
    }

    // rocket / beach ball / star prop centerpiece by theme
    if (themeId === 'future') {
      const rocket = staticMesh([
        { geo: CYL(0.9, 5.5, 10), color: 0xd4dbe6, x: CX + 8, y: Y + 3.5, z: CZ + 12 },
        { geo: CONE(1.1, 2.2, 10), color: 0x3de0ff, x: CX + 8, y: Y + 7.2, z: CZ + 12 },
        { geo: B(0.25, 1.8, 1.4), color: 0xa855f7, x: CX + 8 - 1.1, y: Y + 2.2, z: CZ + 12 },
        { geo: B(0.25, 1.8, 1.4), color: 0xa855f7, x: CX + 8 + 1.1, y: Y + 2.2, z: CZ + 12 },
        { geo: B(1.4, 1.8, 0.25), color: 0xa855f7, x: CX + 8, y: Y + 2.2, z: CZ + 12 - 1.1 },
      ]);
      dress.add(rocket);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), GLOW);
      nose.position.set(CX + 8, Y + 8.2, CZ + 12);
      dress.add(nose);
      glowMeshes.push(nose);
    } else if (themeId === 'summer') {
      // beach umbrella cluster
      for (let i = 0; i < 4; i++) {
        const ux = CX + 4 + (i % 2) * 6;
        const uz = CZ + 10 + Math.floor(i / 2) * 6;
        dress.add(staticMesh([
          { geo: CYL(0.08, 3.2, 6), color: 0xf2e8c8, x: ux, y: Y + 1.6, z: uz },
          { geo: CONE(2.2, 0.9, 10), color: theme.tent[i % 3], x: ux, y: Y + 3.5, z: uz },
        ]));
      }
      // giant beach ball
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 12, 10),
        new THREE.MeshLambertMaterial({ color: 0xff8c42, flatShading: true }),
      );
      ball.position.set(CX + 14, Y + 1.6, CZ + 14);
      dress.add(ball);
    } else if (themeId === 'july4') {
      // liberty-ish pedestal + star
      dress.add(staticMesh([
        { geo: B(3.2, 1.2, 3.2), color: 0x3c3b6e, x: CX + 8, y: Y + 0.7, z: CZ + 12 },
        { geo: CYL(0.7, 4.0, 10), color: 0x6fae93, x: CX + 8, y: Y + 3.2, z: CZ + 12 },
        { geo: B(2.4, 0.3, 0.3), color: 0xb22234, x: CX + 8, y: Y + 5.5, z: CZ + 12 },
      ]));
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), RED_GLOW);
      star.position.set(CX + 8, Y + 6.2, CZ + 12);
      dress.add(star);
      glowMeshes.push(star);
    } else if (themeId === 'minecraft') {
      // giant pixel dirt / grass / diamond blocks
      const blocks = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        blocks.push({
          geo: B(3.2, 3.2, 3.2),
          color: i % 3 === 0 ? 0x2ecc71 : (i % 3 === 1 ? 0x8b5a2b : 0x3de0ff),
          x: CX + Math.cos(a) * 18, y: Y + 1.7, z: CZ + Math.sin(a) * 14,
        });
      }
      blocks.push({ geo: B(5, 5, 5), color: 0x5a8a4a, x: CX + 8, y: Y + 2.6, z: CZ + 10 });
      blocks.push({ geo: B(2.2, 4.5, 2.2), color: 0x6e5236, x: CX + 8, y: Y + 7, z: CZ + 10 }); // torch post
      blocks.push({ geo: B(1.2, 1.2, 1.2), color: 0xf2c12e, x: CX + 8, y: Y + 9.6, z: CZ + 10 });
      dress.add(staticMesh(blocks));
    }

    // small info plaque
    const next = getNextEvent();
    const plaqueLines = themeId && themeId !== 'idle'
      ? ['Mission board', 'Unlock 10 trains!', 'Spawn at yellow circles']
      : next
        ? ['Next festival', next.event.name, formatEventRange(next.event)]
        : ['Event Fairgrounds', 'Bandera Junction', 'Come back soon'];
    const plaque = makeSignBoard(plaqueLines, {
      bg: theme.bg, accent: theme.accentHex, size: 32,
    });
    plaque.position.set(CX - 10, Y, CZ + 26);
    plaque.rotation.y = -0.25;
    dress.add(plaque);
  }

  // initial theme from calendar
  const active = getActiveEvent();
  rebuild(active ? active.theme || active.id : 'idle');

  return {
    update(dt) {
      tAcc += dt;
      const pulse = 0.75 + 0.25 * Math.sin(tAcc * 3.2);
      for (const m of glowMeshes) {
        if (m.material && m.material.emissiveIntensity != null) {
          m.material.emissiveIntensity = pulse;
        }
        m.scale.setScalar(0.95 + 0.08 * Math.sin(tAcc * 2.5 + m.position.x * 0.1));
      }
    },
    getCenter() {
      return { x: CX, z: CZ, r: EVENT_GROUNDS.r, y: Y };
    },
    /** @param {string|null} themeId future | summer | july4 | idle | null */
    setTheme(themeId) {
      const id = themeId || 'idle';
      if (id === currentThemeId) return;
      rebuild(id);
    },
  };
}
