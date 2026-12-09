// church.js — HILL COUNTRY FELLOWSHIP, a church you walk into in downtown Austin (Michael, 9 Dec 2026: "a church based
// off of Freedom Fellowship New Braunfels that you can go in. Every morning there will be a sermon that you can actually
// listen to. People can also tune in on their phones and listen to a voice talking."). Michael chose the name on the sign.
//
// THE LOOK follows the real Freedom Fellowship building in New Braunfels (a big two-storey Texas metal building):
// sage-grey ribbed steel walls over a limestone base, a green standing-seam gable roof with its ridge along the front,
// a row of upper windows, a long green-roofed porch on stone-footed posts over glass doors. Inside: a lobby (welcome
// desk, coffee bar, couches), then the worship hall: a dark room with an exposed black ceiling, lighting trusses, a
// stage with a big LED screen, a clear lectern, the band's drums and keys, about 800 chairs and a sound desk.
//
// THE SERVICE: every game morning at 9:00 AM (sermons.js, one message a day, round and round). The voice is the
// browser's own speech (speechSynthesis), so it really talks; the words show as captions at the bottom of the screen
// and on the stage screen. You hear it when you are inside the building, or anywhere when you tune in with the phone's
// ⛪ Church app. Both follow the same live clock: tune in at 9:15 and you join the message part way through, like a
// real broadcast. The app can also play any message again from the start. Pastor Sam is made up; the words are ours.
// People come in from 8:30 and sit in the chairs; the pastor stands at the lectern while he speaks.
//
// Where: Austin's block x 1843..1909, z 671..713 (east of Congress Avenue, south of 2nd Street by the lake), austin.js
// KEEP; the front faces west to Congress. 1 unit = 1 m. Game clock: 1 game minute = 5.33 real seconds.
// Test hook: TCNM.church (state(), tuneIn(on), playMessage(i), forceLive(on), caption, spoken, places, checkClear()).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { personParts, mergeColored } from './terminal.js';
import { addLamp } from './gfx/nightlights.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { animalGeometry, ANIMAL_MAT } from './gfx/wildlifekit.js';
import { registerPhoneApp } from './phone.js';
import { SERMONS, PASTOR, CHURCH, serviceLines, lineSeconds, sermonForDay } from './sermons.js';

// ---------------------------------------------------------------- where it stands
export const CH = { x0: 1843, x1: 1909, z0: 671, z1: 713 };           // the whole block, building line to building line
const G = 2.0;                                                       // Austin's street level
const FY = G + 0.3;                                                  // the floor inside
const X0 = 1857, X1 = 1903, Z0 = 676, Z1 = 708;                      // the building: 46 x 32 m
const XL = 1867;                                                     // the wall between the lobby and the worship hall
const EAVE = 8.0, RISE = 3.8, T = 0.3;                               // eave above the floor, roof rise to the ridge (about 2:12)
const LOBBY_H = 4.2;
const ZM = (Z0 + Z1) / 2;                                            // 692: the middle (the doors, the aisle, the stage steps)
const DOORS = [[687.4, 690.0], [694.0, 696.6]];                      // two pairs of glass doors in the front wall
const INNER = [[679.5, 683.5], [700.5, 704.5]];                      // the openings from the lobby into the hall
const STG = { x0: 1894, x1: X1 - T, z0: 679, z1: 705, h: 0.9 };      // the stage
const PORCH = { x0: 1851, x1: X0, z0: 678, z1: 706 };

// ---------------------------------------------------------------- the service clock
const SERVICE_H = 9;                                                 // 9:00 AM every game morning
const DOORS_OPEN_H = 8.5;
const DAY_KEY = 'tcnm_church_day', VOL_KEY = 'tcnm_church_vol';

// ---------------------------------------------------------------- colours and helpers
const C = {
  sage: 0xaeb8ab, sageDk: 0x8f9a8d, stone: 0xd9ccaf, stoneDk: 0xbfae8c, roof: 0x3d5a45, roofDk: 0x2f4737, trim: 0xf1ede2,
  frame: 0x2e3a33, glassFrame: 0x24292b, concrete: 0xc8c4bb, paving: 0xd9d2c2, lawn: 0x6f9a4a, wood: 0x8a6440, woodDk: 0x5a3f28,
  hall: 0x1c1d20, hallWall: 0x26272b, ceil: 0x111214, carpet: 0x2b2e35, chair: 0x2d3138, chairSeat: 0x4a3a5e, truss: 0x2a2b2e,
  lobbyWall: 0xe9e4d8, lobbyFloor: 0x9b8a72, cream: 0xf4efe4, steel: 0x9aa0a8, black: 0x151618,
};
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c, 0x9a9a9a];
const SHIRTS = [0xd94f3d, 0x2f6fb5, 0xf2c12e, 0x2e9e4f, 0xf4f4f4, 0x7a3fb0, 0xf28c28, 0x5b6068, 0x8fb6d9, 0xe8a0b4, 0x274060];
const PANTS = [0x2b2b30, 0x35415c, 0x5b4632, 0x3a5a8a, 0xc9b48f];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbfd6e0, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const FLAT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });                  // evenly lit inside surfaces
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = c; t.userData.draw = draw; return t;
}
// ribbed steel wall panels (a "PBR" panel: a raised rib every 0.3 m, a deeper one every 0.9 m), tiled in metres
let _ribTex = null;
function ribTexture() {
  if (_ribTex) return _ribTex;
  _ribTex = canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) { const x = i * w / 3; g.fillStyle = i === 0 ? '#9a9f99' : '#cfd3cd'; g.fillRect(x, 0, i === 0 ? 4 : 2, h); g.fillStyle = '#f6f8f5'; g.fillRect(x + (i === 0 ? 4 : 2), 0, 2, h); }
  });
  _ribTex.wrapS = _ribTex.wrapT = THREE.RepeatWrapping;
  return _ribTex;
}
// a wall face of ribbed steel: a plane w x h, facing +z of its own frame, ribs upright, one rib pattern per 0.9 m
function ribFace(parent, mat, w, h, x, y, z, ry) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.9, uv.getY(i) * h / 0.9);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// a flat triangle in the x-y plane, as a thin solid (a gable end)
function triGeo(x0, y0, x1, y1, x2, y2, t = 0.2) {
  const sh = new THREE.Shape(); sh.moveTo(x0, y0); sh.lineTo(x1, y1); sh.lineTo(x2, y2); sh.lineTo(x0, y0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2);
  return g;
}
function board(parent, tex, w, h, x, y, z, ry, lit = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
}
// word wrap for the canvas
function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/), out = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

// the church's name the way the porch sign writes it: a flowing script over small capitals
function nameTex(bg, fg, sub) {
  return canvasTex(1024, 256, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 700 104px "Brush Script MT", "Segoe Script", "Lucida Handwriting", Georgia, serif';
    g.fillText('Hill Country', w / 2, h * 0.36);
    g.font = '600 64px Georgia, "Times New Roman", serif';
    const s = 'F E L L O W S H I P'; g.fillText(s, w / 2, h * 0.74);
    if (sub) { g.font = '600 30px Georgia, serif'; g.fillText(sub, w / 2, h * 0.93); }
  });
}

