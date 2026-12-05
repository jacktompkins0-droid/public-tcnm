// coachkit.js — painted car sides with real window openings.
//
// A car side is one flat wall with a picture on it: the paint scheme, doors, panel
// seams, numbers and dirt are drawn once on a canvas, and the windows are punched
// out of it, so they have rounded corners and a gasket and you can see through them
// to the seats. A second, plain picture with the same holes lines the wall on the
// inside. Two pictures are made per car type (one for each side) so numbers read
// the right way round on both.
//
// The pictures are painted late and not kept. A side is 2048 pixels long, there are four pictures for each car type
// and about a hundred car types, and painting them all while the game loaded held 0.9 GB of canvases, most of them
// for cars the player never goes near. Now a picture is painted the first time the graphics card asks for it (the
// first time anything wearing it is drawn), and its canvas is given back the moment the card has its copy. If the
// picture is ever asked for again (the graphics context was lost and restored, a second renderer, a texture that was
// disposed) it is simply painted again: every paint function draws the same thing each time it is called.
import * as THREE from 'three';

const cache = new Map();
export const PAINT_STATS = { painted: 0, alive: 0, ms: 0 };          // how many pictures have been painted, how many canvases are held now
const KEEP_MS = 250;                                                 // an unclaimed canvas is given back after this long

