// gfx/city.js — realistic city buildings.
// Procedural facades (no image files): mirrored glass curtain walls, stone
// offices with punched windows, brick low-rises. Each facade is a set of
// PBR maps — colour, roughness/metalness and a night-time "lit windows" map —
// tiled so every window is the same real-world size on any building.
// Towers are assembled from a podium, a shaft, set-backs and a crown, so a
// skyline reads like a real downtown instead of coloured boxes.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

const CELLS = 8;            // windows per texture tile, each way
const PX = 64;              // pixels per window cell
const BAY = 3.2;            // world width of one window bay
const FLOOR = 3.5;          // world height of one storey

function canvas() {
  const c = document.createElement('canvas');
  c.width = c.height = CELLS * PX;
  return [c, c.getContext('2d')];
}
function toTex(c, srgb) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

// ORM convention used by three: roughness = G, metalness = B
function orm(rough, metal) { return rgb(255, rough * 255, metal * 255); }

function litWindows(ctx, rng, x0, y0, w, h, chance) {
  if (rng() > chance) return;
  const warm = rng();
  const v = 0.45 + rng() * 0.55;
  const col = warm < 0.7 ? [255, 214, 150] : warm < 0.9 ? [255, 240, 215] : [190, 220, 255];
  ctx.fillStyle = rgb(col[0] * v, col[1] * v, col[2] * v);
  ctx.fillRect(x0, y0, w, h);
  if (rng() < 0.5) {           // blinds half drawn
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x0, y0, w, h * (0.25 + rng() * 0.4));
  }
}

function facade(style, seed) {
  const rng = mulberry32(seed);
  const [cc, c] = canvas();
  const [oc, o] = canvas();
  const [ec, e] = canvas();
  e.fillStyle = '#000'; e.fillRect(0, 0, ec.width, ec.height);

  if (style === 'glass') {
    c.fillStyle = rgb(150, 170, 182); c.fillRect(0, 0, cc.width, cc.height);
    o.fillStyle = orm(0.45, 0.6); o.fillRect(0, 0, oc.width, oc.height);
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const x = i * PX, y = j * PX;
      const t = 0.82 + rng() * 0.3;                       // pane-to-pane tint variation
      c.fillStyle = rgb(74 * t, 104 * t, 124 * t);
      c.fillRect(x + 2, y + 9, PX - 4, PX - 11);          // vision glass
      c.fillStyle = rgb(52 * t, 72 * t, 88 * t);
      c.fillRect(x + 2, y + 2, PX - 4, 7);                // spandrel band at the slab
      o.fillStyle = orm(0.04 + rng() * 0.05, 0.92);
      o.fillRect(x + 2, y + 2, PX - 4, PX - 4);
      litWindows(e, rng, x + 3, y + 10, PX - 6, PX - 13, 0.3);
    }
  } else if (style === 'office') {
    c.fillStyle = rgb(196, 188, 172); c.fillRect(0, 0, cc.width, cc.height);
    // subtle stone panel joints + weathering
    for (let k = 0; k < 900; k++) {
      c.fillStyle = `rgba(${rng() < 0.5 ? 0 : 255},${rng() < 0.5 ? 0 : 255},${rng() < 0.5 ? 0 : 255},0.025)`;
      c.fillRect(rng() * cc.width, rng() * cc.height, 2 + rng() * 26, 1 + rng() * 5);
    }
    o.fillStyle = orm(0.86, 0.0); o.fillRect(0, 0, oc.width, oc.height);
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const x = i * PX, y = j * PX;
      c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x, y, PX, 1); c.fillRect(x, y, 1, PX);
      c.fillStyle = rgb(120, 114, 104); c.fillRect(x + 11, y + 13, PX - 22, PX - 24);   // recess shadow
      c.fillStyle = rgb(48, 64, 78); c.fillRect(x + 13, y + 15, PX - 26, PX - 28);      // glass
      c.fillStyle = rgb(176, 170, 158); c.fillRect(x + 9, y + PX - 12, PX - 18, 3);     // sill
      o.fillStyle = orm(0.06, 0.85); o.fillRect(x + 13, y + 15, PX - 26, PX - 28);
      litWindows(e, rng, x + 13, y + 15, PX - 26, PX - 28, 0.34);
    }
  } else {                                                // brick
    c.fillStyle = rgb(128, 70, 54); c.fillRect(0, 0, cc.width, cc.height);
    for (let y = 0; y < cc.height; y += 4) {
      for (let x = (y / 4) % 2 ? -6 : 0; x < cc.width; x += 12) {
        const t = 0.82 + rng() * 0.36;
        c.fillStyle = rgb(132 * t, 72 * t, 56 * t);
        c.fillRect(x + 0.5, y + 0.5, 11, 3);
      }
    }
    o.fillStyle = orm(0.9, 0.0); o.fillRect(0, 0, oc.width, oc.height);
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const x = i * PX, y = j * PX;
      c.fillStyle = rgb(206, 198, 180); c.fillRect(x + 14, y + 12, PX - 28, 4);          // stone lintel
      c.fillStyle = rgb(228, 224, 214); c.fillRect(x + 15, y + 16, PX - 30, PX - 28);    // white frame
      c.fillStyle = rgb(44, 58, 70); c.fillRect(x + 18, y + 19, PX - 36, PX - 34);       // glass
      c.fillStyle = rgb(228, 224, 214); c.fillRect(x + 18, y + 19 + (PX - 34) / 2 - 1, PX - 36, 2);
      o.fillStyle = orm(0.08, 0.8); o.fillRect(x + 18, y + 19, PX - 36, PX - 34);
      litWindows(e, rng, x + 18, y + 19, PX - 36, PX - 34, 0.4);
    }
  }
  return { map: toTex(cc, true), orm: toTex(oc, false), emissive: toTex(ec, true) };
}

