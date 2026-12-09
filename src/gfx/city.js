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
  } else if (style === 'shop') {
    // street-level shopfronts: big display windows, a door every few bays, a
    // signboard band over the glass and a dark kick plate at the pavement
    c.fillStyle = rgb(58, 56, 54); c.fillRect(0, 0, cc.width, cc.height);
    o.fillStyle = orm(0.8, 0.0); o.fillRect(0, 0, oc.width, oc.height);
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const x = i * PX, y = j * PX;
      const door = (i + j * 3) % 4 === 1;
      const hue = rng();
      // signboard band (painted timber / metal panel, a different colour per shop)
      const band = hue < 0.25 ? [142, 44, 38] : hue < 0.5 ? [34, 70, 92] : hue < 0.7 ? [40, 82, 58] : hue < 0.85 ? [196, 166, 82] : [28, 28, 30];
      c.fillStyle = rgb(band[0], band[1], band[2]); c.fillRect(x, y + 3, PX, 12);
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x + 8, y + 7, PX - 16, 4);      // lettering, far too small to read
      c.fillStyle = rgb(36, 34, 34); c.fillRect(x, y + 15, PX, 2);
      // glass, with the things on show behind it (rails of clothes, shelves, a counter)
      c.fillStyle = rgb(66, 84, 96); c.fillRect(x + 3, y + 18, PX - 6, PX - 26);
      o.fillStyle = orm(0.1, 0.55); o.fillRect(x + 3, y + 18, PX - 6, PX - 26);
      if (!door) {
        for (let k = 0; k < 5; k++) {
          const sh = rng();
          c.fillStyle = sh < 0.3 ? rgb(150, 120, 96) : sh < 0.6 ? rgb(110, 128, 140) : rgb(168, 158, 132);
          c.fillRect(x + 6 + rng() * (PX - 22), y + PX - 14 - rng() * 16, 4 + rng() * 10, 6 + rng() * 14);
        }
        c.fillStyle = 'rgba(210,225,235,0.22)';                                         // a streak of reflected sky
        c.beginPath(); c.moveTo(x + 6, y + 18); c.lineTo(x + 22, y + 18); c.lineTo(x + 10, y + PX - 8); c.lineTo(x + 3, y + PX - 8); c.fill();
      }
      c.fillStyle = rgb(200, 198, 190);                                                 // mullions
      if (door) { c.fillRect(x + 19, y + 18, 2, PX - 18); c.fillRect(x + PX - 21, y + 18, 2, PX - 18); c.fillRect(x + 19, y + 24, PX - 40, 2); }
      else c.fillRect(x + PX / 2 - 1, y + 18, 2, PX - 26);
      // kick plate
      c.fillStyle = rgb(44, 44, 46); c.fillRect(x, y + PX - 8, PX, 8);
      if (door) { c.fillStyle = rgb(66, 84, 96); c.fillRect(x + 21, y + PX - 8, PX - 42, 8); }
      // shops stay lit late
      if (rng() < 0.8) {
        const v = 0.55 + rng() * 0.45, warm = rng() < 0.75;
        e.fillStyle = warm ? rgb(255 * v, 206 * v, 138 * v) : rgb(190 * v, 225 * v, 255 * v);
        e.fillRect(x + 3, y + 18, PX - 6, PX - 26);
        e.fillStyle = 'rgba(0,0,0,0.35)';                                                // things in the window
        for (let k = 0; k < 4; k++) e.fillRect(x + 5 + rng() * (PX - 18), y + PX - 22 - rng() * 14, 4 + rng() * 9, 8 + rng() * 14);
      }
      e.fillStyle = rgb(band[0] * 0.5 + 60, band[1] * 0.5 + 50, band[2] * 0.5 + 40); e.fillRect(x + 8, y + 7, PX - 16, 4);
    }
  } else if (style === 'flats') {
    // (Dec 2026) apartment walls (gfx/apartment.js): smooth light render, and in every bay a tall window with a pale
    // frame, curtains drawn back to the sides in a different colour per home, and a sill. Tinted per building.
    c.fillStyle = rgb(232, 226, 214); c.fillRect(0, 0, cc.width, cc.height);
    for (let k = 0; k < 700; k++) {                                                      // a little weathering in the render
      c.fillStyle = `rgba(${rng() < 0.5 ? 0 : 255},${rng() < 0.5 ? 0 : 255},${rng() < 0.5 ? 0 : 255},0.02)`;
      c.fillRect(rng() * cc.width, rng() * cc.height, 2 + rng() * 20, 1 + rng() * 4);
    }
    o.fillStyle = orm(0.88, 0.0); o.fillRect(0, 0, oc.width, oc.height);
    const CURT = [[196, 84, 64], [74, 110, 150], [210, 180, 120], [120, 150, 104], [236, 232, 220], [150, 96, 140], [90, 90, 96]];
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const x = i * PX, y = j * PX;
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, y + PX - 3, PX, 2);               // the floor slab's line
      c.fillStyle = rgb(206, 200, 190); c.fillRect(x + 9, y + 9, PX - 18, PX - 17);      // the frame
      c.fillStyle = rgb(52, 66, 78); c.fillRect(x + 12, y + 12, PX - 24, PX - 23);       // the glass
      c.fillStyle = 'rgba(190,215,230,0.18)'; c.fillRect(x + 12, y + 12, 10, PX - 23);   // a streak of sky
      const cu = CURT[Math.floor(rng() * CURT.length)];
      c.fillStyle = rgb(cu[0], cu[1], cu[2]); c.fillRect(x + 12, y + 12, 6, PX - 23); c.fillRect(x + PX - 18, y + 12, 6, PX - 23);
      c.fillStyle = rgb(200, 196, 186); c.fillRect(x + PX / 2 - 1, y + 12, 2, PX - 23);   // the middle mullion
      c.fillStyle = rgb(180, 176, 166); c.fillRect(x + 7, y + PX - 9, PX - 14, 3);        // sill
      o.fillStyle = orm(0.08, 0.7); o.fillRect(x + 12, y + 12, PX - 24, PX - 23);
      if (rng() < 0.42) {                                                                 // homes are lit in the evening
        const warm = rng(), v = 0.5 + rng() * 0.5;
        const col = warm < 0.8 ? [255, 206, 140] : warm < 0.93 ? [255, 236, 210] : [180, 210, 255];
        e.fillStyle = rgb(col[0] * v, col[1] * v, col[2] * v); e.fillRect(x + 18, y + 12, PX - 36, PX - 23);
        e.fillStyle = rgb(cu[0] * v * 0.7, cu[1] * v * 0.7, cu[2] * v * 0.7); e.fillRect(x + 12, y + 12, 6, PX - 23); e.fillRect(x + PX - 18, y + 12, 6, PX - 23);
      }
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
export function facadeMaterial(style, tint = 0xffffff, variant = 0, vertexTint = false) {
  const key = style + tint + '_' + variant + (vertexTint ? '_vc' : '');
  if (cache.has(key)) return cache.get(key);
  const baseKey = style + '_' + variant;
  if (!cache.has(baseKey)) cache.set(baseKey, facade(style, 1000 + variant * 77 + style.length));
  const f = cache.get(baseKey);
  const mat = new THREE.MeshStandardMaterial({
    map: f.map, roughnessMap: f.orm, metalnessMap: f.orm, roughness: 1, metalness: 1,
    emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0, color: tint,
    vertexColors: vertexTint,
  });
  mat.envMapIntensity = style === 'glass' ? 1.35 : 1.0;
  NIGHT_MATS.push(mat);
  cache.set(key, mat);
  return mat;
}

