// gfx/alpine.js — the small growing things of a high mountain valley: quaking aspens and wildflowers.
// Shared builders (AGENTS.md: one builder per kind of thing, used everywhere). Draw them instanced with TREE_MAT
// (gfx/trees.js), which also makes the aspens' leaves quake in the wind.
//
//   aspenGeometry(seed, gold)      a quaking aspen 8 to 9 m tall: a slim white trunk with dark eyes, a tall narrow
//                                  crown of small leaf masses; green in summer leaf, or the gold of late September
//   aspenGeometryLow(seed, gold)   the same outline in about 40 triangles, for far away
//   flowerPatchGeometry(seed, kind) a patch of wildflowers about 2.4 m across, 0.3 to 0.5 m tall:
//                                  0 blue columbine (Colorado's state flower), 1 red paintbrush, 2 yellow daisies,
//                                  3 purple lupine, 4 a mixed patch
// Sizes: aspen trunks are 0.15 to 0.3 m through and the trees 8 to 15 m tall in the San Juans; columbine stands
// 0.3 to 0.6 m.
import * as THREE from 'three';
import { mergeParts, mulberry32 } from '../util.js';

const BARK = 0xe6e2d3, EYE = 0x2c2a26;
const LEAF = { green: [0x4f8a2e, 0x6fae3c, 0x8cc04a], gold: [0xd79a1c, 0xf0b92a, 0xf6d24a] };

function blob(r, sy, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('uv');
  g.scale(1, sy, 1);
  return g;
}
function tube(r0, r1, h, seg = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, true);
  g.deleteAttribute('uv');
  g.translate(0, h / 2, 0);
  return g;
}

export function aspenGeometry(seed = 1, gold = false) {
  const r = mulberry32(seed * 7919 + (gold ? 13 : 0)), cols = gold ? LEAF.gold : LEAF.green, parts = [];
  const H = 8 + r() * 1.4, lean = (r() - 0.5) * 0.05;
  parts.push({ geo: tube(0.13, 0.06, H * 0.9), color: BARK, rz: lean });
  // the dark eyes where old branches fell away
  for (let i = 0; i < 5; i++) {
    const a = r() * 6.283, y = 0.7 + r() * H * 0.45;
    parts.push({ geo: blob(0.045, 0.55, 0), color: EYE, x: Math.cos(a) * 0.115 - lean * y, y, z: Math.sin(a) * 0.115 });
  }
  // the crown: a tall oval from 40 % of the way up, made lumpy with smaller leaf masses all over it
  const y0 = H * 0.4, cy = (y0 + H) / 2, ry = (H - y0) / 2 + 0.25, rx = 1.25 + r() * 0.25;
  parts.push({ geo: blob(rx * 0.86, ry / (rx * 0.86), 2), color: cols[1], x: -lean * cy, y: cy, ry: r() * 3 });
  for (let i = 0; i < 12; i++) {
    const f = (i + 0.5) / 12, yy = y0 + 0.2 + f * (H - y0 - 0.3), k = Math.sqrt(Math.max(0.05, 1 - ((yy - cy) / ry) ** 2)), a = i * 2.4 + r() * 0.8, out = rx * k * 0.62, rad = (0.5 + 0.38 * k) * (0.85 + r() * 0.3);
    parts.push({ geo: blob(rad, 0.9 + r() * 0.25, 1), color: cols[(i * 2 + (i >> 2)) % 3], x: Math.cos(a) * out - lean * yy, y: yy, z: Math.sin(a) * out, ry: r() * 3 });
  }
  return mergeParts(parts);
}

export function aspenGeometryLow(seed = 1, gold = false) {
  const cols = gold ? LEAF.gold : LEAF.green;
  return mergeParts([
    { geo: tube(0.13, 0.07, 4.2, 4), color: BARK },
    { geo: blob(1.3, 2.1, 0), color: cols[1], y: 6.1 },
  ]);
}

const PETAL = [[0x7f8ff0, 0xf4f4ff], [0xe2402a, 0xf07a3a], [0xf2c21e, 0x7a4a16], [0x7a4fc0, 0xa98be0]];
export function flowerPatchGeometry(seed = 1, kind = 4) {
  const r = mulberry32(seed * 104729 + kind * 31), parts = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 1.2, x = Math.cos(a) * d, z = Math.sin(a) * d, k = kind === 4 ? Math.floor(r() * 4) : kind;
    const h = (k === 3 ? 0.42 : k === 1 ? 0.3 : 0.34) * (0.8 + r() * 0.5), [c0, c1] = PETAL[k];
    parts.push({ geo: tube(0.012, 0.008, h, 3), color: 0x4a7a2c, x, z });                                  // the stem
    parts.push({ geo: blob(0.09, 0.45, 0), color: 0x4f8a34, x: x + 0.04, y: 0.05, z });                    // leaves at its foot
    if (k === 3) { for (let j = 0; j < 3; j++) parts.push({ geo: blob(0.045 - j * 0.008, 1.1, 0), color: j % 2 ? c1 : c0, x, y: h - 0.02 + j * 0.07, z }); }   // a spike of lupine
    else if (k === 1) parts.push({ geo: blob(0.05, 1.5, 0), color: i % 2 ? c1 : c0, x, y: h, z });         // paintbrush: a red brush
    else { parts.push({ geo: blob(0.075, 0.35, 0), color: c0, x, y: h, z }); parts.push({ geo: blob(0.032, 0.7, 0), color: c1, x, y: h + 0.02, z }); }   // a flat flower, its middle
  }
  return mergeParts(parts);
}