const NIGHT_MATS = [];
const cache = new Map();

// style: 'glass' | 'office' | 'brick'; tint multiplies the facade colour
export function facadeMaterial(style, tint = 0xffffff, variant = 0) {
  const key = style + tint + '_' + variant;
  if (cache.has(key)) return cache.get(key);
  const baseKey = style + '_' + variant;
  if (!cache.has(baseKey)) cache.set(baseKey, facade(style, 1000 + variant * 77 + style.length));
  const f = cache.get(baseKey);
  const mat = new THREE.MeshStandardMaterial({
    map: f.map, roughnessMap: f.orm, metalnessMap: f.orm, roughness: 1, metalness: 1,
    emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0, color: tint,
  });
  mat.envMapIntensity = style === 'glass' ? 1.35 : 1.0;
  NIGHT_MATS.push(mat);
  cache.set(key, mat);
  return mat;
}

export const ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.92, metalness: 0.05 });
export const TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.45, metalness: 0.7 });
const BEACON_MAT = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 0 });

// windows glow as it gets dark (called every frame from gfx/realism.js)
export function setCityNight(night) {
  const k = Math.max(0, (night - 0.25) / 0.75);
  for (const m of NIGHT_MATS) m.emissiveIntensity = k * 2.4;
  BEACON_MAT.emissiveIntensity = k * 6;
}

