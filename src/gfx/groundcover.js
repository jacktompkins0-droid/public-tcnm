// gfx/groundcover.js — grass, wildflowers, scrub and stones on the ground round the camera.
//
// The terrain is a painted, textured surface. From a train window or on foot it still read as bare. This
// lays small plants and stones over it, only near the eye:
//   • Texas grassland: tufts of grass, with bluebonnets and blanket flowers in drifts
//   • desert and badlands: dry bunch grass, sage scrub, small stones
//   • the mountains: short alpine grass, a few flowers, boulders; stones alone on bare rock
//   • nothing on track ballast, roads, paving, platforms, floors or water; beside a road or anything
//     else built there is a bare shoulder and then a verge of short, thin, dry cover
//
// How it stays cheap:
//   • One fixed pool of instances, never resized. The land is cut into square cells; a grid of cells follows
//     the camera and wraps round (a cell that falls off the back is reused for the one that comes in at the
//     front), so memory is the same wherever you are. Two grids: a small dense one close by and a wide thin one.
//   • What grows in a cell comes from a hash of the cell's place, so the world is the same on every load.
//   • Plants shrink to nothing with distance in the vertex shader (each at its own distance, so the cover thins
//     out rather than ending at a line) and new cells come in beyond that distance: nothing pops.
//   • A straight-down mask (gfx/groundmap.js) says where something lies on the ground; the vertex shader
//     shrinks cover to nothing there, so it cannot grow through a road, a platform or a floor.
//   • Two draw calls (plants, stones), no shadows cast, and it is off on Medium.
import * as THREE from 'three';
import { GFX, GFX_TIME, GFX_CUT } from './settings.js';
import { GROUND_MAP, initGroundMap } from './groundmap.js';
import { terrainMaterial } from './terrain.js';
import { TREE_MAT, rockGeometry } from './trees.js';
import { mulberry32, fbm, smoothstep } from '../util.js';
import {
  meshHeightAt, groundColorAt, nearestTrackAt, terrainGroup, dsBand, inTerrainHole,
  BLOCKERS, WALKABLES, INTERIORS, TERRAIN_HOLES,
} from '../world.js';

// near: the dense patch round your feet. far: the thin cover out to the fade distance.
//   cell = metres across a cell, n = cells across the grid, slots = plants a cell may hold, r = fade distance
const TIERS = {
  ultra: { near: { cell: 4, n: 14, slots: 40, r: 24 }, far: { cell: 8, n: 22, slots: 44, r: 80 }, rocks: 3, maskSize: 512, maskHalf: 102.4 },
  high: { near: { cell: 4, n: 10, slots: 28, r: 16 }, far: { cell: 8, n: 16, slots: 30, r: 56 }, rocks: 2, maskSize: 384, maskHalf: 76.8 },
  medium: null,
};