// ================================================================= the building
export function buildChurch(scene) {
  const root = new THREE.Group(); root.name = 'church'; scene.add(root);
  const detail = new THREE.Group(); detail.visible = false; root.add(detail);          // the inside: only near
  const rng = mulberry32(0xc4c4a1);
  const parts = [], inParts = [], glass = [], lights = [], flat = [], foot = [], amenities = [];
  const P = (list, geo, color, x, y, z, r = {}) => list.push({ geo, color, x, y, z, ...r });
  const box = (list, w, h, d, color, x, y, z, r) => P(list, B(w, h, d), color, x, y, z, r);
  const block = (x0, z0, x1, z1, top, name, bot = -Infinity) => {
    addBlocker((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, top, bot);
    if (name) foot.push([name, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  };
  const env = { toast: null, clockT: null, dayCycle: 7680, goTo: null };
  const say = (m, t = 5000) => env.toast && env.toast(m, t);

  // ---------------- the grounds: lawn, the front walk and forecourt, side walks, the back pad, trees, lamps
  {
    box(parts, CH.x1 - CH.x0, 0.1, CH.z1 - CH.z0, C.lawn, (CH.x0 + CH.x1) / 2, G + 0.03, (CH.z0 + CH.z1) / 2);
    box(parts, PORCH.x0 - CH.x0, 0.26, 10, C.paving, (CH.x0 + PORCH.x0) / 2, G + 0.13, ZM);                    // the front walk
    box(parts, PORCH.x0 - CH.x0 - 2, 0.02, 0.12, 0xb9b1a0, (CH.x0 + PORCH.x0) / 2 + 1, G + 0.27, ZM - 2.5);     // paving joints
    box(parts, PORCH.x0 - CH.x0 - 2, 0.02, 0.12, 0xb9b1a0, (CH.x0 + PORCH.x0) / 2 + 1, G + 0.27, ZM + 2.5);
    for (const z of [Z0 - 1.6, Z1 + 1.6]) box(parts, X1 - PORCH.x0 + 4, 0.22, 1.8, C.paving, (PORCH.x0 + X1 + 4) / 2, G + 0.11, z);   // side walks
    box(parts, CH.x1 - X1, 0.2, Z1 - Z0, C.concrete, (X1 + CH.x1) / 2, G + 0.1, ZM);                           // the back pad
    // flower beds along the porch, limestone edged
    for (const [a, b] of [[PORCH.z0, DOORS[0][0] - 1.6], [DOORS[1][1] + 1.6, PORCH.z1]]) {
      box(parts, 1.4, 0.4, b - a, C.stoneDk, PORCH.x0 - 0.9, G + 0.2, (a + b) / 2); box(parts, 1.2, 0.06, b - a - 0.2, 0x4a3a2a, PORCH.x0 - 0.9, G + 0.41, (a + b) / 2);
      for (let z = a + 0.7; z < b - 0.4; z += 1.1) P(parts, new THREE.SphereGeometry(0.4, 12, 8), [0x3f6f3a, 0x4f7f3a, 0x37603a][Math.floor(rng() * 3)], PORCH.x0 - 0.9, G + 0.6, z, { sy: 0.7 });
      block(PORCH.x0 - 1.6, a, PORCH.x0 - 0.2, b, G + 0.9, 'flower bed');
    }
    const trees = [];
    for (const [x, z] of [[1862, 672.6], [1876, 672.6], [1890, 672.6], [1846, 710.6], [1862, 711.4], [1876, 711.4], [1890, 711.4]]) {
      trees.push([x, G + 0.1, z, 0.72 + rng() * 0.15]); block(x - 0.3, z - 0.3, x + 0.3, z + 0.3, G + 4, 'tree');
    }
    const o = { height: 3.6, spread: 3.2, dark: 0x2a4a22, light: 0x6c9a44 };
    root.add(treeField(trees, broadleafGeometry(77, o), broadleafGeometryLow(77, o), { chunk: 200, rng }));
    // lamp posts along the front walk
    for (const z of [ZM - 5.4, ZM + 5.4]) for (const x of [1846.6, 1850]) {
      P(parts, CY(0.07, 0.1, 3.6, 12), C.frame, x, G + 1.8, z); P(parts, new THREE.SphereGeometry(0.22, 16, 10), 0xfff4d8, x, G + 3.75, z);
      lights.push({ geo: new THREE.SphereGeometry(0.18, 12, 8), color: 0xfff1cc, x, y: G + 3.75, z });
      addLamp(x, G + 3.75, z, { ground: G + 0.1 }); block(x - 0.15, z - 0.15, x + 0.15, z + 0.15, G + 3.9, 'lamp post');
    }
  }

  // ---------------- the monument sign by Congress Avenue, and a white cross on the lawn
  const signTex = canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#2f4737'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9ccaf'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f4efe4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 700 92px "Brush Script MT", "Segoe Script", Georgia, serif'; g.fillText('Hill Country', w / 2, 92);
    g.font = '600 56px Georgia, serif'; g.fillText('F E L L O W S H I P', w / 2, 176);
    g.font = '600 38px Georgia, serif'; g.fillText('Morning service every day · 9:00 AM', w / 2, 262);
    g.font = '30px Georgia, serif'; g.fillText('Everyone welcome · tune in on your phone ⛪', w / 2, 316);
  });
  {
    const sx = 1845.4, sz = 700.8;
    box(parts, 1.0, 0.5, 5.2, C.stoneDk, sx, G + 0.25, sz); box(parts, 0.7, 2.0, 4.6, C.stone, sx, G + 1.5, sz);
    box(parts, 0.8, 0.12, 4.8, C.stoneDk, sx, G + 2.56, sz);
    board(root, signTex, 4.0, 1.5, sx - 0.36, G + 1.5, sz, -Math.PI / 2, false);
    board(root, signTex, 4.0, 1.5, sx + 0.36, G + 1.5, sz, Math.PI / 2, false);
    block(sx - 0.5, sz - 2.6, sx + 0.5, sz + 2.6, G + 2.6, 'monument sign');
    // the cross: 7.5 m, white, on a limestone footing
    const cx = 1847.6, cz = 706.2;
    box(parts, 1.4, 0.6, 1.4, C.stone, cx, G + 0.3, cz);
    box(parts, 0.36, 7.5, 0.36, C.trim, cx, G + 0.6 + 3.75, cz); box(parts, 0.36, 0.36, 3.0, C.trim, cx, G + 0.6 + 5.4, cz);
    block(cx - 0.7, cz - 0.7, cx + 0.7, cz + 0.7, G + 8.1, 'cross');
    addLamp(cx - 1.2, G + 0.4, cz, { ground: G + 0.1, power: 0.6 });
  }

  // ---------------- the walls: limestone base, ribbed sage steel, trim, the window row, doors
  const ribMat = new THREE.MeshLambertMaterial({ map: ribTexture(), color: C.sage });
  const STONE_H = 1.4;
  {
    const H = EAVE - STONE_H, ym = FY + STONE_H + H / 2;
    // front (west) and back (east) long walls, the two gable ends (north, south)
    ribFace(root, ribMat, Z1 - Z0, H, X0 - 0.01, ym, ZM, -Math.PI / 2);
    ribFace(root, ribMat, Z1 - Z0, H, X1 + 0.01, ym, ZM, Math.PI / 2);
    ribFace(root, ribMat, X1 - X0, H, (X0 + X1) / 2, ym, Z0 - 0.01, Math.PI);
    ribFace(root, ribMat, X1 - X0, H, (X0 + X1) / 2, ym, Z1 + 0.01, 0);
    // the gable triangles above the eave, ribbed too (a triangle geometry with uvs in metres)
    for (const [z, ry] of [[Z0 - 0.01, Math.PI], [Z1 + 0.01, 0]]) {
      const hw = (X1 - X0) / 2, g = new THREE.BufferGeometry();
      const pos = [-hw, 0, 0, hw, 0, 0, 0, RISE, 0], uv = [-hw / 0.9, 0, hw / 0.9, 0, 0, RISE / 0.9];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, ribMat); m.position.set((X0 + X1) / 2, FY + EAVE, z); m.rotation.y = ry; m.material.side = THREE.DoubleSide; root.add(m);
      P(parts, triGeo(-hw, 0, hw, 0, 0, RISE, 0.28), C.sageDk, (X0 + X1) / 2, FY + EAVE, z + (z < ZM ? 0.15 : -0.15));
      // a round louvre vent up in the gable
      P(parts, CY(0.8, 0.8, 0.1, 24), C.trim, (X0 + X1) / 2, FY + EAVE + 1.6, z + (z < ZM ? -0.05 : 0.05), { rx: Math.PI / 2 });
      for (let k = -3; k <= 3; k++) box(parts, 1.3 - Math.abs(k) * 0.12, 0.06, 0.06, C.sageDk, (X0 + X1) / 2, FY + EAVE + 1.6 + k * 0.2, z + (z < ZM ? -0.1 : 0.1));
    }
    // the solid shell behind the faces (seen from inside it is the hall's dark wall), and the stone base outside
    const wallPiece = (x0, z0, x1, z1, y0, y1, color, list = parts) => box(list, Math.max(0.01, x1 - x0), y1 - y0, Math.max(0.01, z1 - z0), color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    // front wall with the door gaps (2.7 m high)
    let z = Z0;
    for (const [a, b] of [...DOORS, [Z1, Z1]]) {
      if (a - z > 0.05) {
        wallPiece(X0, z, X0 + T, a, FY, FY + EAVE, C.sageDk);
        box(parts, 0.14, STONE_H, a - z, C.stone, X0 - 0.07, FY + STONE_H / 2, (z + a) / 2);
        box(parts, 0.22, 0.12, a - z, C.stoneDk, X0 - 0.1, FY + STONE_H + 0.06, (z + a) / 2);
        block(X0 - 0.1, z, X0 + T, a, FY + EAVE + RISE, 'front wall');
      }
      z = b;
    }
    for (const [a, b] of DOORS) wallPiece(X0, a, X0 + T, b, FY + 2.7, FY + EAVE, C.sageDk);
    // the back and the two ends (a back door in the east wall, the exit by the stage, shut)
    wallPiece(X1 - T, Z0, X1, Z1, FY, FY + EAVE, C.sageDk); block(X1 - T, Z0, X1 + 0.1, Z1, FY + EAVE + RISE, 'back wall');
    for (const zz of [Z0, Z1 - T]) { wallPiece(X0, zz, X1, zz + T, FY, FY + EAVE, C.sageDk); block(X0 + T, zz - (zz === Z0 ? 0.1 : 0), X1 - T, zz + T + (zz === Z0 ? 0 : 0.1), FY + EAVE + RISE, zz === Z0 ? 'north wall' : 'south wall'); }
    box(parts, 0.14, STONE_H, Z1 - Z0 + 0.28, C.stone, X1 + 0.07, FY + STONE_H / 2, ZM);
    for (const zz of [Z0 - 0.07, Z1 + 0.07]) box(parts, X1 - X0 + 0.28, STONE_H, 0.14, C.stone, (X0 + X1) / 2, FY + STONE_H / 2, zz);
    box(parts, 0.22, 0.12, Z1 - Z0 + 0.4, C.stoneDk, X1 + 0.1, FY + STONE_H + 0.06, ZM);
    for (const zz of [Z0 - 0.1, Z1 + 0.1]) box(parts, X1 - X0 + 0.4, 0.12, 0.22, C.stoneDk, (X0 + X1) / 2, FY + STONE_H + 0.06, zz);
    // the concrete footing all round, cream corner trims, an eave trim and gutter with downpipes
    for (const [x, zz] of [[X0, Z0], [X0, Z1], [X1, Z0], [X1, Z1]]) box(parts, 0.3, EAVE - STONE_H, 0.3, C.trim, x, FY + STONE_H + (EAVE - STONE_H) / 2, zz);
    for (const x of [X0 - 0.2, X1 + 0.2]) {
      box(parts, 0.25, 0.25, Z1 - Z0 + 0.8, C.trim, x, FY + EAVE - 0.1, ZM);
      for (const zz of [Z0 + 0.4, Z1 - 0.4, ZM - 8.5, ZM + 8.5]) box(parts, 0.12, EAVE - 0.3, 0.12, C.trim, x + (x < ZM ? 0.03 : -0.03), FY + (EAVE - 0.3) / 2, zz);
    }
    box(parts, X1 - X0 + 0.5, 0.35, Z1 - Z0 + 0.5, C.concrete, (X0 + X1) / 2, G + 0.12, ZM);
    // the upper windows: a row along the front (lobby offices), white frames, glass
    for (let zz = Z0 + 3; zz <= Z1 - 3 + 0.01; zz += (Z1 - Z0 - 6) / 7) {
      if (Math.abs(zz - ZM) < 6) continue;                                                  // (the name goes here)
      box(parts, 0.12, 1.6, 2.1, C.trim, X0 - 0.06, FY + 5.6, zz); box(parts, 0.14, 1.4, 1.9, 0x3b4a55, X0 - 0.07, FY + 5.6, zz);
      box(parts, 0.16, 0.06, 1.9, C.trim, X0 - 0.08, FY + 5.6, zz); box(parts, 0.16, 1.4, 0.06, C.trim, X0 - 0.08, FY + 5.6, zz);
      lights.push({ geo: B(0.02, 0.6, 0.8), color: 0x6c7880, x: X0 - 0.15, y: FY + 5.35, z: zz - 0.48 });
      box(parts, 0.3, 0.08, 2.3, C.trim, X0 - 0.15, FY + 4.76, zz);
    }
    // ground-floor windows into the lobby either side of the doors
    for (const zz of [Z0 + 4, Z0 + 8.2, Z1 - 4, Z1 - 8.2]) {
      glass.push({ geo: B(0.04, 2.2, 2.6), color: 0xffffff, x: X0 - 0.02, y: FY + 2.4, z: zz });
      box(parts, 0.16, 0.12, 2.8, C.glassFrame, X0 - 0.06, FY + 1.28, zz); box(parts, 0.16, 0.12, 2.8, C.glassFrame, X0 - 0.06, FY + 3.52, zz);
      for (const s of [-1, 0, 1]) box(parts, 0.16, 2.3, 0.08, C.glassFrame, X0 - 0.06, FY + 2.4, zz + s * 1.3);
    }
    // the glass doors and storefront: frames, a transom, glass leaves standing open
    for (const [a, b] of DOORS) {
      const w = b - a, mid = (a + b) / 2;
      box(parts, 0.2, 0.18, w, C.glassFrame, X0 + 0.05, FY + 2.66, mid);
      for (const zz of [a + 0.05, b - 0.05]) box(parts, 0.2, 2.7, 0.1, C.glassFrame, X0 + 0.05, FY + 1.35, zz);
      glass.push({ geo: B(0.04, 0.8, w - 0.2), color: 0xffffff, x: X0 + 0.05, y: FY + 3.2, z: mid });
      for (const s of [-1, 1]) { const hz = s < 0 ? a + 0.1 : b - 0.1; glass.push({ geo: B(1.1, 2.4, 0.04), color: 0xffffff, x: X0 + 0.65, y: FY + 1.25, z: hz }); box(parts, 1.1, 0.06, 0.06, C.glassFrame, X0 + 0.65, FY + 0.06, hz); box(parts, 0.04, 0.9, 0.05, 0xc9ccd0, X0 + 1.1, FY + 1.1, hz - s * 0.05); }
      box(parts, T + 0.2, 0.04, w, 0x5d6066, X0 + 0.1, FY + 0.02, mid);                                       // threshold
    }
    // the welcome mat
    box(parts, 2.6, 0.02, 9.2, 0x2f3a36, X0 + 1.6, FY + 0.01, ZM);
  }

  // ---------------- the roof: green standing seam, two slopes, the ridge cap; and the porch
  {
    const half = (X1 - X0) / 2 + 0.6, slope = Math.hypot(half, RISE), a = Math.atan2(RISE, half), xm = (X0 + X1) / 2;
    for (const s of [-1, 1]) {
      const cx = xm + s * half / 2, cy = FY + EAVE + RISE / 2 + 0.1;
      box(parts, slope, 0.16, Z1 - Z0 + 1.0, C.roof, cx, cy, ZM, { rz: s * a * -1 });
      // seams every 0.6 m (two strips with a gap: drawn as thin raised ribs)
      for (let zz = Z0 - 0.2; zz <= Z1 + 0.2; zz += 0.6) box(parts, slope, 0.05, 0.04, C.roofDk, cx, cy + 0.1 / Math.cos(a), zz, { rz: -s * a });
    }
    box(parts, 0.7, 0.18, Z1 - Z0 + 1.0, C.roofDk, xm, FY + EAVE + RISE + 0.18, ZM);                         // ridge cap
    for (const zz of [Z0 - 0.5, Z1 + 0.5]) for (const s of [-1, 1]) box(parts, slope, 0.22, 0.14, C.trim, xm + s * half / 2, FY + EAVE + RISE / 2 + 0.12, zz, { rz: -s * a });   // rake trim
    // rooftop units over the hall
    for (const zz of [ZM - 9, ZM + 9]) { box(parts, 3.2, 1.3, 2.2, 0xb9bdc2, xm + 8, FY + EAVE + RISE * 0.6 + 0.6, zz); box(parts, 1.4, 0.2, 1.4, 0x5b6068, xm + 8, FY + EAVE + RISE * 0.6 + 1.3, zz); }
    // the porch: a green shed roof sloping away from the wall, on steel posts with limestone footings
    const pd = PORCH.x1 - PORCH.x0, pyHi = FY + 4.6, pyLo = FY + 4.0, pa = Math.atan2(pyHi - pyLo, pd);
    box(parts, Math.hypot(pd, pyHi - pyLo) + 0.3, 0.14, PORCH.z1 - PORCH.z0 + 0.4, C.roof, (PORCH.x0 + PORCH.x1) / 2 - 0.15, (pyHi + pyLo) / 2 + 0.07, ZM, { rz: pa });
    for (let zz = PORCH.z0 - 0.1; zz <= PORCH.z1 + 0.1; zz += 0.6) box(parts, Math.hypot(pd, pyHi - pyLo) + 0.3, 0.04, 0.04, C.roofDk, (PORCH.x0 + PORCH.x1) / 2 - 0.15, (pyHi + pyLo) / 2 + 0.16, zz, { rz: pa });
    box(parts, 0.32, 0.55, PORCH.z1 - PORCH.z0 + 0.5, C.trim, PORCH.x0 - 0.2, pyLo - 0.1, ZM);                 // fascia (the sign goes on it)
    box(parts, pd, 0.04, PORCH.z1 - PORCH.z0, C.cream, (PORCH.x0 + PORCH.x1) / 2, pyLo - 0.3, ZM);             // soffit
    box(parts, pd + 0.3, 0.3, PORCH.z1 - PORCH.z0 + 0.3, C.concrete, (PORCH.x0 + PORCH.x1) / 2 - 0.15, FY - 0.15, ZM);   // the porch slab
    addWalkable((PORCH.x0 + PORCH.x1) / 2 - 0.15, ZM, 0, (pd + 0.3) / 2, (PORCH.z1 - PORCH.z0 + 0.3) / 2, FY);
    for (const zz of [PORCH.z0 + 0.4, 684.0, DOORS[0][0] - 1.0, DOORS[1][1] + 1.0, 700.0, PORCH.z1 - 0.4]) {
      box(parts, 0.9, 1.2, 0.9, C.stone, PORCH.x0 + 0.5, FY + 0.6, zz); box(parts, 1.0, 0.1, 1.0, C.stoneDk, PORCH.x0 + 0.5, FY + 1.25, zz);
      box(parts, 0.3, pyLo - 0.3 - FY - 1.3, 0.3, C.frame, PORCH.x0 + 0.5, (FY + 1.3 + pyLo - 0.3) / 2, zz);
      block(PORCH.x0 + 0.05, zz - 0.45, PORCH.x0 + 0.95, zz + 0.45, FY + 4.6, 'porch post');
    }
    // lamps under the porch, and the porch sign
    for (const zz of [ZM - 6, ZM, ZM + 6]) { lights.push({ geo: CY(0.25, 0.25, 0.05, 16), color: 0xfff1cc, x: (PORCH.x0 + PORCH.x1) / 2, y: pyLo - 0.33, z: zz }); addLamp((PORCH.x0 + PORCH.x1) / 2, pyLo - 0.4, zz, { ground: FY, power: 0.7 }); }
  }
  // a big lettered sign on the front wall above the porch (the name, cream on the sage wall)
  {
    const t = nameTex(null, '#22382a');
    const m = board(root, t, 10, 2.5, X0 - 0.06, FY + 6.75, ZM, -Math.PI / 2, false);
    m.material.transparent = true; m.material.alphaTest = 0.3;
  }

  // ---------------- inside: floor, the lobby, the wall into the hall
  addWalkable((X0 + X1) / 2, ZM, 0, (X1 - X0) / 2 - 0.1, (Z1 - Z0) / 2 - 0.1, FY);
  addInterior((X0 + X1) / 2, ZM, 0, (X1 - X0) / 2 - 0.2, (Z1 - Z0) / 2 - 0.2, FY, FY + EAVE);
  foot.push(['church area', X0, Z0, X1, Z1]);
  {
    // lobby: warm wood-look floor, cream walls, a flat ceiling with downlights
    box(flat, XL - X0 - T, 0.03, Z1 - Z0 - 2 * T, C.lobbyFloor, (X0 + T + XL) / 2, FY + 0.015, ZM);
    for (let x = X0 + T + 0.2; x < XL; x += 0.2) box(flat, 0.01, 0.005, Z1 - Z0 - 2 * T, 0x86765f, x, FY + 0.032, ZM);
    box(flat, XL - X0 - T, 0.05, Z1 - Z0 - 2 * T, C.cream, (X0 + T + XL) / 2, FY + LOBBY_H, ZM);
    for (let x = X0 + 2; x < XL - 1; x += 3) for (let zz = Z0 + 3; zz < Z1 - 2; zz += 3.5) lights.push({ geo: CY(0.14, 0.14, 0.02, 12), color: 0xfff6e2, x, y: FY + LOBBY_H - 0.03, z: zz });
    box(flat, 0.02, LOBBY_H, Z1 - Z0 - 2 * T, C.lobbyWall, X0 + T + 0.01, FY + LOBBY_H / 2, ZM);
    for (const zz of [Z0 + T + 0.01, Z1 - T - 0.01]) box(flat, XL - X0 - T, LOBBY_H, 0.02, C.lobbyWall, (X0 + T + XL) / 2, FY + LOBBY_H / 2, zz);
    addLamp((X0 + XL) / 2, FY + LOBBY_H - 0.2, ZM - 8, { ground: FY, floor: FY, power: 0.8 }); addLamp((X0 + XL) / 2, FY + LOBBY_H - 0.2, ZM + 8, { ground: FY, floor: FY, power: 0.8 });
    // the wall between lobby and hall, with two openings (2.6 m high); lobby side cream, hall side dark
    let z = Z0 + T;
    for (const [a, b] of [...INNER, [Z1 - T, Z1 - T]]) {
      if (a - z > 0.05) {
        box(inParts, 0.3, EAVE, a - z, C.hallWall, XL, FY + EAVE / 2, (z + a) / 2);
        box(flat, 0.02, LOBBY_H, a - z, 0x8a6a4a, XL - 0.16, FY + LOBBY_H / 2, (z + a) / 2);                   // a wood-slat wall
        for (let q = z + 0.15; q < a - 0.1; q += 0.3) box(flat, 0.03, LOBBY_H, 0.04, 0x6e523a, XL - 0.18, FY + LOBBY_H / 2, q);
        block(XL - 0.15, z, XL + 0.15, a, FY + EAVE, 'lobby wall');
      }
      z = b;
    }
    for (const [a, b] of INNER) {
      box(inParts, 0.3, EAVE - 2.6, b - a, C.hallWall, XL, FY + 2.6 + (EAVE - 2.6) / 2, (a + b) / 2);
      box(flat, 0.04, 0.12, b - a, C.woodDk, XL - 0.17, FY + 2.6, (a + b) / 2);
      lights.push({ geo: B(0.03, 0.4, 2.4), color: 0x2f4737, x: XL - 0.19, y: FY + 3.0, z: (a + b) / 2 });
    }
    // tall planters by the doors and in the corners
    for (const [x, zz] of [[X0 + 0.9, DOORS[0][0] - 0.9], [X0 + 0.9, DOORS[1][1] + 0.9], [XL - 1.0, Z0 + T + 1.0], [XL - 1.0, Z1 - T - 1.0]]) {
      P(parts, CY(0.32, 0.26, 0.7, 16), 0x2b2b30, x, FY + 0.35, zz);
      for (let k = 0; k < 5; k++) P(parts, new THREE.SphereGeometry(0.3, 10, 8), [0x3f6f3a, 0x4f7f3a, 0x37603a][k % 3], x + Math.cos(k * 1.3) * 0.18, FY + 0.95 + k * 0.22, zz + Math.sin(k * 1.3) * 0.18, { sy: 1.3 });
      block(x - 0.35, zz - 0.35, x + 0.35, zz + 0.35, FY + 2.0, 'planter');
    }
    // the welcome desk: a curved front in wood and stone, facing the doors
    const dx = X0 + 4.6;
    for (let k = -4; k <= 4; k++) { const ang = k * 0.13, r = 5; box(parts, 0.5, 1.05, 0.7, k % 2 ? C.wood : C.woodDk, dx + r - Math.cos(ang) * r, FY + 0.53, ZM + Math.sin(ang) * r, { ry: -ang }); }
    for (let k = -4; k <= 4; k++) { const ang = k * 0.13, r = 5; box(parts, 0.7, 0.05, 0.7, C.cream, dx + r - Math.cos(ang) * r + 0.1, FY + 1.08, ZM + Math.sin(ang) * r, { ry: -ang }); }
    block(dx - 0.45, ZM - 3.0, dx + 0.6, ZM + 3.0, FY + 1.1, 'welcome desk');
    const welcomeTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2f4737'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4efe4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 64px Georgia, serif'; g.fillText('Welcome', w / 2, h / 2); });
    board(root, welcomeTex, 2.0, 0.5, dx - 0.33, FY + 0.6, ZM, -Math.PI / 2, false);
    // the coffee bar along the north wall, the couches along the south
    box(parts, 6.0, 1.0, 0.75, C.woodDk, X0 + 4.5, FY + 0.5, Z0 + T + 0.45); box(parts, 6.1, 0.05, 0.8, C.cream, X0 + 4.5, FY + 1.03, Z0 + T + 0.45);
    for (const [k, c] of [[-2, 0x1c1c1e], [-0.8, 0xb8bcc2], [0.6, 0x1c1c1e]]) { box(parts, 0.45, 0.6, 0.4, c, X0 + 4.5 + k, FY + 1.35, Z0 + T + 0.4); }
    for (let k = 0; k < 6; k++) P(parts, CY(0.045, 0.035, 0.11, 10), [0xf4efe4, 0x2f4737][k % 2], X0 + 6 + k * 0.16, FY + 1.11, Z0 + T + 0.62);
    block(X0 + 1.4, Z0 + T, X0 + 7.6, Z0 + T + 0.9, FY + 1.1, 'coffee bar');
    const coffeeTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#1c1d20'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9ccaf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 56px Georgia, serif'; g.fillText('☕ Coffee · Cocoa', w / 2, h / 2); });
    board(root, coffeeTex, 2.4, 0.6, X0 + 4.5, FY + 2.6, Z0 + T + 0.03, 0, true);
    for (const x of [X0 + 2.5, X0 + 6.5]) {
      box(parts, 2.2, 0.45, 0.9, 0x6b5a48, x, FY + 0.225, Z1 - T - 0.6); box(parts, 2.2, 0.55, 0.22, 0x6b5a48, x, FY + 0.6, Z1 - T - 0.16);
      for (const s of [-1, 1]) box(parts, 0.2, 0.62, 0.9, 0x5a4a3a, x + s * 1.0, FY + 0.31, Z1 - T - 0.6);
      block(x - 1.1, Z1 - T - 1.05, x + 1.1, Z1 - T, FY + 0.9, 'couch');
    }
    box(parts, 1.2, 0.42, 0.7, C.woodDk, X0 + 4.5, FY + 0.21, Z1 - T - 2.0); block(X0 + 3.9, Z1 - T - 2.35, X0 + 5.1, Z1 - T - 1.65, FY + 0.45, 'coffee table');
    // pictures of the Hill Country on the lobby walls (painted: hills, a river, a big sky)
    const art = (seed) => canvasTex(256, 160, (g, w, h) => {
      const r = mulberry32(seed); g.fillStyle = '#9cc3dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6e2b8'; g.beginPath(); g.arc(w * (0.2 + r() * 0.6), h * 0.3, 16, 0, 7); g.fill();
      for (const [col, y0] of [['#7e9a63', 0.55], ['#5f7d48', 0.68], ['#4a6838', 0.82]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * y0 - Math.sin(x / w * 6 + r() * 2) * 10); g.lineTo(w, h); g.fill(); }
      g.strokeStyle = '#6e5233'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    });
    board(root, art(11), 1.6, 1.0, X0 + 4.5, FY + 2.2, Z1 - T - 0.03, Math.PI, false);
    board(root, art(23), 1.6, 1.0, XL - 0.2, FY + 2.2, ZM - 5, -Math.PI / 2, false);
    board(root, art(37), 1.6, 1.0, XL - 0.2, FY + 2.2, ZM + 5, -Math.PI / 2, false);
  }

  // ---------------- the worship hall
  let screenTex = null, pastor = null;
  const chairs = [];                                                 // [x, z] of every chair (for the congregation)
  {
    const hx0 = XL + 0.15, hw = X1 - T - hx0, hcx = (hx0 + X1 - T) / 2;
    box(flat, hw, 0.03, Z1 - Z0 - 2 * T, C.carpet, hcx, FY + 0.015, ZM);
    box(flat, hw, 0.05, Z1 - Z0 - 2 * T, C.ceil, hcx, FY + EAVE - 0.05, ZM);                                    // black ceiling
    for (const zz of [Z0 + T + 0.01, Z1 - T - 0.01]) box(flat, hw, EAVE, 0.02, C.hallWall, hcx, FY + EAVE / 2, zz);
    box(flat, 0.02, EAVE, Z1 - Z0 - 2 * T, C.hall, X1 - T - 0.01, FY + EAVE / 2, ZM);
    box(flat, 0.02, EAVE - LOBBY_H, Z1 - Z0, C.cream, X0 + T + 0.01, FY + LOBBY_H + (EAVE - LOBBY_H) / 2, ZM);  // (above the lobby ceiling, inside)
    // the roof steel: a frame every 6 m across, purlins, and two lighting trusses over the stage and mid-hall
    for (let x = hx0 + 3; x < X1 - 1; x += 6) {
      box(inParts, 0.3, 0.6, Z1 - Z0 - 0.6, C.truss, x, FY + EAVE - 0.4, ZM);
      for (const zz of [Z0 + 0.5, Z1 - 0.5]) box(inParts, 0.3, EAVE - 0.6, 0.4, C.truss, x, FY + (EAVE - 0.6) / 2, zz);
    }
    for (let zz = Z0 + 2; zz < Z1 - 1; zz += 3) box(inParts, hw, 0.18, 0.1, C.truss, hcx, FY + EAVE - 0.2, zz);
    const truss = (x, y, len) => {
      for (const [dy, dz] of [[0, -0.2], [0, 0.2], [-0.4, -0.2], [-0.4, 0.2]]) P(inParts, CY(0.03, 0.03, len, 8), 0x3a3b3f, x + (dz < 0 ? -0.2 : 0.2), y + dy, ZM, { rx: Math.PI / 2 });
      for (let zz = ZM - len / 2; zz < ZM + len / 2; zz += 0.6) box(inParts, 0.42, 0.42, 0.03, 0x3a3b3f, x, y - 0.2, zz);
      for (const zz of [ZM - len / 2 + 0.3, ZM + len / 2 - 0.3]) box(inParts, 0.04, FY + EAVE - y, 0.04, 0x55575c, x, (y + FY + EAVE) / 2, zz);
      for (let zz = ZM - len / 2 + 1; zz < ZM + len / 2 - 0.5; zz += 1.6) {                                    // light fixtures hanging under it
        P(inParts, CY(0.14, 0.18, 0.4, 12), 0x18191b, x, y - 0.65, zz); lights.push({ geo: CY(0.13, 0.13, 0.02, 12), color: [0x9b6cff, 0x5aa8ff, 0xfff0d8][Math.abs(Math.round(zz)) % 3], x, y: y - 0.86, z: zz });
      }
    };
    truss(STG.x0 - 2.5, FY + EAVE - 1.0, 24); truss(STG.x0 - 12, FY + EAVE - 1.0, 24);
    // the stage: black deck, a lit front edge, steps in the middle
    box(inParts, STG.x1 - STG.x0, STG.h, STG.z1 - STG.z0, C.black, (STG.x0 + STG.x1) / 2, FY + STG.h / 2, (STG.z0 + STG.z1) / 2);
    lights.push({ geo: B(0.02, 0.05, STG.z1 - STG.z0), color: 0x9b6cff, x: STG.x0 - 0.01, y: FY + STG.h - 0.06, z: (STG.z0 + STG.z1) / 2 });
    addWalkable((STG.x0 + STG.x1) / 2, (STG.z0 + STG.z1) / 2, 0, (STG.x1 - STG.x0) / 2, (STG.z1 - STG.z0) / 2, FY + STG.h);
    for (let k = 0; k < 2; k++) {
      box(inParts, 0.45, (k + 1) * 0.3, 5, C.black, STG.x0 - 0.9 + k * 0.45 + 0.225, FY + (k + 1) * 0.15, ZM);
      addWalkable(STG.x0 - 0.9 + k * 0.45 + 0.225, ZM, 0, 0.225, 2.5, FY + (k + 1) * 0.3);
    }
    // stage side walls (blockers): only the steps and the front edge to the sides lead up (a step of 0.9 is a climb)
    block(STG.x0 - 0.05, STG.z0, STG.x0 + 0.05, ZM - 2.5, FY + STG.h + 0.3, 'stage edge');
    block(STG.x0 - 0.05, ZM + 2.5, STG.x0 + 0.05, STG.z1, FY + STG.h + 0.3, 'stage edge');
    foot.push(['stage area', STG.x0, STG.z0, STG.x1, STG.z1]);
    // the back wall: an LED screen in the middle, two smaller ones, light strips, the wall in deep purple light
    screenTex = canvasTex(1280, 720, () => {});
    const scr = board(detail, screenTex, 11.2, 6.3, X1 - T - 0.14, FY + STG.h + 3.75, ZM, -Math.PI / 2, true);
    box(inParts, 0.14, 6.6, 11.5, 0x0c0c0d, X1 - T - 0.04, FY + STG.h + 3.75, ZM);
    void scr;
    for (const s of [-1, 1]) {
      box(inParts, 0.1, 2.6, 4.4, 0x0c0c0d, X1 - T - 0.05, FY + STG.h + 4.6, ZM + s * 9.6);
      board(detail, screenTex, 4.2, 2.36, X1 - T - 0.13, FY + STG.h + 4.6, ZM + s * 9.6, -Math.PI / 2, true);          // the side screens show the same
      for (let k = 0; k < 5; k++) lights.push({ geo: B(0.03, 6.8, 0.08), color: k % 2 ? 0x5a3c9a : 0x3a5ab0, x: X1 - T - 0.06, y: FY + STG.h + 3.4, z: ZM + s * (6.3 + k * 0.5) });
    }
    // the lectern: clear, on a black foot; the drums behind a clear shield, the keyboard, amps and monitors
    {
      const lx = STG.x0 + 2.6;
      glass.push({ geo: B(0.5, 1.12, 0.7), color: 0xffffff, x: lx, y: FY + STG.h + 0.62, z: ZM });
      box(inParts, 0.6, 0.06, 0.8, 0x1c1d20, lx, FY + STG.h + 0.03, ZM); box(inParts, 0.55, 0.03, 0.75, 0xc9ccd0, lx - 0.05, FY + STG.h + 1.2, ZM, { rz: 0.18 });
      block(lx - 0.3, ZM - 0.4, lx + 0.3, ZM + 0.4, FY + STG.h + 1.2, 'lectern');
      const dz = ZM + 7.5, dxx = STG.x1 - 2.6;
      for (const [ox, oz, r, h, c] of [[0, 0, 0.3, 0.45, 0xe9e6df], [-0.6, -0.5, 0.2, 0.25, 0xe9e6df], [-0.6, 0.5, 0.2, 0.25, 0xe9e6df], [0.3, 0.8, 0.25, 0.45, 0xe9e6df]]) {
        P(inParts, CY(r, r, h, 20), 0x5a2a2a, dxx + ox, FY + STG.h + 0.5 + h / 2, dz + oz); P(inParts, CY(r, r, 0.01, 20), c, dxx + ox, FY + STG.h + 0.5 + h + 0.01, dz + oz);
      }
      P(inParts, CY(0.32, 0.32, 0.5, 20), 0x5a2a2a, dxx + 0.35, FY + STG.h + 0.35, dz - 0.1, { rz: Math.PI / 2 });   // bass drum
      for (const [ox, oz] of [[-0.9, 0.9], [-0.9, -0.9], [0.2, -0.9]]) { P(inParts, CY(0.012, 0.012, 1.2, 6), 0xc9ccd0, dxx + ox, FY + STG.h + 0.6, dz + oz); P(inParts, CY(0.25, 0.25, 0.01, 20), 0xd4a63a, dxx + ox, FY + STG.h + 1.21, dz + oz); }
      for (let k = -2; k <= 2; k++) glass.push({ geo: B(0.02, 1.7, 0.6), color: 0xffffff, x: dxx - 1.4 + Math.abs(k) * 0.12, y: FY + STG.h + 0.85, z: dz + k * 0.58 });
      block(dxx - 1.5, dz - 1.4, dxx + 1.2, dz + 1.4, FY + STG.h + 1.7, 'drums');
      const kz = ZM - 7.5;
      box(inParts, 0.4, 0.06, 1.4, 0x1c1d20, STG.x1 - 3, FY + STG.h + 0.95, kz); box(inParts, 0.14, 0.02, 1.3, 0xf2f2ee, STG.x1 - 3.1, FY + STG.h + 0.99, kz);
      for (const s of [-1, 1]) box(inParts, 0.04, 0.92, 0.04, 0x8a8f96, STG.x1 - 3, FY + STG.h + 0.46, kz + s * 0.6, { rx: s * 0.25 });
      block(STG.x1 - 3.3, kz - 0.75, STG.x1 - 2.7, kz + 0.75, FY + STG.h + 1.0, 'keyboard');
      for (const zz of [ZM - 4.5, ZM + 4.5]) { box(inParts, 0.5, 0.35, 0.7, 0x1c1d20, STG.x0 + 0.5, FY + STG.h + 0.18, zz, { rz: -0.4 }); block(STG.x0 + 0.2, zz - 0.4, STG.x0 + 0.8, zz + 0.4, FY + STG.h + 0.4, 'monitor'); }
      for (const zz of [ZM - 10.5, ZM + 10.5]) { box(inParts, 0.7, 0.9, 0.9, 0x1c1d20, STG.x1 - 1.2, FY + STG.h + 0.45, zz); box(inParts, 0.02, 0.6, 0.7, 0x2a2b2e, STG.x1 - 1.56, FY + STG.h + 0.5, zz); block(STG.x1 - 1.6, zz - 0.5, STG.x1 - 0.8, zz + 0.5, FY + STG.h + 0.9, 'amp'); }
      // speakers hanging either side of the stage
      for (const zz of [STG.z0 - 1.2, STG.z1 + 1.2]) for (let k = 0; k < 4; k++) box(inParts, 0.7, 0.42, 1.1, 0x18191b, STG.x0 - 0.3, FY + EAVE - 1.6 - k * 0.44, zz, { rz: -0.04 * k });
    }
    // the chairs: rows facing the stage, a wide aisle down the middle and one at each side (one instanced mesh)
    {
      const seat = mergeParts([
        { geo: B(0.5, 0.06, 0.48), color: C.chairSeat, x: 0, y: 0.46, z: 0 }, { geo: B(0.06, 0.48, 0.5), color: C.chairSeat, x: -0.24, y: 0.72, z: 0, rz: -0.08 },
        { geo: B(0.42, 0.46, 0.03), color: C.chair, x: 0.02, y: 0.23, z: -0.23 }, { geo: B(0.42, 0.46, 0.03), color: C.chair, x: 0.02, y: 0.23, z: 0.23 },
      ]);
      const rowX0 = XL + 4.5, rowX1 = STG.x0 - 3.5, pitch = 1.05, cw = 0.56;
      const sections = [[Z0 + T + 1.6, ZM - 2.0], [ZM + 2.0, Z1 - T - 1.6]];
      for (let x = rowX0; x <= rowX1 + 0.01; x += pitch) {
        for (const [a, b] of sections) {
          const n = Math.floor((b - a) / cw);
          for (let k = 0; k < n; k++) chairs.push([x, a + (k + 0.5) * ((b - a) / n)]);
          block(x - 0.3, a, x + 0.3, b, FY + 0.95, 'chair row');
        }
      }
      const inst = new THREE.InstancedMesh(seat, PART_MAT, chairs.length), m4 = new THREE.Matrix4();
      chairs.forEach(([x, z], i) => inst.setMatrixAt(i, m4.makeTranslation(x, FY, z)));        // facing +x: the back is at -x
      inst.instanceMatrix.needsUpdate = true; inst.castShadow = false; inst.receiveShadow = true; detail.add(inst);
    }
    // the sound and lights desk at the back of the middle aisle
    {
      const sx = XL + 2.2;
      box(inParts, 1.4, 1.0, 3.6, C.black, sx, FY + 0.5, ZM); box(inParts, 1.0, 0.04, 3.2, 0x2a2b2e, sx + 0.1, FY + 1.02, ZM, { rz: 0.12 });
      for (let k = 0; k < 24; k++) lights.push({ geo: B(0.03, 0.01, 0.03), color: [0x30d158, 0xffd60a, 0xff453a][k % 3], x: sx + 0.1 + ((k % 4) - 1.5) * 0.18, y: FY + 1.05, z: ZM - 1.4 + Math.floor(k / 4) * 0.5 });
      for (const s of [-1, 1]) { box(inParts, 0.05, 0.4, 0.6, 0x1c1d20, sx - 0.3, FY + 1.3, ZM + s * 0.8); lights.push({ geo: B(0.01, 0.34, 0.54), color: 0x3a5ab0, x: sx - 0.27, y: FY + 1.3, z: ZM + s * 0.8 }); }
      block(sx - 0.7, ZM - 1.8, sx + 0.7, ZM + 1.8, FY + 1.1, 'sound desk');
    }
    // the hall's own light (dim, warm over the chairs; violet over the stage)
    for (let x = XL + 6; x < STG.x0 - 2; x += 9) for (const zz of [ZM - 8, ZM + 8]) addLamp(x, FY + EAVE - 1.0, zz, { ground: FY, floor: FY, power: 0.55, color: 0xffe2c0 });
    for (const zz of [ZM - 7, ZM, ZM + 7]) addLamp(STG.x0 + 1.5, FY + EAVE - 2.0, zz, { ground: FY + STG.h, floor: FY + STG.h, power: 0.8, color: 0xb9a4ff });
  }

  // ---------------- the back: air-conditioning units, the back door, steps
  {
    for (const zz of [ZM - 9, ZM - 5, ZM + 5, ZM + 9]) {
      box(parts, 1.3, 1.1, 1.3, 0xc9ccd0, X1 + 2.0, G + 0.75, zz); P(parts, CY(0.5, 0.5, 0.04, 20), 0x2a2b2e, X1 + 2.0, G + 1.32, zz);
      block(X1 + 1.3, zz - 0.7, X1 + 2.7, zz + 0.7, G + 1.4, 'air-con unit');
    }
    box(parts, 0.1, 2.2, 1.1, 0x6b7a70, X1 + 0.05, FY + 1.1, ZM); box(parts, 0.12, 0.1, 1.3, C.trim, X1 + 0.06, FY + 2.25, ZM);
    lights.push({ geo: B(0.06, 0.12, 0.3), color: 0xfff1cc, x: X1 + 0.1, y: FY + 2.6, z: ZM }); addLamp(X1 + 0.3, FY + 2.6, ZM, { ground: G + 0.2, power: 0.5 });
  }

  // ---------------- THE NATIVITY (Michael, 9 Dec 2026: "Around Christmas time please put a nativity out front. It appears
  // during human earth winter."): on the north front lawn, shown in real-world winter (the player's own calendar,
  // December, January and February). A timber stable open to the street, the manger with the baby, Mary on a hay bale,
  // Joseph with his staff, a donkey and sheep, two shepherds, the three wise men with their gifts, a lit star over the
  // roof, warm lamps, and a little sign. Built once and hidden out of season (its blockers lift with it).
  const nativity = new THREE.Group(); nativity.name = 'nativity'; root.add(nativity);
  const natBlocks = [], natLamps = [];
  {
    const np = [], nl = [], people = [];
    const nbox = (w, h, d, color, x, y, z, r) => np.push({ geo: B(w, h, d), color, x, y, z, ...r });
    const nblock = (x0, z0, x1, z1, top) => natBlocks.push(addBlocker((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, top));
    const SX0 = 1844.6, SX1 = 1848.8, SZ0 = 675.0, SZ1 = 681.4, SZM = (SZ0 + SZ1) / 2, EV = G + 2.5, RID = G + 3.5;
    const TIM = 0x6b4a2e, TIMDK = 0x4e3520, STRAW = 0xd9b86a, HAY = 0xc9a24e;
    // straw on the ground under it
    nbox(SX1 - SX0 + 1.0, 0.06, SZ1 - SZ0 + 0.6, STRAW, (SX0 + SX1) / 2 - 0.3, G + 0.1, SZM);
    // posts, the beams, the back wall of planks, half walls at the sides
    for (const x of [SX0, SX1]) for (const z of [SZ0, SZ1]) { nbox(0.2, EV - G, 0.2, TIMDK, x, (EV + G) / 2, z); nblock(x - 0.12, z - 0.12, x + 0.12, z + 0.12, EV); }
    for (const z of [SZ0, SZ1]) nbox(SX1 - SX0 + 0.3, 0.2, 0.2, TIM, (SX0 + SX1) / 2, EV, z);
    for (const x of [SX0, SX1]) nbox(0.2, 0.2, SZ1 - SZ0 + 0.3, TIM, x, EV, SZM);
    nbox(0.14, RID - G, 0.16, TIMDK, SX0, (RID + G) / 2, SZM); nbox(0.14, RID - G, 0.16, TIMDK, SX1, (RID + G) / 2, SZM);
    nbox(SX1 - SX0 + 0.6, 0.18, 0.18, TIM, (SX0 + SX1) / 2, RID, SZM);                                      // ridge beam
    for (let k = 0; k < 12; k++) { const z = SZ0 + 0.27 + k * (SZ1 - SZ0 - 0.4) / 11; nbox(0.06, EV - G - 0.1, 0.5, k % 2 ? TIM : 0x7a5838, SX1 + 0.05, (EV + G) / 2, z); }   // back planks
    nblock(SX1 - 0.1, SZ0, SX1 + 0.2, SZ1, EV);
    for (const z of [SZ0, SZ1]) { for (let k = 0; k < 3; k++) nbox(SX1 - SX0 - 1.4, 0.16, 0.06, TIM, (SX0 + SX1) / 2 + 0.7, G + 0.35 + k * 0.35, z); nblock(SX0 + 1.4, z - 0.08, SX1, z + 0.08, G + 1.2); }
    // the roof: two slopes of weathered boards, and a thatch edge
    const half = (SZ1 - SZ0) / 2 + 0.4, slope = Math.hypot(half, RID - EV), ang = Math.atan2(RID - EV, half);
    for (const sd of [-1, 1]) {
      nbox(SX1 - SX0 + 0.9, 0.08, slope, 0x5e4630, (SX0 + SX1) / 2, (RID + EV) / 2 + 0.08, SZM + sd * half / 2, { rx: sd * ang });
      for (let k = 0; k < 6; k++) nbox(SX1 - SX0 + 0.95, 0.03, 0.05, 0x46331f, (SX0 + SX1) / 2, EV + 0.12 + (RID - EV) * k / 6, SZM + sd * half * (1 - k / 6), { rx: sd * ang });
      nbox(SX1 - SX0 + 1.0, 0.12, 0.4, HAY, (SX0 + SX1) / 2, EV + 0.02, SZM + sd * (half - 0.1), { rx: sd * ang });
    }
    // the manger: a timber trough on crossed legs, full of hay, the baby wrapped in white
    const MX = 1846.6, MZ = SZM;
    nbox(0.55, 0.32, 1.0, TIM, MX, G + 0.62, MZ); nbox(0.5, 0.08, 0.95, HAY, MX, G + 0.8, MZ);
    for (const s of [-1, 1]) for (const r of [-0.45, 0.45]) nbox(0.07, 0.65, 0.07, TIMDK, MX + s * 0.2, G + 0.3, MZ + r * 0.9, { rx: s * 0.25 });
    np.push({ geo: new THREE.CapsuleGeometry(0.11, 0.32, 6, 12), color: 0xf6f3ec, x: MX, y: G + 0.9, z: MZ - 0.05, rx: Math.PI / 2 });
    np.push({ geo: new THREE.SphereGeometry(0.085, 14, 10), color: SKIN[1], x: MX, y: G + 0.93, z: MZ + 0.27 });
    nblock(MX - 0.35, MZ - 0.55, MX + 0.35, MZ + 0.55, G + 0.95);
    nl.push({ geo: new THREE.SphereGeometry(0.06, 8, 6), color: 0xfff1c4, x: MX, y: G + 1.15, z: MZ + 0.25 });      // a soft glow over the baby
    // people: still figures (the merged crowd parts), robes in plain colours; Mary sits on a hay bale
    const person = (look, x, z, face, pose = 'stand', y = G + 0.12) => { const g = mergeParts(personParts(look, pose)); g.rotateY(face); g.translate(x, y, z); people.push(g); };
    const robe = (c, skin, hair) => ({ shirt: c, pants: c, skin, hair, long: true });
    nbox(0.5, 0.45, 0.8, HAY, MX + 0.2, G + 0.33, MZ + 1.05);
    person(robe(0x3c5fa8, SKIN[1], 0x3a2a1c), MX + 0.2, MZ + 1.05, Math.PI, 'sit', G + 0.12 + 0.45 - 0.48 + 0.02);   // Mary, facing the manger
    np.push({ geo: new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), color: 0xf2efe6, x: MX + 0.2, y: G + 0.12 + 0.45 - 0.48 + 0.02 + 1.26, z: MZ + 1.05 });   // her white headscarf
    person(robe(0x8a6a3e, SKIN[2], 0x4a3220), MX + 0.4, MZ - 1.2, -0.3);                                       // Joseph
    np.push({ geo: CY(0.025, 0.03, 1.9, 8), color: TIMDK, x: MX + 0.15, y: G + 1.05, z: MZ - 1.45 });          // his staff
    nblock(MX - 0.1, MZ + 0.6, MX + 0.6, MZ + 1.5, G + 1.4); nblock(MX + 0.05, MZ - 1.6, MX + 0.7, MZ - 0.9, G + 1.9);
    // the donkey and the sheep in the back of the stable
    const ani = (kind, v, x, z, face) => { const m = new THREE.Mesh(animalGeometry(kind, v), ANIMAL_MAT); m.position.set(x, G + 0.12, z); m.rotation.y = face; m.castShadow = true; nativity.add(m); };
    ani('burro', 0, SX1 - 0.6, SZM - 1.4, -Math.PI / 2 + 0.3); nblock(SX1 - 1.2, SZM - 2.1, SX1 - 0.1, SZM - 0.7, G + 1.2);
    ani('sheep', 0, SX1 - 0.7, SZM + 1.8, -Math.PI / 2 - 0.4); ani('sheep', 1, 1844.4, 683.4, -Math.PI / 2 + 0.6);
    nblock(SX1 - 1.2, SZM + 1.4, SX1 - 0.2, SZM + 2.4, G + 1.0); nblock(1843.9, 682.9, 1844.9, 683.9, G + 1.0);
    // two shepherds with crooks on the south side, the three wise men with their gifts on the north side
    for (const [x, z, c, f] of [[1844.9, 682.3, 0x9a8a6a, 2.8], [1846.0, 683.3, 0x6e7a52, 3.05]]) {
      person(robe(c, SKIN[3 - (x > 1845 ? 1 : 0)], 0x1a1a1e), x, z, f);
      np.push({ geo: CY(0.025, 0.03, 1.8, 8), color: TIMDK, x: x - 0.32, y: G + 1.0, z: z - 0.1 });
      np.push({ geo: new THREE.TorusGeometry(0.12, 0.025, 6, 12, Math.PI), color: TIMDK, x: x - 0.2, y: G + 1.9, z: z - 0.1 });
      nblock(x - 0.45, z - 0.4, x + 0.35, z + 0.4, G + 1.9);
    }
    const kings = [[1844.9, 673.9, 0x7a2a8a, 0xd4a63a], [1845.9, 673.2, 0xa8322a, 0xc9ccd0], [1846.9, 674.0, 0x1f5d46, 0xd4a63a]];
    for (const [x, z, c, gift] of kings) {
      person(robe(c, x > 1846 ? SKIN[3] : SKIN[1 + (x > 1845.5 ? 1 : 0)], 0x2a2a2e), x, z, 0.35);
      np.push({ geo: CY(0.12, 0.1, 0.12, 12), color: 0xd4a63a, x, y: G + 0.12 + 1.78, z });                   // crown
      nbox(0.24, 0.18, 0.2, gift, x + 0.05, G + 0.12 + 1.0, z + 0.32);                                         // the gift held out
      nl.push({ geo: B(0.05, 0.05, 0.05), color: 0xfff0b0, x: x + 0.05, y: G + 0.12 + 1.12, z: z + 0.32 });
      nblock(x - 0.35, z - 0.35, x + 0.35, z + 0.5, G + 1.9);
    }
    // the star over the roof: five points, gold, lit, on a thin rod
    {
      const sh = new THREE.Shape();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.22 : 0.55, a = Math.PI / 2 + k * Math.PI / 5; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (k) sh.lineTo(px, py); else sh.moveTo(px, py); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); g.translate(0, 0, -0.05);
      nl.push({ geo: g, color: 0xffe28a, x: SX0 + 0.2, y: RID + 1.1, z: SZM, ry: Math.PI / 2 });
      np.push({ geo: CY(0.02, 0.02, 1.0, 6), color: 0x3a3b3f, x: SX0 + 0.25, y: RID + 0.45, z: SZM });
      natLamps.push(() => addLamp(SX0 + 0.1, RID + 1.1, SZM, { ground: G + 0.1, power: 0.6, color: 0xffe9a8 }));
    }
    // warm lamps on the ground pointing in, and a little sign
    for (const z of [SZ0 + 1, SZ1 - 1]) { np.push({ geo: CY(0.12, 0.16, 0.25, 12), color: 0x24292b, x: 1843.6, y: G + 0.2, z }); natLamps.push(() => addLamp(1843.8, G + 0.6, z, { ground: G + 0.1, power: 0.9, color: 0xffd9a0 })); }
    natLamps.push(() => addLamp(MX - 0.3, G + 2.2, MZ, { ground: G + 0.1, floor: G + 0.1, power: 0.7, color: 0xfff0d0 }));
    const natTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f4737'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#2f4737'; g.textAlign = 'center'; g.font = 'italic 700 58px "Brush Script MT", "Segoe Script", Georgia, serif'; g.fillText('Merry Christmas', w / 2, 92);
      g.font = '26px Georgia, serif'; g.fillText('"For unto you is born this day', w / 2, 150); g.fillText('in the city of David a Saviour"', w / 2, 184); g.font = 'italic 22px Georgia, serif'; g.fillText('Luke 2:11', w / 2, 222);
    });
    nbox(0.08, 0.9, 0.08, TIMDK, 1843.75, G + 0.45, 684.6); nbox(0.08, 0.9, 0.08, TIMDK, 1843.75, G + 0.45, 685.6);
    board(nativity, natTex, 1.2, 0.6, 1843.7, G + 1.05, 685.1, -Math.PI / 2, false); nbox(0.04, 0.64, 1.24, TIMDK, 1843.74, G + 1.05, 685.1);
    nblock(1843.6, 684.5, 1843.9, 685.7, G + 1.4);
    { const m = new THREE.Mesh(mergeParts(np), PART_MAT); m.castShadow = true; m.receiveShadow = true; nativity.add(m); }
    nativity.add(new THREE.Mesh(mergeParts(nl), LIGHT_MAT));
    if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; nativity.add(m); }
    foot.push(['nativity area', 1843.4, 672.4, SX1 + 0.3, 685.8]);
  }
  for (const b of natBlocks) b.userData = { top: b.topY };
  // winter on the player's own calendar (northern winter: December, January, February); ?winter=1 / ?winter=0 to test
  const urlWinter = (() => { try { const q = new URLSearchParams(location.search).get('winter'); return q == null ? null : q === '1'; } catch (e) { return null; } })();
  let winterForced = urlWinter;
  const isWinter = () => { if (winterForced != null) return winterForced; const m = new Date().getMonth() + 1; return m === 12 || m === 1 || m === 2; };
  let natOn = null;
  function showNativity() {
    const on = isWinter(); if (on === natOn) return; natOn = on;
    nativity.visible = on;
    for (const b of natBlocks) b.topY = on ? b.userData.top : -Infinity;
  }
  showNativity();
  if (isWinter()) for (const f of natLamps) f();                    // (its lamps only when it is up at load: a lamp cannot be taken back)

  // ---------------- merge
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  { const m = new THREE.Mesh(mergeParts(inParts), PART_MAT); m.receiveShadow = true; detail.add(m); }
  if (glass.length) { const m = new THREE.Mesh(mergeParts(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; root.add(m); }
  if (lights.length) root.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  if (flat.length) detail.add(new THREE.Mesh(mergeParts(flat), FLAT_MAT));

  // ---------------- people: the congregation (one merged crowd, built when first near), the pastor, the greeter
  const crowdG = new THREE.Group(); crowdG.visible = false; detail.add(crowdG);
  let crowdBuilt = false;
  function buildCrowd() {
    crowdBuilt = true;
    const r = mulberry32(0x5e12), list = [];
    const look = () => ({ shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], pants: PANTS[Math.floor(r() * PANTS.length)], skin: SKIN[Math.floor(r() * 4)], hair: HAIR[Math.floor(r() * HAIR.length)], long: r() < 0.4 });
    // fuller at the front and in the middle; about 120 people, kids among them (smaller)
    const rowX0 = chairs[0][0];
    for (const [x, z] of chairs) {
      const row = Math.round((x - rowX0) / 1.05), fromFront = 1 - row / 17, mid = 1 - Math.abs(z - ZM) / 16;
      if (r() > 0.05 + 0.22 * fromFront + 0.14 * mid) continue;
      const kid = r() < 0.22, k = kid ? 0.72 : 1;
      const g = mergeParts(personParts(look(), 'sit')); g.scale(k, k, k); g.rotateY(Math.PI / 2); g.translate(x + 0.04, FY + (0.47 - 0.48 * k), z); list.push(g);
    }
    // a few standing in the lobby with coffee
    for (let i = 0; i < 6; i++) { const g = mergeParts(personParts(look(), 'stand')); g.rotateY(r() * 6.28); g.translate(X0 + 2 + r() * 5, FY, Z0 + 3 + r() * 6); list.push(g); }
    if (list.length) { const m = new THREE.Mesh(mergeColored(list), PART_MAT); m.castShadow = true; crowdG.add(m); }
    crowdG.userData.count = list.length;
  }
  {
    const rig = makeRig(); dressRig(rig, { shirt: 0x3d5a73, pants: 0x2b2b30, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x2b1d14, shortSleeve: false });
    rig.root.scale.setScalar(0.64);
    const h = new THREE.Group(); h.add(rig.root); h.position.set(STG.x0 + 3.25, FY + STG.h, ZM + 0.1); h.rotation.y = -Math.PI / 2; animateHuman(rig, { speed: 0 }, 0);
    h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); detail.add(h); h.visible = false;
    pastor = { rig, g: h, t: 0 };
    // the greeter at the welcome desk (always there from 7 to 6)
    const gr = makeRig(); dressRig(gr, { shirt: 0x2f4737, pants: 0x35415c, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20, shortSleeve: true, dress: false });
    gr.root.scale.setScalar(0.63); const gh = new THREE.Group(); gh.add(gr.root); gh.position.set(X0 + 5.6, FY, ZM - 1.2); gh.rotation.y = -Math.PI / 2; animateHuman(gr, { speed: 0 }, 0); detail.add(gh);
  }

  // ================================================================= the service: clock, voice, captions
  let day = (() => { try { const n = parseInt(localStorage.getItem(DAY_KEY), 10); return Number.isFinite(n) ? n : 0; } catch (e) { return 0; } })();
  let lastHour = null, forced = null;                                // forced: null, or a fake start time (tests, "listen now")
  let tuned = false, inside = false;
  let mode = null;                                                    // what is playing: { kind: 'live'|'replay', s, lines, i, said }
  const spoken = [];                                                  // (tests) every line handed to the voice
  let caption = '', capWho = '';
  const sec = { now: 0 };
  const gameMinS = () => env.dayCycle / 1440;
  const hourNow = () => { const t = env.clockT ? env.clockT() : 0.125; return ((6 + t * 24) % 24 + 24) % 24; };
  const todays = () => sermonForDay(day);
  const totalS = (lines) => lines.reduce((a, l) => a + lineSeconds(l), 0);
  // how far into today's service, in real seconds (negative before 9:00), and the line the live service is on
  function liveAt() {
    const s = todays(), lines = serviceLines(s);
    const el = forced != null ? sec.now - forced : (hourNow() - SERVICE_H) * 60 * gameMinS();
    let acc = 0, i = 0;
    for (; i < lines.length; i++) { const d = lineSeconds(lines[i]); if (el < acc + d) break; acc += d; }
    return { s, lines, el, i, on: el >= 0 && i < lines.length, total: totalS(lines) };
  }
  const serviceEndsH = () => SERVICE_H + totalS(serviceLines(todays())) / (60 * gameMinS()) + 5 / 60;

  // ---- the voice (the browser's speech; with none, the captions still run on the clock)
  const synth = typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;
  let voice = null, speaking = null;                                  // speaking: { i, until } while a line is being said
  const vol = () => { try { const v = parseFloat(localStorage.getItem(VOL_KEY)); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.9; } catch (e) { return 0.9; } };
  function pickVoice() {
    if (!synth || voice) return voice;
    const vs = synth.getVoices() || [];
    const en = vs.filter((v) => /^en[-_]/i.test(v.lang));
    voice = en.find((v) => /daniel|alex|aaron|guy|david|google uk english male|google us english/i.test(v.name)) || en.find((v) => /en[-_]US/i.test(v.lang)) || en[0] || vs[0] || null;
    return voice;
  }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', () => { voice = null; pickVoice(); });
  function say1(line, i) {
    spoken.push(line); if (spoken.length > 200) spoken.shift();
    caption = line; capWho = PASTOR;
    const est = lineSeconds(line);
    speaking = { i, until: sec.now + est * 1.8 + 2, min: sec.now + 0.4 };
    if (!synth) { speaking.until = sec.now + est; return; }
    try {
      const u = new SpeechSynthesisUtterance(line);
      const v = pickVoice(); if (v) u.voice = v;
      u.lang = (v && v.lang) || 'en-US'; u.rate = 0.97; u.pitch = 0.95; u.volume = vol();
      u.onend = () => { if (speaking && speaking.i === i) speaking.until = Math.max(sec.now + 0.35, speaking.min); };
      u.onerror = () => { if (speaking && speaking.i === i) speaking.until = sec.now + est; };
      synth.speak(u);
    } catch (e) { speaking.until = sec.now + est; }
  }
  function hush() { if (synth) try { synth.cancel(); } catch (e) { /* ignore */ } speaking = null; }
  function stop(why) { hush(); mode = null; caption = ''; showCaption(); if (why) say(why, 4000); }

  // ---- the captions: a bar at the bottom of the screen while you are listening
  let capEl = null;
  function showCaption() {
    if (typeof document === 'undefined') return;
    const want = !!(mode && caption);
    if (!capEl && want) {
      capEl = document.createElement('div'); capEl.id = 'church-captions';
      capEl.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);max-width:min(760px,86vw);background:rgba(20,24,22,0.82);color:#f4efe4;font:500 17px/1.35 Georgia,serif;padding:10px 16px 11px;border-radius:12px;border-left:4px solid #6c9a44;z-index:40;pointer-events:none;text-align:left;box-shadow:0 4px 18px rgba(0,0,0,0.35)';
      document.body.appendChild(capEl);
    }
    if (!capEl) return;
    capEl.style.display = want ? 'block' : 'none';
    if (want) capEl.innerHTML = `<div style="font:700 11px sans-serif;letter-spacing:0.08em;color:#a9c98a;margin-bottom:3px">⛪ ${esc(mode.kind === 'live' ? 'LIVE · ' : '')}${esc(CHURCH.toUpperCase())} · ${esc(capWho)}${tuned && !inside ? ' · on your phone' : ''}</div>${esc(caption)}`;
  }

  // ---- the stage screen: the title and verse, and the words while he speaks
  let screenKey = '';
  function paintScreen(live) {
    const s = live.s, key = `${s.id}|${live.on}|${caption}`;
    if (key === screenKey || !screenTex) return; screenKey = key;
    const c = screenTex.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1d1640'); grd.addColorStop(1, '#173a5a'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.06)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(w * (k / 8), h * 1.1, 300 + k * 30, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = '#f4efe4';
    g.font = 'italic 700 64px "Brush Script MT", "Segoe Script", Georgia, serif'; g.fillText('Hill Country Fellowship', w / 2, 110);
    g.font = '700 84px Georgia, serif'; g.fillText(s.title, w / 2, 260);
    g.font = '600 44px Georgia, serif'; g.fillStyle = '#c9b8ff'; g.fillText(s.verse, w / 2, 330);
    g.fillStyle = '#f4efe4';
    if (live.on && caption) { g.font = '500 40px Georgia, serif'; wrap(g, caption, w - 160).slice(0, 4).forEach((l, k) => g.fillText(l, w / 2, 450 + k * 56)); }
    else { g.font = '500 40px Georgia, serif'; g.fillText(live.el < 0 ? 'Service starts at 9:00 AM' : 'Thanks for coming! See you tomorrow at 9:00 AM', w / 2, 480); }
    screenTex.needsUpdate = true;
  }

  // ---- each frame
  let near = false;
  function update(dt, px, py, pz) {
    sec.now += dt;
    if ((sec.tick = (sec.tick || 0) + 1) % 120 === 0) showNativity();   // (the calendar, now and then)
    const h = hourNow();
    // a new morning: the next message (the day turns at 3 AM, so a late night is still "today")
    // (crossing 3 AM, also in one jump such as a night's sleep: the clock went forward past it, or round past midnight and on)
    if (lastHour != null && ((lastHour < 3 && h >= 3) || (h < lastHour - 0.001 && (lastHour < 3 || h >= 3)))) { day++; try { localStorage.setItem(DAY_KEY, String(day)); } catch (e) { /* this visit */ } }
    lastHour = h;
    const d = Math.hypot(px - (X0 + X1) / 2, pz - ZM);
    near = d < 140;
    detail.visible = d < 110;
    inside = px > X0 && px < X1 && pz > Z0 && pz < Z1 && py < FY + EAVE;
    const live = liveAt();
    if (forced != null && live.el > live.total + 5) forced = null;
    // the people come at 8:30 and leave half an hour after the end
    const busy = forced != null || (h >= DOORS_OPEN_H && h < serviceEndsH() + 0.5);
    if (detail.visible && busy && !crowdBuilt) buildCrowd();
    crowdG.visible = busy;
    pastor.g.visible = live.on || (busy && h >= SERVICE_H - 0.1 && h < serviceEndsH());
    if (pastor.g.visible) {                                           // he talks with his hands a little while speaking
      pastor.t += dt; animateHuman(pastor.rig, { speed: 0 }, dt);
      const talk = speaking && mode && mode.kind === 'live' ? 1 : 0.2;
      pastor.rig.armR.rotation.x = -0.35 - talk * (0.25 + 0.2 * Math.sin(pastor.t * 2.1));
      pastor.rig.armL.rotation.x = -0.3 - talk * 0.12 * (1 + Math.sin(pastor.t * 1.3 + 1));
      pastor.g.rotation.y = -Math.PI / 2 + Math.sin(pastor.t * 0.35) * 0.35;
    }
    if (detail.visible) paintScreen(live);

    // what should be playing: a replay you picked, or the live service (if you are inside or tuned in)
    const wantLive = live.on && (inside || tuned);
    if (mode && mode.kind === 'live' && !wantLive) {
      stop(live.on ? null : (tuned ? `⛪ That's the end of this morning's message. Next service: tomorrow at 9:00 AM.` : null));
      if (!live.on && tuned) tuned = false;
    }
    if (!mode && wantLive) { mode = { kind: 'live', s: live.s, lines: live.lines, said: -1 }; if (!inside) say(`⛪ Tuned in: ${CHURCH}, live. "${live.s.title}".`, 4500); }
    if (mode && mode.kind === 'replay' && (inside && live.on)) { hush(); mode = null; }        // walking in to the live service: that wins
    if (mode) {
      const busyVoice = speaking && sec.now < speaking.until;
      if (!busyVoice) {
        speaking = null;
        if (mode.kind === 'live') {
          // say the next line; if you fell more than three lines behind (or just tuned in), join where the service is now
          const next = mode.said < 0 || live.i - mode.said > 3 ? live.i : mode.said + 1;
          if (next <= live.i + 1 && next < mode.lines.length) { mode.said = next; say1(mode.lines[next], next); }
        } else {
          const next = mode.said + 1;
          if (next < mode.lines.length) { mode.said = next; say1(mode.lines[next], next); }
          else stop(`⛪ That was "${mode.s.title}". Thanks for listening!`);
        }
      }
    }
    showCaption();
  }

  // ---- E prompts
  const desk = { x: X0 + 3.6, z: ZM, y: FY, r: 1.8, get label() { return `⛪ Press E — welcome desk (today: "${todays().title}")`; },
    use: () => {
      const live = liveAt(), h = hourNow();
      if (live.on) say(`⛪ Good morning! The service is on now in the hall: "${live.s.title}" (${live.s.verse}). Go on in and grab a seat.`, 6500);
      else if (h < SERVICE_H) say(`⛪ Good morning! The service is at 9:00 AM. Today's message is "${live.s.title}". Have a coffee while you wait.`, 6500);
      else say(`⛪ Welcome to ${CHURCH}! Today's message was "${live.s.title}". The next one is tomorrow at 9:00 AM, and you can listen again on the ⛪ Church app on your phone.`, 7500);
    } };
  const coffee = { x: X0 + 4.5, z: Z0 + T + 1.4, y: FY, r: 1.6, label: '☕ Press E — a free coffee or hot chocolate', use: () => say('☕ Here is a hot chocolate, on the house. Careful, it is hot!', 4000) };
  const sign = { x: 1844.2, z: 700.8, y: G, r: 2.2, get label() { return '⛪ Press E — read the sign'; }, use: () => say(`⛪ ${CHURCH}. Morning service every day at 9:00 AM. Today: "${todays().title}". Everyone welcome!`, 6000) };
  const seatsE = { x: XL + 3.2, z: ZM, y: FY, r: 2.2, get label() { const l = liveAt(); return l.on ? `🎧 The service is on: "${l.s.title}" (you are hearing it)` : `⛪ Press E — when is the service?`; },
    use: () => { const l = liveAt(); if (!l.on) say(`⛪ The morning service is at 9:00 AM. You can also listen again on your phone (⛪ Church app).`, 5000); } };
  amenities.push(desk, coffee, sign, seatsE);

  // ================================================================= the phone app: ⛪ Church
  const fmtH = (hh) => { const m = Math.round(hh * 60) % 1440, H = Math.floor(m / 60), M = m % 60; return `${(H % 12) || 12}:${String(M).padStart(2, '0')} ${H >= 12 ? 'PM' : 'AM'}`; };
  function tuneIn(on = true) {
    tuned = !!on;
    if (!tuned && mode && mode.kind === 'live' && !inside) stop();
    if (tuned && mode && mode.kind === 'replay') { hush(); mode = null; }
    const l = liveAt();
    if (tuned && !l.on) say(`⛪ Nothing on right now. The live service is at 9:00 AM; your phone will play it when it starts.`, 5000);
    return tuned;
  }
  function playMessage(i) {
    const s = SERMONS[((i % SERMONS.length) + SERMONS.length) % SERMONS.length];
    hush(); tuned = false; mode = { kind: 'replay', s, lines: serviceLines(s), said: -1 };
    say(`⛪ Playing "${s.title}" on your phone.`, 3500);
  }
  const GREEN = '#2f4737';
  registerPhoneApp({
    id: 'church', name: 'Church', icon: '⛪', bg: `linear-gradient(160deg,${GREEN},#6c9a44)`, title: '⛪ Hill Country Fellowship', live: true,
    paint(content, repaint) {
      const l = liveAt(), h = hourNow(), playing = mode && mode.kind === 'replay' ? mode.s : null;
      const status = l.on ? `<span style="color:#ff453a;font-weight:700">● LIVE</span> now: <b>${esc(l.s.title)}</b> · ${esc(l.s.verse)}`
        : h < SERVICE_H ? `Next service: <b>today at 9:00 AM</b> · "${esc(l.s.title)}"`
          : `Next service: <b>tomorrow at 9:00 AM</b> · "${esc(sermonForDay(day + 1).title)}"`;
      const btn = (attr, label, bg) => `<button type="button" ${attr} style="display:block;width:100%;margin:8px 0;padding:12px;border-radius:12px;border:none;background:${bg};color:#fff;font:700 15px sans-serif;cursor:pointer;">${label}</button>`;
      content.innerHTML = `<div style="padding:14px 16px;">
        <div style="font:italic 700 22px Georgia,serif;color:#d9e8c8">Hill Country Fellowship</div>
        <div style="color:#c7c7cc;font-size:12px;margin:2px 0 10px">Downtown Austin, by the lake · morning service every day at 9:00 AM</div>
        <div style="padding:12px;border-radius:14px;background:#1c1c1e;border:2px solid ${l.on ? '#ff453a' : GREEN};font-size:14px;line-height:1.4">${status}
          ${mode && caption ? `<div style="margin-top:8px;color:#e5e5ea;font:italic 14px Georgia,serif">“${esc(caption)}”</div>` : ''}</div>
        ${tuned ? btn('data-tune="0"', '⏹ Stop listening', '#3a3a3c') : btn('data-tune="1"', l.on ? '🎧 Tune in live' : '🔔 Tune in (plays at 9:00 AM)', GREEN)}
        ${playing ? btn('data-stop', `⏹ Stop "${esc(playing.title)}"`, '#3a3a3c') : ''}
        <label style="display:flex;align-items:center;gap:10px;color:#c7c7cc;font-size:13px;margin:4px 0 10px">🔊 Voice <input type="range" min="0" max="1" step="0.05" value="${vol()}" data-vol style="flex:1"></label>
        <div style="font:700 15px sans-serif;margin:10px 0 4px">Listen again</div>
        ${SERMONS.map((s, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #2c2c2e"><div style="flex:1"><b>${esc(s.title)}</b><br><span style="color:#8e8e93;font-size:12px">${esc(s.verse)}${s === l.s ? ' · today' : ''}</span></div><button type="button" data-play="${i}" style="padding:7px 12px;border-radius:10px;border:none;background:#2c2c2e;color:#fff;font:600 13px sans-serif;cursor:pointer">▶</button></div>`).join('')}
        ${btn('data-go', '📍 Go to the church', '#2c2c2e')}
        <div style="color:#8e8e93;font-size:11px;margin-top:6px">${esc(PASTOR)} and these messages are made up for the game.</div>
      </div>`;
      const q = (s) => content.querySelectorAll(s);
      q('[data-tune]').forEach((el) => el.addEventListener('click', () => { tuneIn(el.dataset.tune === '1'); repaint(); }));
      q('[data-stop]').forEach((el) => el.addEventListener('click', () => { stop(); repaint(); }));
      q('[data-play]').forEach((el) => el.addEventListener('click', () => { playMessage(+el.dataset.play); repaint(); }));
      q('[data-vol]').forEach((el) => el.addEventListener('input', () => { try { localStorage.setItem(VOL_KEY, el.value); } catch (e) { /* ignore */ } }));
      q('[data-go]').forEach((el) => el.addEventListener('click', () => { if (env.goTo) env.goTo(PLACE); }));
    },
  });

  // ================================================================= the G menu, and the rest
  const PLACE = 'Hill Country Fellowship (Austin church)';
  function teleports() { const l = liveAt(); return [{ name: PLACE, state: l.on ? `⛪ LIVE now: ${l.s.title}` : '⛪ morning service 9:00 AM · walk in' }]; }
  function teleport(name, spawn) {
    if (name !== PLACE) return false;
    spawn(PORCH.x0 - 6, ZM); say(`⛪ ${CHURCH}, Austin. Walk in through the glass doors. The service is every morning at 9:00 AM.`, 6000);
    return true;
  }
  return {
    root, env, amenities, foot, update, teleports, teleport, tuneIn, playMessage,
    near: (x, z) => (Math.hypot(x - (X0 + X1) / 2, z - ZM) < 45 ? amenities : []),
    state: () => { const l = liveAt(); return { day, hour: +hourNow().toFixed(3), live: l.on, line: l.i, of: l.lines.length, title: l.s.title, tuned, inside, mode: mode ? mode.kind : null, said: mode ? mode.said : -1, speaking: !!speaking, caption, crowd: crowdG.userData.count || 0, crowdOn: crowdG.visible, pastor: pastor.g.visible, synth: !!synth, voice: voice ? voice.name : null }; },
    forceLive(on = true) { forced = on ? sec.now : null; },              // (tests) start today's service right now
    setDay(n) { day = n; },
    setWinter(on) { winterForced = on == null ? null : !!on; showNativity(); return nativity.visible; },   // (tests) null = the real calendar
    get nativity() { return nativity.visible; },
    get caption() { return caption; }, spoken, chairs: chairs.length,
    places: [{ name: PLACE, x: PORCH.x0 - 6, z: ZM, kind: 'stop' }],
    checkClear() {
      const f = foot.filter((q) => !q[0].endsWith(' area')), bad = [];
      for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { const a = f[i], b = f[j]; if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${a[0]} / ${b[0]}`); }
      return bad;
    },
  };
}