export const ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.92, metalness: 0.05 });
const TANK_MAT = new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.9 });
export const TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.45, metalness: 0.7 });
const BEACON_MAT = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 0 });

// windows glow as it gets dark (called every frame from gfx/realism.js)
export function setCityNight(night) {
  const k = Math.max(0, (night - 0.25) / 0.75);
  for (const m of NIGHT_MATS) m.emissiveIntensity = k * 2.4 * (m.userData.nightGain || 1);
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
  m.userData.cityStatic = true;       // may be folded into a neighbourhood mesh (batchCityStatics)
  return m;
}

function plain(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.cityStatic = true;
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
    s.position.set(tx, y + sh / 2, tz); s.castShadow = true; s.userData.cityStatic = true; grp.add(s);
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
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 14), TANK_MAT);
    t.position.set(w * 0.22, h + 2.6, -d * 0.2); t.castShadow = true; t.userData.cityStatic = true; grp.add(t);
  }
  return grp;
}

// ---------------------------------------------------------------------------------
// CityBatch — a whole district as a handful of meshes.
// Every wall that uses the same facade texture goes into ONE mesh (each
// building's tint rides on vertex colours), and all the roofs, ledges, awnings
// and street furniture share a few more. Three hundred buildings then cost a
// dozen draw calls instead of a few thousand.
const SIGN_WORDS = [
  ['TACOS', '#b3261e', '#fff3d6'], ['BBQ', '#3a2418', '#ffd27a'], ['COFFEE', '#2f4a3a', '#f4ead2'], ['RECORDS', '#16161a', '#ff5fa2'],
  ['GUITARS', '#1d3557', '#f1faee'], ['BOOTS', '#6b3f1d', '#ffe9c4'], ['DINER', '#c1121f', '#ffffff'], ['HOTEL', '#101820', '#f2c14e'],
  ['BOOKS', '#264653', '#e9c46a'], ['PIZZA', '#1b5e20', '#fff8e1'], ['LIVE MUSIC', '#1a1a2e', '#4cc9f0'], ['BAKERY', '#f2e8cf', '#6a3d1a'],
  ['PHARMACY', '#ffffff', '#1b7f3b'], ['BANK', '#e9ecef', '#1d3557'], ['CINEMA', '#7b0d1e', '#ffd166'], ['TEX-MEX', '#e76f51', '#fff1d0'],
  ['BARBER', '#f8f9fa', '#c1121f'], ['MARKET', '#2a9d8f', '#ffffff'], ['ARCADE', '#3a0ca3', '#f72585'], ['ICE CREAM', '#ffd6e0', '#7b2d5b'],
];
const SIGN_COLS = 4, SIGN_ROWS = 5;
let signMatCache = null;
function signMaterial() {
  if (signMatCache) return signMatCache;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  const cw = c.width / SIGN_COLS, ch = c.height / SIGN_ROWS;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGN_WORDS.forEach(([word, bg, fg], i) => {
    const x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * ch;
    g.fillStyle = bg; g.fillRect(x, y, cw, ch);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, cw - 18, ch - 18);
    g.fillStyle = fg;
    let px = 76;
    g.font = `bold ${px}px Arial, Helvetica, sans-serif`;
    while (g.measureText(word).width > cw - 44 && px > 20) { px -= 4; g.font = `bold ${px}px Arial, Helvetica, sans-serif`; }
    g.fillText(word, x + cw / 2, y + ch / 2 + 3);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  signMatCache = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6, metalness: 0,
  });
  signMatCache.userData.nightGain = 0.75;
  NIGHT_MATS.push(signMatCache);
  return signMatCache;
}
export const SIGN_COUNT = SIGN_WORDS.length;