// ---- the plant pictures: eight tiles drawn once, in grey so the land's own colour can tint them ----
const TILE = 256, COLS = 4, ROWS = 2, TILES = COLS * ROWS;
function paintAtlas() {
  const cv = document.createElement('canvas');
  cv.width = TILE * COLS; cv.height = TILE * ROWS;
  const g = cv.getContext('2d');
  const rng = mulberry32(90417);
  const grey = (v, warm = 0) => `rgb(${Math.round(255 * Math.min(1, v * (1 + warm * 0.05)))},${Math.round(255 * Math.min(1, v))},${Math.round(255 * Math.min(1, v * (0.93 - warm * 0.04)))})`;
  // tiles 0-3 go on the canvas's lower row, 4-7 on the upper (the picture is turned over for the GPU, so 0-3 end up first)
  const tile = (i, draw) => { const tx = (i % COLS) * TILE, ty = (ROWS - 1 - Math.floor(i / COLS)) * TILE; g.save(); g.beginPath(); g.rect(tx + 2, ty + 8, TILE - 4, TILE - 8); g.clip(); g.translate(tx, ty); draw(); g.restore(); };
  // one blade: a tapered, leaning sliver, dark at the foot and pale at the tip
  const blade = (x, lean, h, w, tip) => {
    const y0 = TILE + 2, tx = x + lean, ty = y0 - h, mx = x + lean * 0.35, my = y0 - h * 0.62;
    const gr = g.createLinearGradient(0, y0, 0, ty);
    const warm = rng();
    gr.addColorStop(0, grey(tip * 0.6, warm)); gr.addColorStop(0.5, grey(tip * 0.86, warm)); gr.addColorStop(1, grey(tip, warm));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - w / 2, y0); g.quadraticCurveTo(mx - w * 0.4, my, tx, ty); g.quadraticCurveTo(mx + w * 0.4, my, x + w / 2, y0);
    g.closePath(); g.fill();
  };
  const tuft = (n, hLo, hHi, spread = 0.56, wide = 1) => {
    for (let i = 0; i < n; i++) {
      const o = (rng() + rng() - 1) * spread;                         // bunched toward the middle
      const h = TILE * (hLo + (hHi - hLo) * rng()) * (1 - 0.45 * Math.abs(o) / spread);
      blade(TILE / 2 + o * TILE * 0.5, (rng() - 0.5) * 84 + o * 110, h, (3.5 + rng() * 3.5) * wide, 0.74 + 0.26 * (i / n));
    }
  };
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
  const stem = (x0, x1, y1, w = 3) => { g.strokeStyle = grey(0.8); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, TILE); g.quadraticCurveTo(x0, (TILE + y1) / 2, x1, y1); g.stroke(); };

  tile(0, () => tuft(92, 0.4, 0.97));                                   // 0: a tuft of grass
  tile(1, () => {                                                        // 1: a low woody bush
    const tips = [];
    g.lineCap = 'round';
    const branch = (x, y, a, len, w, depth) => {
      const x1 = x + Math.sin(a) * len, y1 = y - Math.cos(a) * len;
      g.strokeStyle = grey(0.42 + 0.12 * rng(), 1); g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
      if (depth > 0) { const k = 2 + (rng() < 0.5 ? 1 : 0); for (let i = 0; i < k; i++) branch(x1, y1, a + (rng() - 0.5) * 1.3, len * (0.55 + 0.25 * rng()), w * 0.62, depth - 1); } else tips.push([x1, y1]);
      if (depth < 2) tips.push([(x + x1) / 2, (y + y1) / 2]);
    };
    for (let i = 0; i < 6; i++) branch(TILE / 2 + (rng() - 0.5) * 26, TILE + 2, (i / 5 - 0.5) * 2.0 + (rng() - 0.5) * 0.2, 54 + rng() * 28, 6, 2);
    tips.sort((a, b) => b[1] - a[1]);                                    // low leaves first, so the top ones are in front and paler
    tips.forEach(([x, y], i) => {
      for (let k = 0; k < 4; k++) {
        const px = x + (rng() - 0.5) * 30, py = y + (rng() - 0.5) * 24;
        if (py > TILE - 6 || px < 10 || px > TILE - 10) continue;
        g.fillStyle = grey(0.6 + 0.4 * (i / tips.length) * (0.75 + 0.25 * rng()), rng());
        g.beginPath(); g.ellipse(px, py, 5 + rng() * 6, 3 + rng() * 4, rng() * 3.14, 0, 6.2832); g.fill();
      }
    });
  });
  tile(2, () => {                                                        // 2: bluebonnets in short grass
    tuft(40, 0.26, 0.5);
    for (let i = 0; i < 6; i++) {
      const x0 = TILE / 2 + (rng() - 0.5) * 60, x1 = 34 + rng() * (TILE - 68), top = TILE * (0.2 + 0.3 * rng());
      stem(x0, x1, top + 6);
      const len = 62 + rng() * 26, rows = 9;
      for (let r = 0; r < rows; r++) {
        const f = r / (rows - 1), y = top + len * (1 - f), rad = 7.5 - 4 * f, xx = x1 + (x0 - x1) * 0.12 * (1 - f);
        const white = f > 0.8;
        for (const sx of [-1, 1]) {
          const k = 0.7 + 0.3 * rng() + 0.25 * f;                             // darker low on the spike and on the shaded side
          dot(xx + sx * rad * 0.7, y + (sx > 0 ? 2 : -1), rad, white ? 'rgb(232,234,250)' : `rgb(${Math.round((58 + rng() * 44) * k)},${Math.round((72 + rng() * 40) * k)},${Math.round((178 + rng() * 50) * k)})`);
          if (!white) dot(xx + sx * rad * 0.7 - 1, y + (sx > 0 ? 2 : -1) - rad * 0.3, rad * 0.4, `rgb(${Math.round(120 * k)},${Math.round(136 * k)},${Math.round(236 * k)})`);
        }
      }
    }
    tuft(14, 0.2, 0.36);
  });
  tile(3, () => {                                                        // 3: blanket flowers and yellow daisies
    tuft(44, 0.3, 0.58);
    for (let i = 0; i < 7; i++) {
      const x0 = TILE / 2 + (rng() - 0.5) * 70, x1 = 30 + rng() * (TILE - 60), y = TILE * (0.2 + 0.42 * rng());
      stem(x0, x1, y, 2.6);
      const red = rng() < 0.6, R = 10 + rng() * 4;
      for (let p = 0; p < 9; p++) { const a = p / 9 * 6.2832; dot(x1 + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.5, R * 0.42, 'rgb(250,206,44)'); }
      if (red) for (let p = 0; p < 9; p++) { const a = p / 9 * 6.2832; dot(x1 + Math.cos(a) * R * 0.36, y + Math.sin(a) * R * 0.3, R * 0.34, 'rgb(214,62,30)'); }
      dot(x1, y, R * 0.26, red ? 'rgb(96,34,24)' : 'rgb(172,104,20)');
    }
    tuft(14, 0.22, 0.4);
  });
  tile(4, () => {                                                        // 4: ferns and broad-leaved weeds
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 8 - 0.5) * 2.1 + (rng() - 0.5) * 0.25, len = 120 + rng() * 90, x0 = TILE / 2 + (rng() - 0.5) * 20, v = 0.7 + 0.3 * rng();
      let px = x0, py = TILE;
      for (let k = 1; k <= 12; k++) {
        const f = k / 12, a = a0 * (0.55 + 0.75 * f);                    // the frond arches over
        const nx = px + Math.sin(a) * len / 12, ny = py - Math.cos(a) * len / 12;
        g.strokeStyle = grey(0.62 * v); g.lineWidth = 2.6 * (1 - f) + 1; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        const l = (17 - 12 * f) * (0.8 + 0.4 * rng());
        for (const sd of [-1, 1]) {
          g.fillStyle = grey((0.66 + 0.34 * f) * v, rng());
          g.beginPath(); g.ellipse(nx + Math.cos(a) * sd * l * 0.55, ny + Math.sin(a) * sd * l * 0.55 - 1, l * 0.62, 3.2, a + sd * 0.25, 0, 6.2832); g.fill();
        }
        px = nx; py = ny;
      }
    }
  });
  tile(5, () => {                                                        // 5: tall grass gone to seed
    tuft(46, 0.5, 0.86, 0.44, 0.7);
    for (let i = 0; i < 9; i++) {
      const x0 = TILE / 2 + (rng() - 0.5) * 70, x1 = 28 + rng() * (TILE - 56), top = TILE * (0.06 + 0.2 * rng());
      g.strokeStyle = grey(0.86); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x0, TILE); g.quadraticCurveTo(x0, (TILE + top) / 2, x1, top + 20); g.stroke();
      const lean = (x1 - x0) * 0.06;
      for (let k = 0; k < 7; k++) {                                      // the seed head: a loose spike of straw-coloured grains
        const y = top + 22 - k * 3.2, c = 0.72 + 0.2 * rng();
        g.fillStyle = `rgb(${Math.round(196 * c)},${Math.round(168 * c)},${Math.round(104 * c)})`;
        g.beginPath(); g.ellipse(x1 + lean * k + (k % 2 ? 1.8 : -1.8), y, 1.6, 3.4, (k % 2 ? 0.5 : -0.5), 0, 6.2832); g.fill();
      }
    }
  });
  tile(6, () => {                                                        // 6: mountain flowers: white and yellow daisies, a red paintbrush
    tuft(40, 0.26, 0.5);
    for (let i = 0; i < 9; i++) {
      const x0 = TILE / 2 + (rng() - 0.5) * 70, x1 = 28 + rng() * (TILE - 56), y = TILE * (0.24 + 0.4 * rng());
      stem(x0, x1, y, 2.2);
      if (i < 2) {                                                       // paintbrush: a ragged scarlet spike
        for (let k = 0; k < 8; k++) dot(x1 + (rng() - 0.5) * 9, y + 14 - k * 4.4, 4.6 - k * 0.3, `rgb(${206 + Math.round(rng() * 30)},${52 + Math.round(rng() * 40)},${30 + Math.round(rng() * 20)})`);
        continue;
      }
      const yellow = rng() < 0.35, R = 8 + rng() * 3.5;
      for (let p = 0; p < 10; p++) { const a = p / 10 * 6.2832; g.fillStyle = yellow ? 'rgb(244,208,58)' : 'rgb(240,240,232)'; g.beginPath(); g.ellipse(x1 + Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.5, R * 0.42, R * 0.2, a, 0, 6.2832); g.fill(); }
      dot(x1, y, R * 0.26, 'rgb(214,160,30)');
    }
    tuft(12, 0.2, 0.36);
  });
  tile(7, () => {                                                        // 7: a dense low shrub (willow, juniper)
    const spots = [];
    for (let i = 0; i < 260; i++) {
      const a = rng() * 3.1416, rr = Math.sqrt(rng());
      spots.push([TILE / 2 + Math.cos(a) * rr * 112, TILE - 8 - Math.sin(a) * rr * 150 * (0.75 + 0.25 * Math.sin(a))]);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { g.strokeStyle = grey(0.4, 1); g.lineWidth = 5; g.beginPath(); g.moveTo(TILE / 2 + (rng() - 0.5) * 16, TILE); g.lineTo(TILE / 2 + (i / 6 - 0.5) * 150, TILE - 60 - rng() * 60); g.stroke(); }
    spots.sort((a, b) => b[1] - a[1]);
    spots.forEach(([x, y], i) => {
      g.fillStyle = grey(0.42 + 0.58 * Math.pow(i / spots.length, 1.4) * (0.7 + 0.3 * rng()), rng());
      g.beginPath(); g.ellipse(x, y, 7 + rng() * 7, 4 + rng() * 4, rng() * 3.14, 0, 6.2832); g.fill();
    });
  });

  // Straight (not premultiplied) pixels, with the see-through ones given the tile's own average colour so
  // the smaller mip levels do not pick up a dark fringe.
  const img = g.getImageData(0, 0, cv.width, cv.height).data;
  const out = new Uint8Array(img.length);
  const H = cv.height;
  for (let t = 0; t < TILES; t++) {
    const X0 = (t % COLS) * TILE, Y0 = Math.floor(t / COLS) * TILE;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let y = Y0; y < Y0 + TILE; y++) for (let x = X0; x < X0 + TILE; x++) { const i = (y * cv.width + x) * 4; if (img[i + 3] > 200) { r += img[i]; gg += img[i + 1]; b += img[i + 2]; n++; } }
    r = n ? r / n : 128; gg = n ? gg / n : 128; b = n ? b / n : 128;
    for (let y = Y0; y < Y0 + TILE; y++) for (let x = X0; x < X0 + TILE; x++) {
      const i = (y * cv.width + x) * 4, o = ((H - 1 - y) * cv.width + x) * 4, a = img[i + 3];
      if (a < 8) { out[o] = r; out[o + 1] = gg; out[o + 2] = b; out[o + 3] = 0; } else { out[o] = img[i]; out[o + 1] = img[i + 1]; out[o + 2] = img[i + 2]; out[o + 3] = a; }
    }
  }
  const tex = new THREE.DataTexture(out, cv.width, cv.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ---- geometry: three crossed cards for a plant; a lumpy stone ----
function cardGeometry() {
  const pos = [], uv = [], nor = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3 + 0.2, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, o = k * 4;
    pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---- material: places, turns, fades, masks and sways each instance in the vertex shader ----
function coverMaterial(card, map) {
  const mat = new THREE.MeshStandardMaterial(card
    ? { map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 }
    : { vertexColors: true, roughness: 0.9, metalness: 0 });
  mat.envMapIntensity = card ? 0.42 : 0.5;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = GFX_TIME;
    shader.uniforms.uCut = GFX_CUT;
    shader.uniforms.tGmMask = GROUND_MAP.tGmMask;
    shader.uniforms.uGmMask = GROUND_MAP.uGmMask;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        attribute vec4 aPos;                       // where it stands, and its size
        attribute vec4 aSc;                        // picture tile, fade distance, height for its width, packed colour
        uniform float uTime;
        uniform sampler2D tGmMask;
        uniform vec4 uGmMask;
        varying vec3 vGcTint;
        varying vec2 vGcBase;
        float gcTurn() { return fract(sin(dot(aPos.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853; }
        float gcTaken(vec2 xz) {
          vec2 uv = vec2(0.5 + (xz.x - uGmMask.x) / (2.0 * uGmMask.z), 0.5 - (xz.y - uGmMask.y) / (2.0 * uGmMask.z));
          vec4 m = texture2D(tGmMask, uv);
          return max(m.r, m.g);
        }
        float gcBuilt(vec2 xz) {
          vec2 uv = vec2(0.5 + (xz.x - uGmMask.x) / (2.0 * uGmMask.z), 0.5 - (xz.y - uGmMask.y) / (2.0 * uGmMask.z));
          return texture2D(tGmMask, uv).r;
        }`)
      .replace('#include <beginnormal_vertex>', card ? 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);' : /* glsl */`
        float gcA = gcTurn(), gcC = cos(gcA), gcS = sin(gcA);
        vec3 objectNormal = vec3(normal.x * gcC - normal.z * gcS, normal.y, normal.x * gcS + normal.z * gcC);`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed;
        {
          float a = gcTurn(), cs = cos(a), sn = sin(a), verge = 0.0;
          vec3 q = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs);
          float k = 1.0 - smoothstep(aSc.y * 0.7, aSc.y, distance(aPos.xyz, cameraPosition));
          if (uGmMask.w < 0.5) k = 0.0;            // no mask yet: show nothing rather than risk a road
          else if (k > 0.0) {
            // nothing within about 0.8 m of a road, a platform or water (the bare shoulder)
            const float E = 0.8;
            float taken = max(max(gcTaken(aPos.xz + vec2(E, 0.0)), gcTaken(aPos.xz - vec2(E, 0.0))), max(gcTaken(aPos.xz + vec2(0.0, E)), gcTaken(aPos.xz - vec2(0.0, E))));
            taken = max(taken, gcTaken(aPos.xz));
            k *= 1.0 - smoothstep(0.03, 0.25, taken);
            // and for a few metres beyond anything built the cover is the verge: kept short, thin and dry
            const float V = 3.2;
            verge = max(max(gcBuilt(aPos.xz + vec2(V, 0.0)), gcBuilt(aPos.xz - vec2(V, 0.0))), max(gcBuilt(aPos.xz + vec2(0.0, V)), gcBuilt(aPos.xz - vec2(0.0, V))));
            verge = max(verge, max(max(gcBuilt(aPos.xz + vec2(1.6, 1.6)), gcBuilt(aPos.xz - vec2(1.6, 1.6))), max(gcBuilt(aPos.xz + vec2(1.6, -1.6)), gcBuilt(aPos.xz + vec2(-1.6, 1.6)))));
            verge = smoothstep(0.05, 0.4, verge);
            float pick = fract(a * 7.31);
            k *= mix(1.0, pick < 0.55 ? 0.0 : 0.7, verge);
          }
          k *= aPos.w;
          q.xz *= k; q.y *= k * aSc.z * (1.0 - 0.62 * verge);
          ${card ? /* glsl */`
          // the same wind as the trees (gfx/trees.js), so a meadow and the wood behind it move together
          float ph = aPos.x * 0.043 + aPos.z * 0.061;
          float sway = sin(uTime * 1.15 + ph) * 0.6 + sin(uTime * 2.6 + ph * 1.7) * 0.25;
          float flutter = sin(uTime * 7.0 + aPos.x * 2.1 + aPos.z * 1.7 + ph);
          float hh = position.y * position.y * k * aSc.z;
          q.x += (sway * 0.17 + flutter * 0.035) * hh;
          q.z += (sway * 0.095 + flutter * 0.022) * hh;` : ''}
          transformed = q + aPos.xyz;
          vec3 c = floor(mod(vec3(aSc.w) / vec3(65536.0, 256.0, 1.0), 256.0)) / 255.0;
          vGcTint = mix(c * c, vec3(0.3, 0.26, 0.12), verge * 0.55);
          vGcBase = aPos.xz;
        }`);
    if (card) shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + mod(aSc.x, 4.0)) * 0.25, (uv.y * 0.965 + floor(aSc.x * 0.25)) * 0.5);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uCut;\nvarying vec3 vGcTint;\nvarying vec2 vGcBase;')
      .replace('#include <map_fragment>', card ? /* glsl */`
        vec4 gcTex = texture2D(map, vMapUv);
        // grey parts (leaf, stem) take the land's colour; coloured parts (petals) keep their own
        float gcSat = max(max(gcTex.r, gcTex.g), gcTex.b) - min(min(gcTex.r, gcTex.g), gcTex.b);
        diffuseColor = vec4(gcTex.rgb * mix(vGcTint, vec3(0.9), smoothstep(0.24, 0.42, gcSat)), gcTex.a);`
        : '#include <map_fragment>\ndiffuseColor.rgb *= vGcTint;')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (uCut.w > 0.5 && distance(vGcBase, uCut.xz) < uCut.w) discard;');
    // a card is lit as the ground it stands on (its own flat faces would flicker dark and bright as it turns)
    if (card) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => (card ? 'tcnm-cover-card' : 'tcnm-cover-stone');
  return mat;
}

// ---- what grows where -------------------------------------------------------
const _col = new THREE.Color();
const BIO = { grass: 0, dry: 0, rock: 0, fill: 0, mountain: false, r: 0, g: 0, b: 0, blue: 0, gold: 0 };
function biomeAt(x, z, h) {
  groundColorAt(x, z, h, _col);
  const lr = _col.r, lg = _col.g, lb = _col.b;
  const r = Math.pow(Math.max(lr, 0), 1 / 2.2), g = Math.pow(Math.max(lg, 0), 1 / 2.2), b = Math.pow(Math.max(lb, 0), 1 / 2.2);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx > 0 ? (mx - mn) / mx : 0;
  const snow = smoothstep(0.7, 0.85, mn);
  const coloured = smoothstep(0.13, 0.24, sat) * (1 - snow);
  const green = smoothstep(0.02, 0.12, (g - Math.max(r, b)) / (g || 1));
  BIO.grass = coloured * green;
  BIO.dry = coloured * (1 - green);
  BIO.rock = (1 - coloured) * (1 - snow * 0.85);
  BIO.mountain = x < -650 || dsBand(x, z) > 0.1;
  // lush Texas grass stands thick; a dark forest floor and a mountain meadow are thinner
  BIO.fill = BIO.mountain ? 0.85 : 0.55 + 0.4 * smoothstep(0.42, 0.6, g);
  // the colour the ground itself is drawn in (gfx/terrain.js takes the same step), a touch richer
  const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  BIO.r = (lum + (lr - lum) * 0.74) * 0.9; BIO.g = (lum + (lg - lum) * 0.74) * 0.9; BIO.b = (lum + (lb - lum) * 0.74) * 0.9;
  // flowers come in drifts
  const lush = BIO.grass * (BIO.mountain ? 0.5 : smoothstep(0.5, 0.62, g));
  BIO.blue = lush * (0.02 + 0.5 * smoothstep(0.6, 0.74, fbm(x * 0.017 + 7.3, z * 0.017, 2)));
  BIO.gold = lush * (0.02 + 0.32 * smoothstep(0.62, 0.76, fbm(x * 0.021 + 41.7, z * 0.021 + 17.1, 2)));
  return BIO;
}
const pack = (r, g, b) => {
  const q = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(v, 0)) * 255)));
  return q(r) * 65536 + q(g) * 256 + q(b);
};