// a box whose four walls tile the facade at real-world scale; top/bottom use the roof material
export function facadeBox(w, h, d, mat, roofMat = ROOF_MAT) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const rep = (len, unit) => Math.max(1, Math.round(len / unit)) / CELLS;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const faces = [[d, h], [d, h], null, null, [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    if (!faces[f]) continue;
    const ru = rep(faces[f][0], BAY), rv = rep(faces[f][1], FLOOR);
    const off = (f * 0.37) % 1;                           // each face starts at a different window column
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * ru + off, uv.getY(i) * rv);
    }
  }
  const m = new THREE.Mesh(g, [mat, mat, roofMat, roofMat, mat, mat]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function plain(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// A full tower. Returns a Group standing on y = 0, centred on x/z.
// crown: 'flat' | 'step' | 'spire' | 'slab'
export function buildTower({ w, d, h, style = 'glass', tint = 0xffffff, variant = 0, crown = 'flat', seed = 1, podium = true }) {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  const main = facadeMaterial(style, tint, variant);
  let y = 0;
  if (podium && h > 30) {
    const ph = FLOOR * (2 + Math.floor(rng() * 2));
    const p = facadeBox(w + 3, ph, d + 3, facadeMaterial('office', 0xffffff, variant % 2));
    p.position.y = ph / 2; grp.add(p);
    const cap = plain(w + 3.5, 0.5, d + 3.5, TRIM_MAT);
    cap.position.y = ph + 0.25; grp.add(cap);
    y = ph;
  }
  const setback = h > 55 && rng() < 0.75;
  const h1 = setback ? (h - y) * (0.6 + rng() * 0.15) : h - y;
  const shaft = facadeBox(w, h1, d, main);
  shaft.position.y = y + h1 / 2; grp.add(shaft);
  y += h1;
  let tw = w, td = d;
  if (setback) {
    tw = w * 0.74; td = d * 0.74;
    const ox = (rng() - 0.5) * (w - tw) * 0.8, oz = (rng() - 0.5) * (d - td) * 0.8;
    const h2 = h - y;
    const up = facadeBox(tw, h2, td, main);
    up.position.set(ox, y + h2 / 2, oz); grp.add(up);
    const lip = plain(w + 0.5, 0.45, d + 0.5, TRIM_MAT);
    lip.position.y = y + 0.2; grp.add(lip);
    y += h2;
    grp.userData.topX = ox; grp.userData.topZ = oz;
  }
  const tx = grp.userData.topX || 0, tz = grp.userData.topZ || 0;
  // parapet
  const par = plain(tw + 0.5, 0.9, td + 0.5, TRIM_MAT);
  par.position.set(tx, y + 0.45, tz); grp.add(par);
  if (crown === 'step') {
    let cw = tw * 0.72, cd = td * 0.72, cy = y;
    for (let i = 0; i < 3; i++) {
      const ch = FLOOR * (i === 2 ? 2.4 : 1.2);
      const c = facadeBox(cw, ch, cd, main);
      c.position.set(tx, cy + ch / 2, tz); grp.add(c);
      cy += ch; cw *= 0.62; cd *= 0.62;
    }
    y = cy;
  } else if (crown === 'slab') {
    const c = plain(tw * 0.16, h * 0.14, td * 0.9, TRIM_MAT);
    c.position.set(tx + tw * 0.3, y + h * 0.07, tz); grp.add(c);
    y += h * 0.14;
  } else {
    // rooftop mechanical penthouse + cooling units
    const mech = plain(tw * 0.5, 2.6, td * 0.5, ROOF_MAT);
    mech.position.set(tx, y + 1.3, tz); grp.add(mech);
    for (let i = 0; i < 3; i++) {
      const u = plain(1.8, 1.2, 1.8, TRIM_MAT);
      u.position.set(tx + (rng() - 0.5) * tw * 0.75, y + 0.6, tz + (rng() < 0.5 ? -1 : 1) * td * 0.36);
      grp.add(u);
    }
    y += 2.6;
  }
  if (crown === 'spire' || crown === 'step') {
    const sh = h * 0.2;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, sh, 8), TRIM_MAT);
    s.position.set(tx, y + sh / 2, tz); s.castShadow = true; grp.add(s);
    y += sh;
  }
  if (h > 40) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), BEACON_MAT);
    b.position.set(tx, y + 0.4, tz); grp.add(b);
  }
  grp.userData.height = y;
  return grp;
}

// a low/mid-rise block with a parapet and roof clutter
export function buildBlock({ w, d, h, style = 'brick', tint = 0xffffff, variant = 0, seed = 1 }) {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  const body = facadeBox(w, h, d, facadeMaterial(style, tint, variant));
  body.position.y = h / 2; grp.add(body);
  const par = plain(w + 0.4, 0.7, d + 0.4, style === 'brick' ? ROOF_MAT : TRIM_MAT);
  par.position.y = h + 0.35; grp.add(par);
  // ground-floor shopfront band
  const shop = plain(w + 0.15, 0.5, d + 0.15, TRIM_MAT);
  shop.position.y = FLOOR; grp.add(shop);
  for (let i = 0; i < 2; i++) {
    const u = plain(1.6 + rng(), 1.1, 1.6 + rng(), TRIM_MAT);
    u.position.set((rng() - 0.5) * w * 0.6, h + 0.55, (rng() - 0.5) * d * 0.6); grp.add(u);
  }
  if (rng() < 0.35) {                                       // rooftop water tank
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 14), new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.9 }));
    t.position.set(w * 0.22, h + 2.6, -d * 0.2); t.castShadow = true; grp.add(t);
  }
  return grp;
}