// --- ground surfaces: asphalt, paving slabs, ballast gravel, lawn ----------------
// Tiled in WORLD space (uv = x,z / tile metres), so a street keeps the same
// grain from one end to the other however it was pieced together.
export const GROUND_TILE = { asphalt: 9, paving: 3, gravel: 5, lawn: 7 };
const groundMats = new Map();
export function groundMaterial(kind) {
  if (groundMats.has(kind)) return groundMats.get(kind);
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const rng = mulberry32(kind.length * 7919 + 13);
  const speck = (count, lo, hi, size) => {
    for (let k = 0; k < count; k++) {
      const v = lo + rng() * (hi - lo);
      g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},${0.25 + rng() * 0.5})`;
      const sz = size * (0.5 + rng());
      g.fillRect(rng() * N, rng() * N, sz, sz);
    }
  };
  let rough = 0.9;
  if (kind === 'asphalt') {
    g.fillStyle = 'rgb(205,205,205)'; g.fillRect(0, 0, N, N);
    speck(5200, 150, 255, 1.6);                                       // aggregate
    for (let k = 0; k < 9; k++) {                                     // worn patches
      g.fillStyle = `rgba(${rng() < 0.5 ? 120 : 250},${rng() < 0.5 ? 120 : 250},${rng() < 0.5 ? 120 : 250},0.07)`;
      g.beginPath(); g.ellipse(rng() * N, rng() * N, 20 + rng() * 50, 10 + rng() * 26, rng() * 3, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 1;            // hairline cracks
    for (let k = 0; k < 5; k++) {
      let x = rng() * N, y = rng() * N;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 9; j++) { x += (rng() - 0.5) * 34; y += (rng() - 0.3) * 26; g.lineTo(x, y); }
      g.stroke();
    }
    rough = 0.93;
  } else if (kind === 'paving') {
    g.fillStyle = 'rgb(232,232,232)'; g.fillRect(0, 0, N, N);
    const H = N / 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {         // four slabs, each a touch different
      const v = 214 + rng() * 38;
      g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
      g.fillRect(i * H + 1, j * H + 1, H - 2, H - 2);
    }
    speck(2600, 170, 255, 1.4);
    g.fillStyle = 'rgba(70,70,70,0.75)';                              // joints
    for (let i = 0; i < 2; i++) { g.fillRect(i * H, 0, 1.5, N); g.fillRect(0, i * H, N, 1.5); }
    rough = 0.88;
  } else if (kind === 'gravel') {
    g.fillStyle = 'rgb(176,176,176)'; g.fillRect(0, 0, N, N);
    for (let k = 0; k < 4200; k++) {                                  // stones
      const v = 110 + rng() * 145;
      g.fillStyle = `rgb(${v | 0},${(v * 0.97) | 0},${(v * 0.93) | 0})`;
      g.beginPath(); g.ellipse(rng() * N, rng() * N, 1.2 + rng() * 2.2, 1 + rng() * 1.8, rng() * 3, 0, 7); g.fill();
    }
    rough = 0.97;
  } else {                                                            // lawn
    g.fillStyle = 'rgb(214,214,214)'; g.fillRect(0, 0, N, N);
    for (let k = 0; k < 6000; k++) {
      const v = 150 + rng() * 105;
      g.strokeStyle = `rgba(${(v * 0.9) | 0},${v | 0},${(v * 0.8) | 0},0.5)`;
      const x = rng() * N, y = rng() * N;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 3, y - 2 - rng() * 4); g.stroke();
    }
    rough = 0.95;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: rough, metalness: 0 });
  groundMats.set(kind, mat);
  return mat;
}

const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _be = new THREE.Euler();
const _bp = new THREE.Vector3(), _bs = new THREE.Vector3(), _bn = new THREE.Matrix3(), _bv = new THREE.Vector3();
const _bc = new THREE.Color();

export class CityBatch {
  constructor() { this.buckets = new Map(); }

  _bucket(key, mat) {
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, b = { mat, pos: [], norm: [], uv: [], col: [] });
    return b;
  }
  _plainBucket(kind) {
    if (kind === 'metal') return this._bucket('metal', CityBatch.METAL);
    if (kind === 'glow') return this._bucket('glow', CityBatch.GLOW);
    if (kind === 'glass') return this._bucket('glass', CityBatch.GLASS);
    if (GROUND_TILE[kind]) return this._bucket(kind, groundMaterial(kind));
    return this._bucket('matte', CityBatch.MATTE);
  }

  // one wall quad: a..b along the base, h tall, facing (nx, nz). u0..u1 / v0..v1 tile the facade
  _wall(b, ax, az, bx, bz, y, h, nx, nz, u0, u1, v0, v1, r, g, bl) {
    b.pos.push(ax, y, az, bx, y, bz, bx, y + h, bz, ax, y, az, bx, y + h, bz, ax, y + h, az);
    b.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let k = 0; k < 6; k++) { b.norm.push(nx, 0, nz); b.col.push(r, g, bl); }
  }

  // A box with facade walls tiled at real-world scale. (x, z) centre, y base.
  //   sides: which walls to build, any of 'n' (−z) 's' (+z) 'e' (+x) 'w' (−x)
  //   roof: colour of the top slab, or null for none
  facade(style, variant, w, h, d, x, y, z, { yaw = 0, tint = 0xffffff, sides = 'nsew', roof = 0x55585c } = {}) {
    const b = this._bucket('f_' + style + variant, facadeMaterial(style, 0xffffff, variant, true));
    _bc.set(tint);
    const r = _bc.r, g = _bc.g, bl = _bc.b;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const N = (lx, lz) => [lx * c + lz * s, -lx * s + lz * c];
    const rep = (len, unit) => Math.max(1, Math.round(len / unit)) / CELLS;
    const rv = rep(h, FLOOR);
    const hw = w / 2, hd = d / 2;
    const off = ((x * 0.37 + z * 0.73) % 1 + 1) % 1;
    const walls = { s: [-hw, hd, hw, hd, 0, 1, w, 0], n: [hw, -hd, -hw, -hd, 0, -1, w, 0.31], e: [hw, hd, hw, -hd, 1, 0, d, 0.57], w: [-hw, -hd, -hw, hd, -1, 0, d, 0.83] };
    for (const k of sides) {
      const q = walls[k];
      const a = P(q[0], q[1]), e = P(q[2], q[3]), n = N(q[4], q[5]);
      const ru = rep(q[6], BAY), u0 = Math.floor((off + q[7]) * CELLS) / CELLS;
      this._wall(b, a[0], a[1], e[0], e[1], y, h, n[0], n[1], u0, u0 + ru, 0, rv, r, g, bl);
    }
    if (roof !== null) this.box('matte', w, 0.12, d, x, y + h - 0.06, z, { yaw, color: roof });
    return this;
  }

  // a plain box. kind: 'matte' (paint, stone, asphalt) | 'metal' | 'glass' | 'glow' (lit after dark)
  box(kind, w, h, d, x, y, z, { yaw = 0, color = 0xffffff, rx = 0, rz = 0 } = {}) {
    return this.geo(kind, CityBatch.UNIT_BOX, x, y, z, { yaw, color, rx, rz, sx: w, sy: h, sz: d });
  }

  // any geometry, merged in. (x, y, z) is the geometry's origin.
  geo(kind, geometry, x, y, z, { yaw = 0, color = 0xffffff, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const b = this._plainBucket(kind);
    const src = geometry.index ? (geometry.userData.flat || (geometry.userData.flat = geometry.toNonIndexed())) : geometry;
    _be.set(rx, yaw, rz, 'YXZ'); _bq.setFromEuler(_be);
    _bp.set(x, y, z); _bs.set(sx, sy, sz);
    _bm.compose(_bp, _bq, _bs);
    _bn.getNormalMatrix(_bm);
    _bc.set(color);
    const tile = GROUND_TILE[kind] || 0;      // ground surfaces are textured in world space
    const pa = src.attributes.position.array, na = src.attributes.normal.array;
    for (let i = 0; i < pa.length; i += 3) {
      _bv.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(_bm);
      b.pos.push(_bv.x, _bv.y, _bv.z);
      if (tile) b.uv.push(_bv.x / tile, _bv.z / tile); else b.uv.push(0, 0);
      _bv.set(na[i], na[i + 1], na[i + 2]).applyMatrix3(_bn).normalize();
      b.norm.push(_bv.x, _bv.y, _bv.z);
      b.col.push(_bc.r, _bc.g, _bc.b);
    }
    return this;
  }

  // a shop sign: a word from the shared sign sheet on a board w × h, facing (yaw) its local +Z
  sign(index, w, h, x, y, z, yaw = 0) {
    const b = this._bucket('sign', signMaterial());
    const i = ((index % SIGN_WORDS.length) + SIGN_WORDS.length) % SIGN_WORDS.length;
    const u0 = (i % SIGN_COLS) / SIGN_COLS, u1 = u0 + 1 / SIGN_COLS;
    const v1 = 1 - Math.floor(i / SIGN_COLS) / SIGN_ROWS, v0 = v1 - 1 / SIGN_ROWS;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ax = x - (w / 2) * c, az = z + (w / 2) * s, bx = x + (w / 2) * c, bz = z - (w / 2) * s;
    this._wall(b, ax, az, bx, bz, y - h / 2, h, s, c, u0, u1, v0, v1, 1, 1, 1);
    return this;
  }

  build() {
    const grp = new THREE.Group();
    for (const [key, b] of this.buckets) {
      if (!b.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, b.mat);
      m.name = 'city:' + key;
      m.castShadow = key !== 'sign' && key !== 'glow' && !GROUND_TILE[key];
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      grp.add(m);
    }
    return grp;
  }
}
CityBatch.UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
CityBatch.MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
CityBatch.METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.75 });
CityBatch.GLASS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.3 });
// lamp heads, lit signs: dark by day, glowing after dusk
CityBatch.GLOW = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, emissive: 0xffe2a8, emissiveIntensity: 0 });
CityBatch.GLOW.userData.nightGain = 1.6;
NIGHT_MATS.push(CityBatch.GLOW);

// --- folding the older cities into a few meshes ------------------------------------
// Houston, New York and Santa Barbara were put up one building at a time, each
// a dozen separate meshes: thousands of draw calls for skylines that never move.
// Called once when the world is finished, this merges every such building part
// that shares a material into one mesh per neighbourhood. Parts stay under the
// same top-level group they were built in, so a whole city can still be shown
// or hidden as before.
export function batchCityStatics(scene, cell = 400) {
  scene.updateMatrixWorld(true);
  const buckets = new Map();
  const done = [];
  const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _inv = new THREE.Matrix4();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.userData.cityStatic) return;
    const g = o.geometry;
    if (!g || !g.attributes.position || !g.attributes.normal) return;
    let root = o;
    while (root.parent && root.parent !== scene) root = root.parent;
    if (root === o || !root.parent) return;
    _inv.copy(root.matrixWorld).invert();
    _m.multiplyMatrices(_inv, o.matrixWorld);            // into the root group's own space
    _n.getNormalMatrix(_m);
    if (!g.boundingSphere) g.computeBoundingSphere();
    _v.copy(g.boundingSphere.center).applyMatrix4(_m);
    const ck = Math.floor(_v.x / cell) + ':' + Math.floor(_v.z / cell);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, index = g.index;
    const total = index ? index.count : pos.count;
    const groups = (Array.isArray(o.material) && g.groups.length) ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const grp of groups) {
      const mat = mats[grp.materialIndex];
      if (!mat) continue;
      const key = root.id + '|' + mat.uuid + '|' + ck + '|' + (o.castShadow ? 1 : 0);
      let b = buckets.get(key);
      if (!b) buckets.set(key, b = { root, mat, cast: o.castShadow, recv: o.receiveShadow, pos: [], nor: [], uv: [] });
      const end = Math.min(total, grp.start + grp.count);
      for (let k = grp.start; k < end; k++) {
        const i = index ? index.getX(k) : k;
        _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
        b.pos.push(_v.x, _v.y, _v.z);
        _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize();
        b.nor.push(_v.x, _v.y, _v.z);
        if (uv) b.uv.push(uv.getX(i), uv.getY(i)); else b.uv.push(0, 0);
      }
    }
    done.push(o);
  });
  for (const o of done) { o.parent.remove(o); o.geometry.dispose(); }
  let made = 0;
  for (const b of buckets.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, b.mat);
    m.name = 'city:batched';
    m.castShadow = b.cast; m.receiveShadow = b.recv;
    b.root.add(m);
    made++;
  }
  return { folded: done.length, into: made };
}

// (Dec 2026) a round or many-sided tower wall (an octagon, a 24-sided drum) with the facade tiled at the same real
// window size as facadeBox: r is the corner radius, the prism stands on y = 0, roof and floor use roofMat
export function facadePrism(r, h, sides, mat, roofMat = ROOF_MAT, rot = Math.PI / sides) {
  const g = new THREE.CylinderGeometry(r, r, h, sides, 1, false, rot, Math.PI * 2);
  const side = 2 * r * Math.sin(Math.PI / sides), uv = g.attributes.uv;
  const ru = Math.max(1, Math.round(side / BAY)) / CELLS, rv = Math.max(1, Math.round(h / FLOOR)) / CELLS;
  for (let i = 0; i < uv.count; i++) {
    if (i < (sides + 1) * 2) uv.setXY(   // (the wall's vertices come first; the two caps keep their own)
      i, uv.getX(i) * sides * ru, uv.getY(i) * rv);
  }
  g.translate(0, h / 2, 0);
  let geo = g;
  if (sides <= 12) { geo = g.toNonIndexed(); geo.computeVertexNormals(); g.dispose(); }   // (flat faces: an octagon, not a drum)
  const m = new THREE.Mesh(geo, [mat, roofMat, roofMat]);
  m.castShadow = true; m.receiveShadow = true; m.userData.cityStatic = true;
  return m;
}