// buildings, floors and decks, binned so a cell only looks at the few near it
const BIN = 32;
let bins = new Map(), binBig = [], binCount = -1, binAge = 99;
function rebuildBins() {
  bins = new Map(); binBig = [];
  const add = (o, kind) => {
    const rad = Math.hypot(o.halfW, o.halfL), rec = { o, kind };
    if (!(rad < 220)) { binBig.push(rec); return; }
    const x0 = Math.floor((o.cx - rad) / BIN), x1 = Math.floor((o.cx + rad) / BIN), z0 = Math.floor((o.cz - rad) / BIN), z1 = Math.floor((o.cz + rad) / BIN);
    for (let bx = x0; bx <= x1; bx++) for (let bz = z0; bz <= z1; bz++) {
      const key = bx * 65537 + bz;
      let arr = bins.get(key);
      if (!arr) bins.set(key, arr = []);
      arr.push(rec);
    }
  };
  for (const o of BLOCKERS) add(o, 0);
  for (const o of INTERIORS) add(o, 1);
  for (const o of WALKABLES) add(o, 2);
  binCount = BLOCKERS.length + INTERIORS.length + WALKABLES.length; binAge = 0;
}
const _near = [];
function builtAt(x, y, z) {
  for (let i = 0; i < _near.length; i++) {
    const { o, kind } = _near[i], dx = x - o.cx, dz = z - o.cz;
    if (Math.abs(dx * o.cos - dz * o.sin) > o.halfW + 0.5 || Math.abs(dx * o.sin + dz * o.cos) > o.halfL + 0.5) continue;
    if (kind === 0) { if (o.topY > y - 0.3 && o.botY < y + 1.5) return true; }
    else if (kind === 1) { if (o.floorY > y - 4 && o.floorY < y + 8) return true; }
    else if (o.topY > y - 0.4 && o.topY < y + 14) return true;
  }
  return false;
}