// Two textures (the outside picture and the lining) whose canvases come from one paint() -> { out, ins }.
function latePair(W, H, paint) {
  const held = { out: null, ins: null };
  let timer = 0;
  const drop = (k) => { const c = held[k]; if (c) { c.width = c.height = 0; held[k] = null; PAINT_STATS.alive--; } };
  const need = (k) => {
    if (!held[k]) {
      const t0 = performance.now(), fresh = paint();
      for (const j of ['out', 'ins']) { if (held[j]) fresh[j].width = fresh[j].height = 0; else { held[j] = fresh[j]; PAINT_STATS.alive++; } }
      PAINT_STATS.painted++; PAINT_STATS.ms += performance.now() - t0;
      clearTimeout(timer);
      timer = setTimeout(() => { drop('out'); drop('ins'); }, KEEP_MS);   // (whichever of the two the card never asked for)
    }
    return held[k];
  };
  const tex = (k) => {
    const t = new THREE.CanvasTexture(null);
    // three.js reads texture.image (which is texture.source.data) only when it sends the picture to the card
    Object.defineProperty(t.source, 'data', { configurable: true, enumerable: true, get: () => need(k), set() {} });
    t.onUpdate = () => drop(k);                                          // called by three.js right after the upload
    t.userData.late = { width: W, height: H };                           // its size, for tools that must not make it paint
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  return { out: tex('out'), ins: tex('ins') };
}

// spec: { key, z0, z1, y0, y1, px = 2048, paint(g, api, frontRight), lining = '#d8d2c6', noLining,
//         cut(g, api) — optional: fill the parts of the wall that do not exist }
// api:  X(z), Y(y), M (pixels per metre), rect(z0, z1, y0, y1) -> [x, y, w, h],
//       window(z0, z1, y0, y1, r): gasket + opening
function build(spec) {
  const { z0, z1, y0, y1 } = spec;
  const W = spec.px || 2048, H = Math.max(64, Math.round(W * (y1 - y0) / (z1 - z0)));
  const paintSide = (frontRight) => {
    const out = document.createElement('canvas'), ins = document.createElement('canvas');
    out.width = ins.width = W; out.height = ins.height = H;
    const g = out.getContext('2d'), gi = ins.getContext('2d');
    const X = (z) => (frontRight ? (z - z0) : (z1 - z)) / (z1 - z0) * W;
    const Y = (y) => H - (y - y0) / (y1 - y0) * H;
    const M = W / (z1 - z0);
    const rect = (a, b, c, d) => [Math.min(X(a), X(b)), Y(d), Math.abs(X(b) - X(a)), Y(c) - Y(d)];
    const holes = [];
    const round = (ctx, x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    };
    const window = (a, b, c, d, r = 0.09) => holes.push([...rect(a, b, c, d), r * M]);
    gi.fillStyle = spec.lining || '#d8d2c6'; gi.fillRect(0, 0, W, H);
    gi.fillStyle = 'rgba(0,0,0,0.12)'; gi.fillRect(0, H * 0.62, W, H * 0.38);       // darker below the windows
    spec.paint(g, { X, Y, M, W, H, rect, window, round }, frontRight);
    for (const [x, y, w, h, r] of holes) {
      // black rubber gasket and a bright trim line, then the opening itself
      g.strokeStyle = '#06080a'; g.lineWidth = 0.05 * M; round(g, x, y, w, h, r); g.stroke();
      g.strokeStyle = 'rgba(200,208,216,0.55)'; g.lineWidth = 1.5; round(g, x - 0.035 * M, y - 0.035 * M, w + 0.07 * M, h + 0.07 * M, r + 0.035 * M); g.stroke();
      gi.strokeStyle = '#8f8a80'; gi.lineWidth = 0.05 * M; round(gi, x, y, w, h, r); gi.stroke();
      for (const ctx of [g, gi]) {
        ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; round(ctx, x, y, w, h, r); ctx.fill(); ctx.restore();
      }
    }
    // parts of the wall that are simply not there (spec.cut fills them; both pictures lose them)
    if (spec.cut) {
      for (const ctx of [g, gi]) {
        ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
        spec.cut(ctx, { X, Y, M, W, H, rect });
        ctx.restore();
      }
    }
    return { out, ins };
  };
  const make = (frontRight) => {
    const pic = latePair(W, H, () => paintSide(frontRight));
    const outer = new THREE.MeshPhysicalMaterial({ map: pic.out, alphaTest: 0.5, roughness: 0.4, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    outer.envMapIntensity = 1.1;
    const lin = pic.ins;
    const inner = new THREE.MeshStandardMaterial({ map: lin, alphaTest: 0.5, roughness: 0.9, metalness: 0, emissive: 0xffffff, emissiveMap: lin, emissiveIntensity: 0.4 });
    return { outer, inner };
  };
  // the +x side is seen from outside with the car's front on the viewer's left
  return { plus: make(false), minus: make(true) };
}

// Adds both painted sides (and their inside lining) to `group`.
export function addPaintedSides(group, spec, halfW, liningInset = 0.05) {
  let mats = cache.get(spec.key);
  if (!mats) { mats = build(spec); cache.set(spec.key, mats); }
  const { z0, z1, y0, y1 } = spec;
  group.userData.noRecolor = true;      // its paint is a picture: "Build Your Train" colours cannot repaint it
  for (const s of [1, -1]) {
    const m = s > 0 ? mats.plus : mats.minus;
    const u0 = s > 0 ? 1 : 0, u1 = s > 0 ? 0 : 1;
    const wall = (x, mat, flip) => {
      const g = new THREE.BufferGeometry();
      const n = flip ? -s : s;
      g.setAttribute('position', new THREE.Float32BufferAttribute([x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u1, 0, u1, 1, u0, 1], 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([n, 0, 0, n, 0, 0, n, 0, 0, n, 0, 0], 3));
      g.setIndex((s > 0) !== flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = !flip;
      group.add(mesh);
    };
    wall(s * halfW, m.outer, false);
    if (!spec.noLining) wall(s * (halfW - liningInset), m.inner, true);
  }
}

// a strip swept along z through [x, y] points, facing away from `inside`; smooth across
// the points, or (flat = true) a flat plate between each pair with a sharp crease
export function sweepGeo(profile, z0, z1, inside, flat = false) {
  const pos = [], idx = [];
  if (flat) {
    for (let i = 0; i + 1 < profile.length; i++) {
      const [xa, ya] = profile[i], [xb, yb] = profile[i + 1], a = i * 4;
      pos.push(xa, ya, z0, xa, ya, z1, xb, yb, z0, xb, yb, z1);
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  } else {
    profile.forEach(([x, y]) => { pos.push(x, y, z0, x, y, z1); });
    for (let i = 0; i + 1 < profile.length; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const p = g.attributes.position, ix = g.index.array;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.addVectors(a, b).add(c).multiplyScalar(1 / 3).sub(inside);
    if (n.dot(m) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  g.computeVertexNormals();
  return g;
}