// One grid of cells that follows the camera. `first` = its first slot in the shared buffers.
class Ring {
  constructor(cfg, first, seed, rocks, rockFirst) {
    Object.assign(this, cfg);
    this.first = first; this.seed = seed; this.rocks = rocks; this.rockFirst = rockFirst;
    this.ix = new Int32Array(this.n * this.n).fill(0x7fffffff);
    this.iz = new Int32Array(this.n * this.n).fill(0x7fffffff);
    this.queue = [];            // cells to fill: [slot, ix, iz, …], the nearest last
    this.cx = NaN; this.cz = NaN;
  }
  aim(x, z) {
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    if (cx === this.cx && cz === this.cz) return;
    this.cx = cx; this.cz = cz;
    const n = this.n, h = n >> 1, list = [];
    for (let gz = cz - h; gz < cz - h + n; gz++) for (let gx = cx - h; gx < cx - h + n; gx++) {
      const slot = ((gx % n) + n) % n + (((gz % n) + n) % n) * n;
      if (this.ix[slot] !== gx || this.iz[slot] !== gz) list.push([slot, gx, gz, (gx - cx) * (gx - cx) + (gz - cz) * (gz - cz)]);
    }
    list.sort((a, b) => b[3] - a[3]);
    this.queue = list;
  }
}

export function initGroundFx({ scene, renderer }) {
  const cfg = TIERS[GFX.quality];
  // the height map is drawn at every level (the water reads it); the mask only where there is cover
  const maps = initGroundMap({ renderer, scene, terrainMaterial: terrainMaterial(), hideMaterials: [TREE_MAT], maskSize: cfg ? cfg.maskSize : 0, maskHalf: cfg ? cfg.maskHalf : 0, maskReach: cfg ? cfg.far.r : 0 });
  const api = { maps, cover: null, enabled: true, update: (camera, dt) => maps.update(camera, dt, meshHeightAt(camera.position.x, camera.position.z), terrainGroup(), false) };
  window.__groundFx = api;                         // for the console and the test rig (dev/gfxbench.js)
  if (!cfg) return api;

  const near = new Ring(cfg.near, 0, 11, 0, 0);
  const far = new Ring(cfg.far, near.n * near.n * near.slots, 23, cfg.rocks, 0);
  const rings = [near, far];
  const plantCount = far.first + far.n * far.n * far.slots, stoneCount = far.n * far.n * cfg.rocks;

  const make = (base, count, material) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
    const aPos = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    const aSc = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    aPos.setUsage(THREE.DynamicDrawUsage); aSc.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', aPos); g.setAttribute('aSc', aSc);
    g.instanceCount = count;
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;                       // it is always round the camera
    m.castShadow = false; m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.userData.noAO = true;                        // the occlusion and mask passes draw with their own shaders, which cannot place these
    m.renderOrder = 1;
    scene.add(m);
    return { mesh: m, pos: aPos.array, sc: aSc.array, aPos, aSc };
  };
  const plants = make(cardGeometry(), plantCount, coverMaterial(true, paintAtlas()));
  const stones = make(rockGeometry(), stoneCount, coverMaterial(false, null));

  // ---- fill one cell ----
  function fill(ring, slot, ix, iz) {
    ring.ix[slot] = ix; ring.iz[slot] = iz;
    const { cell, slots, r: R } = ring, x0 = ix * cell, z0 = iz * cell, xc = x0 + cell / 2, zc = z0 + cell / 2;
    const P = plants.pos, S = plants.sc, base = (ring.first + slot * slots) * 4;
    const rng = mulberry32((Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(ring.seed, 1274126177)) >>> 0);
    const bio = biomeAt(xc, zc, meshHeightAt(xc, zc));
    const trk = nearestTrackAt(xc, zc, 14 + cell);
    const holes = TERRAIN_HOLES.length > 0;
    _near.length = 0;
    for (let i = 0; i < binBig.length; i++) _near.push(binBig[i]);
    const bx0 = Math.floor(x0 / BIN), bx1 = Math.floor((x0 + cell) / BIN), bz0 = Math.floor(z0 / BIN), bz1 = Math.floor((z0 + cell) / BIN);
    for (let bx = bx0; bx <= bx1; bx++) for (let bz = bz0; bz <= bz1; bz++) { const arr = bins.get(bx * 65537 + bz); if (arr) for (let i = 0; i < arr.length; i++) _near.push(arr[i]); }
    const dense = ring === near;
    const pGrass = bio.grass * bio.fill + bio.rock * (bio.mountain ? 0.14 : 0.05);
    const pDry = bio.dry * (dense ? 0.3 : 0.26), pScrub = bio.dry * (dense ? 0.03 : 0.11);

    // where a thing may stand: off the ballast, off anything built, not on a cliff. Returns its ground height or NaN.
    let slope = 0, edge = 1, bed = 0;
    const stand = (x, z) => {
      edge = 1; bed = 0;
      // the brown track bed reaches about 14 m out: nothing on the ballast, then thin dry weeds, then the land's own cover
      if (trk) { const t = nearestTrackAt(x, z, 14); if (t) { if (t.d < 4.4) return NaN; edge = smoothstep(4.4, 7, t.d); bed = 1 - smoothstep(6, 11, t.d); } }
      const y = meshHeightAt(x, z);
      slope = Math.hypot(meshHeightAt(x + 0.7, z) - y, meshHeightAt(x, z + 0.7) - y) / 0.7;
      if (slope > 0.85) return NaN;
      if (_near.length && builtAt(x, y, z)) return NaN;
      if (holes && inTerrainHole(x, z, 2)) return NaN;
      return y;
    };

    for (let k = 0; k < slots; k++) {
      const o = base + k * 4;
      const x = x0 + rng() * cell, z = z0 + rng() * cell, u = rng(), sz = rng(), v = rng(), rank = rng(), w = rng();
      P[o + 3] = 0;
      if (u >= pGrass + pDry + pScrub) continue;
      const y = stand(x, z);
      if (!(y === y)) continue;
      if (slope > 0.5 && v * 0.35 + 0.5 < slope) continue;        // thinning out as the ground steepens
      let tile = 0, size, tall, r = bio.r, g = bio.g, b = bio.b;
      const shade = 0.86 + 0.3 * v;
      if (u < pGrass) {
        const onRock = bio.rock > 0.5, forest = !bio.mountain && bio.fill < 0.75;
        r *= 1.5; g *= 1.5; b *= 1.15;
        if (w < bio.blue) { tile = 2; size = 0.6 + 0.4 * sz; tall = 0.78; }                       // bluebonnets; lupine in the mountains
        else if (w < bio.blue + bio.gold) { tile = bio.mountain ? 6 : 3; size = 0.6 + 0.45 * sz; tall = 0.8; }
        else {
          const m = (w - bio.blue - bio.gold) / Math.max(0.05, 1 - bio.blue - bio.gold);            // 0…1: which plant of this land's mix
          if (onRock) { size = (dense ? 0.4 : 0.55) + 0.4 * sz; tall = 0.42 + 0.25 * v; }
          else if (bio.mountain) {
            // a San Juan valley meadow: bunch grass, tall grass in seed, ferns, a few flowers, willow scrub
            if (m < 0.48) { size = (dense ? 0.55 : 0.85) + 0.5 * sz; tall = 0.5 + 0.3 * v; }
            else if (m < 0.58) { tile = 5; size = (dense ? 0.5 : 0.7) + 0.4 * sz; tall = 1.0 + 0.35 * v; }
            else if (m < 0.8) { tile = 4; size = (dense ? 0.6 : 0.8) + 0.5 * sz; tall = 0.5 + 0.2 * v; r *= 0.5; g *= 0.62; b *= 0.48; }
            else if (m < 0.91) { tile = 6; size = 0.55 + 0.35 * sz; tall = 0.75; }
            else if (!dense && m < 0.96) { tile = 7; size = 1.0 + 0.8 * sz; tall = 0.55 + 0.15 * v; r *= 0.5; g *= 0.6; b *= 0.5; }
            else { size = (dense ? 0.5 : 0.8) + 0.4 * sz; tall = 0.45 + 0.3 * v; }
          } else if (forest) {
            if (m < 0.45) { size = (dense ? 0.45 : 0.7) + 0.4 * sz; tall = 0.5 + 0.3 * v; }
            else if (m < 0.82) { tile = 4; size = (dense ? 0.6 : 0.85) + 0.5 * sz; tall = 0.5 + 0.2 * v; r *= 0.52; g *= 0.64; b *= 0.5; }
            else { tile = 5; size = 0.6 + 0.4 * sz; tall = 0.95 + 0.3 * v; }
          } else {
            // Texas grassland: mostly bunch grass, a fifth of it tall and in seed, the odd broad-leaved weed
            if (m < 0.76) { size = (dense ? 0.45 : 0.7) + 0.4 * sz; tall = 0.55 + 0.4 * v; }
            else if (m < 0.88) { tile = 5; size = (dense ? 0.5 : 0.7) + 0.4 * sz; tall = 1.0 + 0.4 * v; }
            else if (m < 0.94) { tile = 4; size = 0.55 + 0.4 * sz; tall = 0.45 + 0.2 * v; r *= 0.55; g *= 0.66; b *= 0.52; }
            else { size = (dense ? 0.45 : 0.7) + 0.4 * sz; tall = 0.5 + 0.3 * v; }
          }
        }
        if (onRock) { r = r * 0.6 + 0.07; g = g * 0.6 + 0.085; b = b * 0.6 + 0.03; }               // grass on grey rock is still green
      } else if (u < pGrass + pDry) {
        size = (dense ? 0.4 : 0.55) + 0.4 * sz; tall = 0.5 + 0.3 * v;
        r = r * 0.5 + 0.34; g = g * 0.5 + 0.27; b = b * 0.5 + 0.11;                              // sun-bleached straw
      } else {
        tile = 1; size = 0.9 + 0.8 * sz; tall = 0.62 + 0.14 * v;
        r = r * 0.36 + 0.075; g = g * 0.36 + 0.095; b = b * 0.36 + 0.06;                               // grey-green sage
      }
      if (edge < 1) size *= 0.55 + 0.45 * edge;
      if (bed > 0) { const k = bed * 0.75; r += (0.3 - r) * k; g += (0.27 - g) * k; b += (0.13 - b) * k; }   // weeds in the cinders are dry
      P[o] = x; P[o + 1] = y - size * (0.03 + 0.28 * slope); P[o + 2] = z; P[o + 3] = size;
      S[o] = tile; S[o + 1] = R * (0.55 + 0.45 * rank); S[o + 2] = tall; S[o + 3] = pack(r * shade, g * shade, b * shade);
    }
    plants.aPos.addUpdateRange(base, slots * 4); plants.aSc.addUpdateRange(base, slots * 4);

    if (!ring.rocks) return;
    const Q = stones.pos, T = stones.sc, rb = (ring.rockFirst + slot * ring.rocks) * 4;
    const pStone = Math.min(1, bio.rock * 0.9 + bio.dry * 0.5 + bio.grass * (bio.mountain ? 0.3 : 0.05));
    for (let k = 0; k < ring.rocks; k++) {
      const o = rb + k * 4;
      const x = x0 + rng() * cell, z = z0 + rng() * cell, u = rng(), sz = rng(), v = rng(), rank = rng();
      Q[o + 3] = 0;
      if (u >= pStone) continue;
      const y = stand(x, z);
      if (!(y === y) || edge < 1) continue;
      const big = bio.mountain || bio.rock > 0.5;
      const size = big ? 0.22 + 0.75 * sz * sz * sz : 0.14 + 0.36 * sz * sz;       // most are small; the odd boulder
      const shade = 0.8 + 0.4 * v, gy = 0.2 * shade;
      Q[o] = x; Q[o + 1] = y; Q[o + 2] = z; Q[o + 3] = size;
      T[o] = 0; T[o + 1] = R * (0.55 + 0.45 * rank) * (0.6 + 0.4 * Math.min(1, size * 2)); T[o + 2] = 0.7 + 0.5 * v;
      T[o + 3] = pack(bio.r * shade * 0.75 + gy * 0.4, bio.g * shade * 0.75 + gy * 0.4, bio.b * shade * 0.75 + gy * 0.4);
    }
    stones.aPos.addUpdateRange(rb, ring.rocks * 4); stones.aSc.addUpdateRange(rb, ring.rocks * 4);
  }

  const stats = { filled: 0, waiting: 0, plants: plantCount, stones: stoneCount, bytes: (plantCount + stoneCount) * 32 };
  let showing = true;
  function update(camera, dt) {
    const p = camera.position, groundY = meshHeightAt(p.x, p.z), up = p.y - groundY;
    const on = api.enabled && up < 110 && up > -6;             // not from a plane, not from down in a mine
    maps.update(camera, dt, groundY, terrainGroup(), on);
    if (on !== showing) { showing = on; plants.mesh.visible = stones.mesh.visible = on; }
    if (!on) return;
    binAge += dt;
    if (binCount !== BLOCKERS.length + INTERIORS.length + WALKABLES.length && binAge > 2) rebuildBins();
    let waiting = 0, did = 0;
    const t0 = performance.now();
    for (const ring of rings) {
      ring.aim(p.x, p.z);
      const q = ring.queue;
      // a cell or two a frame keeps up with a train; after a jump, more at once so the ground is not bare for long
      const most = q.length > ring.n * ring.n * 0.4 ? 90 : 14;
      let n = 0;
      while (q.length && n < most && (n < 3 || performance.now() - t0 < 1.2)) { const c = q.pop(); fill(ring, c[0], c[1], c[2]); n++; }
      did += n; waiting += q.length;
      if (n) {
        plants.aPos.needsUpdate = plants.aSc.needsUpdate = true;
        if (ring.rocks) stones.aPos.needsUpdate = stones.aSc.needsUpdate = true;
      }
    }
    stats.filled += did; stats.waiting = waiting;
  }

  api.cover = { plants: plants.mesh, stones: stones.mesh, rings, stats };
  api.update = update;
  api.memoryMB = +((stats.bytes + TILE * TILE * TILES * 4 * 1.34) / 1048576 + maps.memoryMB).toFixed(1);
  return api;
}

let _api = null;
export function startGroundFx(opts) { _api = initGroundFx(opts); return _api; }
export function updateGroundFx(camera, dt) { if (_api) _api.update(camera, dt); }
