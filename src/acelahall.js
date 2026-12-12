// acelahall.js — the 🚆 Train Store app and the ACELA DISPLAY HALL near Austin (Michael, 12 Dec 2026).
//
// The ask: "In the game I would like to add an Acela train. The Acela train is bought from a special train store on the
// phone. Once you buy the train it goes to a train display room near Austin. Once at the display room you can spawn as
// many trains as you want. In the building there should be 10 train tracks. The building should have American Racing livery vibes
// as well as Esteban Ocon Helmet vibes. I want the Acela train to cost 600 coins."
//
//   the store:  🚆 Train Store, a phone app (always on the phone). The NextGen Acela, 600 coins, Phone Pay. Bought once,
//               kept for good (localStorage SAVE).
//   delivery:   the set leaves the factory when you pay and rolls into the hall on track 1 DELIVER_S real seconds later
//               (if you are in or near the hall the track door lifts and you watch it come in; otherwise it is waiting).
//   the hall:   ACELA_HALL in route.js. 68 x 235 m, 13 m to the eaves, ten tracks side by side (6.2 m apart), each long
//               enough for the whole 212 m set. You walk in by the glass doors in the back wall into the lobby, where every
//               track ends at a red buffer stop and has its own console:
//                 an empty track:  E  spawns an Acela on it (free, as often as you like)
//                 a full track:    E  takes that Acela out onto the main line (it is put in the Austin station yard and
//                                  you are put beside it), so the track is free to spawn another
//               and the big console in the middle of the lobby fills every empty track at once.
//   the look:   American Racing livery: white, black and red (black base, a red band, white above, red and black slashes on the
//               walls). Esteban Ocon's helmet: a giant helmet on a plinth in the lobby, black with red flashes and a
//               blue-white-red stripe over the top, and helmet-style panels down both long walls with his 31. The game's
//               own artwork in those colours, no team logos.
//
//   const fx = createAcelaHall({ scene, toast, charge, spawnOut, goTo })
//   fx.update(dt, px, pz)  fx.near(x, z)  fx.teleports()  fx.teleport(name, spawn)
//   fx.env.charge(merchant, coins, onPaid, label)   how it is paid (main.js: Phone Pay); a test may swap it
//   fx.buy()  fx.state()  fx.finishNow()  fx.spawnOn(k)  fx.takeOut(k)  fx.fillAll()     (tests: TCNM.acelaHallFx)
import * as THREE from 'three';
import { ACELA_HALL } from './route.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { mergeParts, mulberry32 } from './util.js';
import { sign } from './terminal.js';
import { registerPhoneApp } from './phone.js';
import { helmetMesh } from './gfx/helmet.js';
import { buildAcelaSet, ACELA_LENGTH } from './acela.js';

export const ACELA_PRICE = 600;
export const TRACKS = 10;
const SAVE = 'tcnm_acela_hall_v1';
const DELIVER_S = 45;                     // real seconds from paying to the set standing on track 1
const SEE = 450;                          // m: the trains in the hall are drawn nearer than this
const SP = 6.2;                           // m between track centres
const HW = 34, HL = 117.5;                // half width, half length of the hall
const EAVE = 13;
const LOBBY = 12;                         // m from the back wall to the buffer stops
const FRONT_AISLE = 6;                    // m between the nose of a set and the front wall
const OUT = 24;                           // m the rails run on outside the track doors
const GAP = 0.3;                          // m between cars
const DOOR_W = 4.8, DOOR_H = 6.2;          // a track door
const BLK = 0x151619, RED = 0xd0121b, WHITE = 0xf3f4f6, GREY = 0x9a9ea5, STEEL = 0x7d8288, DARK = 0x2a2c30;
const BLUE_FR = 0x1d3f9a;                  // the blue of the tricolour on the helmet
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const trackU = (k) => (k - (TRACKS - 1) / 2) * SP;          // track k (0..9) across the hall
const V_BUFFER = -HL + LOBBY;                                       // the buffer stops
const V_NOSE = HL - FRONT_AISLE;                                    // where the front of a set stands
const V_BACK = V_NOSE - ACELA_LENGTH - GAP * 10;                    // where the back of a set stands

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
const SHINY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 });
const LAMP = new THREE.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false });
const SKY = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1, depthWrite: false });

// ---------------------------------------------------------------- the painted walls (canvas)
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
const hexs = (c) => '#' + c.toString(16).padStart(6, '0');
// American Racing vibes: a white wall over a black base, a red band, and red and black slashes leaning forward
function haasWall(g, W, H, seed) {
  const r = mulberry32(seed);
  g.fillStyle = hexs(WHITE); g.fillRect(0, 0, W, H);
  g.fillStyle = hexs(BLK); g.fillRect(0, H * 0.72, W, H * 0.28);
  g.fillStyle = hexs(RED); g.fillRect(0, H * 0.66, W, H * 0.06);
  for (let x = -H; x < W; x += H * (1.6 + r() * 0.8)) {               // slashes
    const w = H * (0.08 + r() * 0.14);
    g.fillStyle = r() < 0.6 ? hexs(RED) : hexs(BLK);
    g.beginPath(); g.moveTo(x, H * 0.66); g.lineTo(x + w, H * 0.66); g.lineTo(x + w + H * 0.5, 0); g.lineTo(x + H * 0.5, 0); g.closePath(); g.fill();
  }
  g.fillStyle = '#c9ccd1'; g.fillRect(0, H * 0.64, W, H * 0.012);
}
// Ocon helmet vibes: a black panel, red flashes from the left, a blue-white-red stripe, the 31
function helmetPanel(g, W, H) {
  g.fillStyle = hexs(BLK); g.fillRect(0, 0, W, H);
  g.fillStyle = hexs(RED);
  for (const [y, k] of [[0.18, 1], [0.42, 0.8], [0.66, 0.62]]) {
    g.beginPath(); g.moveTo(0, H * (y - 0.07)); g.lineTo(W * 0.7 * k, H * (y - 0.02)); g.lineTo(W * 0.78 * k, H * y); g.lineTo(W * 0.7 * k, H * (y + 0.02)); g.lineTo(0, H * (y + 0.07)); g.closePath(); g.fill();
  }
  const sy = H * 0.86, sh = H * 0.035;
  g.fillStyle = hexs(BLUE_FR); g.fillRect(0, sy - sh * 1.5, W, sh);
  g.fillStyle = hexs(WHITE); g.fillRect(0, sy - sh * 0.5, W, sh);
  g.fillStyle = hexs(RED); g.fillRect(0, sy + sh * 0.5, W, sh);
  g.font = `italic 900 ${Math.round(H * 0.42)}px "Segoe UI", Verdana, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillStyle = hexs(WHITE); g.fillText('31', W * 0.95, H * 0.42);
  g.strokeStyle = hexs(RED); g.lineWidth = H * 0.012; g.strokeText('31', W * 0.95, H * 0.42);
}

// ---------------------------------------------------------------- the building
function buildHall(root, site) {
  const P = [], S = [], L = [], K = [];
  const put = (list, geo, color, x, y, z, ry = 0) => list.push({ geo, color, x, y, z, ry });
  const FY = 0;                                                        // the floor (root sits at floor height)
  // floor: dark track beds, light walkways between, red edge lines; the slab runs out under the outside rails
  put(P, B(HW * 2 + 0.8, 1.2, HL * 2 + 0.8), 0x6d7177, 0, -0.6, 0);
  put(P, B(HW * 2, 0.04, HL * 2), 0x8f9399, 0, 0.0, 0);
  for (let k = 0; k < TRACKS; k++) {
    const u = trackU(k), len = HL * 2 - LOBBY + 0.2, vc = V_BUFFER + len / 2 - 0.2;
    put(P, B(3.0, 0.05, len), DARK, u, 0.01, vc);
    for (const s of [-1, 1]) put(P, B(0.14, 0.055, len), RED, u + s * 1.62, 0.012, vc);
  }
  put(P, B(HW * 2 - 1, 0.05, 0.25), RED, 0, 0.012, V_BUFFER - 0.7);       // the lobby edge
  // rails: 1.435 m gauge, flush-sleepered track from the buffer stops out through the doors to an end stop outside
  for (let k = 0; k < TRACKS; k++) {
    const u = trackU(k), v0 = V_BUFFER, v1 = HL + OUT, len = v1 - v0, vc = (v0 + v1) / 2;
    for (const s of [-1, 1]) { put(S, B(0.072, 0.09, len), STEEL, u + s * 0.7535, 0.045, vc); put(P, B(0.16, 0.02, len), 0x3b3d41, u + s * 0.7535, 0.004, vc); }
    for (let v = HL + 0.6; v < v1; v += 0.65) put(P, B(2.5, 0.16, 0.24), 0x5a4a3c, u, -0.06, v);          // sleepers outside
    // buffer stop in the hall: a black frame, a red beam, two buffers
    put(P, B(2.8, 1.2, 0.4), BLK, u, 0.6, v0 - 0.4);
    put(P, B(3.0, 0.5, 0.3), RED, u, 1.15, v0 - 0.12);
    for (const s of [-1, 1]) {
      S.push({ geo: CY(0.22, 0.22, 0.5, 16), color: 0xb9bdc3, x: u + s * 0.88, y: 1.12, z: v0 + 0.15, rx: Math.PI / 2 });
      P.push({ geo: CY(0.3, 0.3, 0.06, 16), color: BLK, x: u + s * 0.88, y: 1.12, z: v0 + 0.42, rx: Math.PI / 2 });
    }
    // and an end stop outside
    put(P, B(2.6, 1.0, 0.5), RED, u, 0.5, v1 + 0.4);
  }
  // walls: black base, red band, white above, a black cap; glass clerestory down the long walls
  const wallSeg = (x, z, w, d, ry = 0) => {
    put(P, B(w, 3.6, d), BLK, x, 1.8, z, ry);
    put(P, B(w + 0.02, 0.8, d + 0.02), RED, x, 4.0, z, ry);
    put(P, B(w, EAVE - 4.4, d), WHITE, x, 4.4 + (EAVE - 4.4) / 2, z, ry);
    put(P, B(w + 0.06, 0.6, d + 0.06), BLK, x, EAVE + 0.3, z, ry);
  };
  const T = 0.45;
  for (const s of [-1, 1]) {                                   // the long walls
    wallSeg(s * HW, 0, T, HL * 2);
    for (let v = -HL + 6; v < HL - 6; v += 9) put(P, B(T + 0.06, 2.6, 7.2), 0x1e2a33, s * HW, 9.6, v);   // clerestory windows
    for (let v = -HL; v <= HL + 0.1; v += 9) put(P, B(0.5, EAVE, 0.5), 0xdadde1, s * (HW - 0.45), EAVE / 2, v);   // columns inside
  }
  // the front wall: ten track doors, each in a red frame; the roller doors are their own meshes (they lift)
  const doorEdges = [];
  for (let k = 0; k < TRACKS; k++) doorEdges.push(trackU(k) - DOOR_W / 2, trackU(k) + DOOR_W / 2);
  let uPrev = -HW;
  for (let k = 0; k < TRACKS; k++) {
    const a = trackU(k) - DOOR_W / 2, b = trackU(k) + DOOR_W / 2;
    if (a - uPrev > 0.05) wallSeg((a + uPrev) / 2, HL, a - uPrev, T);
    // over the door: the wall above the opening
    put(P, B(DOOR_W, EAVE - DOOR_H, T), WHITE, trackU(k), DOOR_H + (EAVE - DOOR_H) / 2, HL);
    put(P, B(DOOR_W + 0.02, 0.8, T + 0.02), RED, trackU(k), 4.0, HL + 0.6);     // (the band jumps the door on a little hood)
    for (const s of [-1, 1]) put(P, B(0.35, DOOR_H + 0.35, T + 0.3), RED, trackU(k) + s * (DOOR_W / 2 + 0.17), (DOOR_H + 0.35) / 2, HL);
    put(P, B(DOOR_W + 0.7, 0.35, T + 0.3), RED, trackU(k), DOOR_H + 0.17, HL);
    uPrev = b;
  }
  if (HW - uPrev > 0.05) wallSeg((HW + uPrev) / 2, HL, HW - uPrev, T);
  // the back wall with the glass entrance in the middle (6 m wide) and a red canopy over it
  const EW = 3.0;
  wallSeg(-(HW + EW) / 2, -HL, HW - EW, T); wallSeg((HW + EW) / 2, -HL, HW - EW, T);
  put(P, B(EW * 2, EAVE - 3.4, T), WHITE, 0, 3.4 + (EAVE - 3.4) / 2, -HL);
  put(P, B(EW * 2 + 3, 0.35, 4.2), RED, 0, 3.6, -HL - 2.1);
  put(P, B(EW * 2 + 3, 0.12, 4.2), BLK, 0, 3.4, -HL - 2.1);
  for (const s of [-1, 1]) put(S, CY(0.12, 0.12, 3.4, 12), 0xc4c7cc, s * (EW + 1.2), 1.7, -HL - 3.9);
  put(P, B(22, 0.4, 14), 0xb8b4aa, 0, -0.2, -HL - 7.2);                         // the paved forecourt
  for (const s of [-1, 1]) put(P, B(0.3, 0.42, 14), RED, s * 11, -0.18, -HL - 7.2);
  // the roof: a flat deck on black trusses every 9 m, rows of lamps under them, skylight strips between
  put(P, B(HW * 2 + 0.6, 0.5, HL * 2 + 0.6), 0x5b5f66, 0, EAVE + 0.85, 0);
  for (let v = -HL + 4.5; v < HL; v += 9) {
    put(P, B(HW * 2 - 0.9, 0.3, 0.3), BLK, 0, EAVE - 0.3, v);
    put(P, B(HW * 2 - 0.9, 0.3, 0.3), BLK, 0, EAVE - 1.9, v);
    for (let u = -HW + 3; u < HW - 2; u += 4.2) { P.push({ geo: B(0.12, 2.3, 0.12), color: BLK, x: u, y: EAVE - 1.1, z: v, rz: ((Math.round((u + HW) / 4.2)) % 2 ? 1 : -1) * 0.55 }); }
    for (let k = 0; k < TRACKS; k++) put(L, B(1.6, 0.08, 0.5), 0xffffff, trackU(k), EAVE - 2.12, v);
  }
  for (let k = 0; k <= TRACKS; k++) put(K, B(1.4, 0.06, HL * 2 - 2), 0xc9dcea, (k - TRACKS / 2) * SP, EAVE + 0.58, 0);  // skylights (daylight through them)
  put(P, B(HW * 2 - 1, 0.05, HL * 2 - 1), 0x7b8088, 0, EAVE + 0.57, 0);                                                    // the roof's underside
  const mk = (list, mat) => { if (!list.length) return null; const m = new THREE.Mesh(mergeParts(list), mat); m.receiveShadow = true; root.add(m); return m; };
  mk(P, MAT); mk(S, SHINY); mk(L, LAMP); mk(K, SKY);
  // the entrance glass (two leaves)
  for (const s of [-1, 1]) { const g = new THREE.Mesh(B(EW - 0.1, 3.3, 0.06), GLASS); g.position.set(s * EW / 2, 1.65, -HL); g.renderOrder = 2; root.add(g); }

  // the painted walls: American Racing slashes along the long walls inside, Ocon helmet panels between them
  const longMat = (seed) => new THREE.MeshLambertMaterial({ map: canvasTex('haas' + seed, 2048, 256, (g, W, H) => haasWall(g, W, H, seed)) });
  const helmMat = new THREE.MeshLambertMaterial({ map: canvasTex('helm', 512, 512, helmetPanel) });
  for (const s of [-1, 1]) {
    const runs = 4, runL = (HL * 2 - 30) / runs;
    for (let i = 0; i < runs; i++) {
      const v = -HL + 15 + runL * (i + 0.5);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(runL - 10, 6.2), longMat(11 + i + (s > 0 ? 7 : 0)));
      m.position.set(s * (HW - T / 2 - 0.03), 4.6, v); m.rotation.y = -s * Math.PI / 2; root.add(m);
      if (i < runs - 1) {
        const h = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), helmMat);
        h.position.set(s * (HW - T / 2 - 0.03), 4.6, v + runL / 2); h.rotation.y = -s * Math.PI / 2; root.add(h);
      }
    }
  }
  // outside: the same American Racing slashes along both long walls, high up
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(64, 8), longMat(31 + i + (s > 0 ? 5 : 0)));
    m.position.set(s * (HW + T / 2 + 0.04), 8.6, -HL + 40 + i * 78); m.rotation.y = s * Math.PI / 2; root.add(m);
  }
  // signs
  sign(root, 'ACELA DISPLAY HALL', '#151619', '#ffffff', 26, 3.0, 0, EAVE - 2.4, -HL - T / 2 - 0.05, Math.PI, { lit: true, sub: 'TCNM RAILWAY · TEN TRACKS' });
  sign(root, 'ACELA DISPLAY HALL', '#151619', '#ffffff', 30, 3.4, 0, EAVE - 2.6, HL + T / 2 + 0.05, 0, { lit: true });
  for (const s of [-1, 1]) sign(root, 'ACELA DISPLAY HALL', '#d0121b', '#ffffff', 34, 3.6, s * (HW + T / 2 + 0.05), 3.9 + 0.02, -HL + 30, s * Math.PI / 2, { lit: true });
  for (let k = 0; k < TRACKS; k++) {
    sign(root, String(k + 1), '#ffffff', '#d0121b', 1.6, 1.6, trackU(k), 7.6, V_BUFFER - 0.2, 0, { lit: true, px: 256 });
    sign(root, String(k + 1), '#151619', '#ffffff', 1.4, 1.4, trackU(k), DOOR_H + 1.3, HL + T / 2 + 0.2, 0, { px: 256 });
  }
  // the Ocon helmet: a giant one in the middle of the lobby, on a black and red plinth, looking down the tracks
  const plinth = new THREE.Mesh(mergeParts([
    { geo: CY(2.3, 2.5, 1.1, 40), color: BLK, y: 0.55 },
    { geo: CY(2.32, 2.32, 0.16, 40), color: RED, y: 1.05 },
  ]), SHINY);
  plinth.position.set(0, 0, -HL + 5.6); root.add(plinth);
  // (it looks at the glass doors, so it is the first thing you see coming in)
  const helmet = helmetMesh({ r: 1.9, color: BLK, stripes: [RED, RED, WHITE, BLUE_FR, WHITE, RED, RED], stripeW: 0.09, brow: RED, band: RED, visor: 0x3a1010, detail: 'hi' });
  helmet.position.set(0, 1.2 + 1.9 * 0.9 * 0.7, -HL + 5.6); helmet.rotation.y = Math.PI; root.add(helmet);
  sign(root, 'ESTEBAN OCON · 31', '#151619', '#ffffff', 3.4, 0.42, 0, 0.62, -HL + 5.6 - 2.42, Math.PI, { px: 512 });
  return { helmet };
}

// a console at a track's buffer stop: a black pedestal with a red top and a screen (its own little canvas)
function consoleScreen(k, full) {
  return canvasTex(`con${k}|${full}`, 256, 160, (g, W, H) => {
    g.fillStyle = '#0d0e10'; g.fillRect(0, 0, W, H);
    g.fillStyle = full ? '#d0121b' : '#1f4f93'; g.fillRect(0, 0, W, 34);
    g.fillStyle = '#fff'; g.font = 'bold 24px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`TRACK ${k + 1}`, W / 2, 18);
    g.font = 'bold 21px "Segoe UI", sans-serif';
    g.fillText(full ? 'NextGen Acela' : 'empty', W / 2, 70);
    g.fillStyle = '#c7ccd2'; g.font = '17px "Segoe UI", sans-serif';
    g.fillText(full ? 'E · take it out on the line' : 'E · spawn an Acela here', W / 2, 112);
  });
}

// ---------------------------------------------------------------- the store and the hall
export function createAcelaHall({ scene, toast = () => {}, charge = null, spawnOut = null, goTo = null } = {}) {
  const site = ACELA_HALL;
  const env = { charge };                       // (a test may swap how it is paid)
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw);
  const toWorld = (u, v) => ({ x: site.x + u * c + v * s, z: site.z - u * s + v * c });
  const root = new THREE.Group();
  root.position.set(site.x, site.floor, site.z); root.rotation.y = site.yaw;
  root.name = 'acela-hall';
  scene.add(root);
  const parts = buildHall(root, site);

  // ---- solid things: walls (a gap at the entrance), buffer stops, consoles, the helmet's plinth
  const yaw = site.yaw, top = site.floor + EAVE;
  const wall = (u, v, hw, hl) => { const p = toWorld(u, v); addBlocker(p.x, p.z, yaw, hw, hl, top); };
  wall(-HW, 0, 0.3, HL); wall(HW, 0, 0.3, HL); wall(0, HL, HW, 0.3);
  wall(-(HW + 3) / 2, -HL, (HW - 3) / 2, 0.3); wall((HW + 3) / 2, -HL, (HW - 3) / 2, 0.3);
  for (let k = 0; k < TRACKS; k++) { const p = toWorld(trackU(k), V_BUFFER - 0.4); addBlocker(p.x, p.z, yaw, 1.5, 0.35, site.floor + 1.4); }
  { const p = toWorld(0, -HL + 5.6); addBlocker(p.x, p.z, yaw, 2.4, 2.4, site.floor + 5); }
  { const p = toWorld(0, 0); addWalkable(p.x, p.z, yaw, HW, HL, site.floor); addInterior(p.x, p.z, yaw, HW - 0.3, HL - 0.3, site.floor, site.floor + EAVE); }
  { const p = toWorld(0, -HL - 7.2); addWalkable(p.x, p.z, yaw, 11, 7, site.floor); }   // the forecourt

  // ---- consoles: one at each buffer stop (beside it, on the walkway), the big one by the helmet
  const screens = [];
  const conParts = [];
  for (let k = 0; k < TRACKS; k++) {
    const u = trackU(k) + 2.3, v = V_BUFFER - 1.6;
    conParts.push({ geo: B(0.7, 1.05, 0.5), color: BLK, x: u, y: 0.52, z: v }, { geo: B(0.74, 0.06, 0.54), color: RED, x: u, y: 1.07, z: v });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39), new THREE.MeshBasicMaterial({ map: consoleScreen(k, false), toneMapped: false }));
    scr.position.set(u, 1.31, v - 0.17); scr.rotation.set(-0.5, Math.PI, 0);
    root.add(scr); screens.push(scr);
    conParts.push({ geo: B(0.66, 0.44, 0.05), color: BLK, x: u, y: 1.3, z: v - 0.1, rx: -0.5 });
    const p = toWorld(u, v); addBlocker(p.x, p.z, yaw, 0.4, 0.3, site.floor + 1.2);
  }
  { const u = 0, v = -HL + 9.6;
    conParts.push({ geo: B(2.6, 1.0, 0.7), color: BLK, x: u, y: 0.5, z: v }, { geo: B(2.7, 0.08, 0.76), color: RED, x: u, y: 1.04, z: v });
    const p = toWorld(u, v); addBlocker(p.x, p.z, yaw, 1.4, 0.4, site.floor + 1.2); }
  root.add(new THREE.Mesh(mergeParts(conParts), SHINY));
  const bigBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  bigBoard.position.set(0, 1.62, -HL + 9.6 - 0.05); bigBoard.rotation.set(-0.35, Math.PI, 0); root.add(bigBoard);

  // ---- the track doors (they lift when a set comes in)
  const doors = [];
  const doorGeo = mergeParts([
    { geo: B(DOOR_W, DOOR_H, 0.12), color: 0x24262a, y: DOOR_H / 2 },
    ...Array.from({ length: 14 }, (_, i) => ({ geo: B(DOOR_W, 0.04, 0.16), color: 0x3a3d42, y: 0.2 + i * 0.44 })),
    { geo: B(DOOR_W, 0.5, 0.14), color: RED, y: 2.4 },
  ]);
  for (let k = 0; k < TRACKS; k++) { const d = new THREE.Mesh(doorGeo, MAT); d.position.set(trackU(k), 0, HL + 0.05); root.add(d); doors.push({ m: d, open: 0, want: 0 }); }

  // ---- what you own and what stands where
  let st = { owned: false, deliverLeft: null, tracks: Array(TRACKS).fill(false) };
  try { const j = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (j && Array.isArray(j.tracks)) st = { ...st, ...j, tracks: Array.from({ length: TRACKS }, (_, k) => !!j.tracks[k]) }; } catch (e) { /* a fresh hall */ }
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) { /* this visit only */ } };

  const sets = Array(TRACKS).fill(null);       // { group, cars, blocker }
  let near = false;
  function placeSet(k, v0 = 0) {
    if (sets[k]) return sets[k];
    const g = new THREE.Group(); g.name = 'acela-display-' + (k + 1);
    const cars = buildAcelaSet();
    let v = V_NOSE;
    for (const car of cars) { car.group.position.set(trackU(k), 0.09, v - car.length / 2); v -= car.length + GAP; g.add(car.group); car.v = car.group.position.z; }
    g.position.z = v0;
    g.visible = near;
    root.add(g);
    const p = toWorld(trackU(k), (V_NOSE + V_BACK) / 2);
    const blocker = addBlocker(p.x, p.z, yaw, 1.5, (V_NOSE - V_BACK) / 2, site.floor + 4.0);
    sets[k] = { group: g, cars, blocker, roll: null };
    return sets[k];
  }
  function removeSet(k) {
    const S = sets[k]; if (!S) return;
    root.remove(S.group);
    S.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    S.blocker.topY = -Infinity;
    sets[k] = null;
  }
  const paintScreens = () => {
    screens.forEach((m, k) => { const t = consoleScreen(k, st.tracks[k]); if (m.material.map !== t) { m.material.map = t; m.material.needsUpdate = true; } });
    const n = st.tracks.filter(Boolean).length;
    bigBoard.material.map = canvasTex(`big|${st.owned}|${n}|${st.deliverLeft != null}`, 512, 192, (g, W, H) => {
      g.fillStyle = '#0d0e10'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#d0121b'; g.fillRect(0, 0, W, 44); g.fillStyle = '#151619'; g.fillRect(0, 44, W, 6);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 28px "Segoe UI", sans-serif';
      g.fillText('ACELA DISPLAY HALL', W / 2, 23);
      g.font = 'bold 30px "Segoe UI", sans-serif';
      g.fillText(!st.owned ? (st.deliverLeft != null ? 'Your Acela is on its way' : 'Buy the Acela in the 🚆 Train Store app') : `${n} of ${TRACKS} tracks full`, W / 2, 100);
      g.fillStyle = '#c7ccd2'; g.font = '22px "Segoe UI", sans-serif';
      g.fillText(st.owned ? 'E · spawn an Acela on every empty track' : '600 coins · delivered to track 1', W / 2, 150);
    });
    bigBoard.material.needsUpdate = true;
  };
  for (let k = 0; k < TRACKS; k++) if (st.owned && st.tracks[k]) placeSet(k);
  paintScreens();

  // ---- buying, delivery, spawning
  function buy() {
    if (st.owned) { toast('🚄 You already own the NextGen Acela. Spawn as many as you like at the Acela Display Hall.', 6000); return 'owned'; }
    if (st.deliverLeft != null) { toast('🚄 Your Acela is already on its way to the Acela Display Hall.', 5000); return 'coming'; }
    const paid = () => {
      st.deliverLeft = DELIVER_S; save(); paintScreens();
      toast(`🚄 Bought! Your NextGen Acela leaves the factory now and rolls into the Acela Display Hall near Austin on track 1 in about ${DELIVER_S} seconds.`, 8000);
    };
    if (env.charge) env.charge('Train Store', ACELA_PRICE, paid, 'NextGen Acela'); else paid();
    return 'buying';
  }
  function deliver(watch) {
    st.deliverLeft = null; st.owned = true; st.tracks[0] = true; save();
    const S = placeSet(0, watch ? ACELA_LENGTH + 40 : 0);
    if (watch) { S.roll = { t: 0, from: ACELA_LENGTH + 40 }; doors[0].want = 1; }
    paintScreens();
    toast('🚄 Your NextGen Acela has arrived at the Acela Display Hall on track 1! Go to any console there to spawn more.', 8000);
  }
  function spawnOn(k) {
    if (!st.owned) { toast('🚄 Buy the NextGen Acela in the 🚆 Train Store app first (600 coins).', 5000); return false; }
    if (st.tracks[k]) return false;
    st.tracks[k] = true; save();
    const S = placeSet(k, near ? 60 : 0);
    if (near) { S.roll = { t: 0, from: 60 }; doors[k].want = 1; }
    paintScreens();
    return true;
  }
  function takeOut(k) {
    if (!st.tracks[k]) return false;
    if (spawnOut && spawnOut() === false) return false;           // (the line was full: the set stays here)
    st.tracks[k] = false; save();
    removeSet(k); paintScreens();
    return true;
  }
  function fillAll() {
    let n = 0;
    for (let k = 0; k < TRACKS; k++) if (!st.tracks[k] && spawnOn(k)) n++;
    return n;
  }

  // ---- E at the consoles
  const amenities = [];
  for (let k = 0; k < TRACKS; k++) {
    const p = toWorld(trackU(k) + 2.3, V_BUFFER - 2.3);
    amenities.push({ x: p.x, z: p.z, y: site.floor, r: 1.8, get label() {
      if (!st.owned) return `🚄 Track ${k + 1}: buy the Acela in the 🚆 Train Store app first`;
      return st.tracks[k] ? `🚄 Track ${k + 1}: take this Acela out on the main line` : `🚄 Track ${k + 1}: spawn an Acela here`;
    }, use() {
      if (!st.owned) { buy(); return; }
      if (st.tracks[k]) { if (takeOut(k)) toast(`🚄 The Acela from track ${k + 1} is out on the main line at Austin. Track ${k + 1} is free again.`, 6500); else toast('🚄 The line is too busy to take another train right now. Remove one first.', 5000); }
      else { spawnOn(k); toast(`🚄 A NextGen Acela is rolling onto track ${k + 1}!`, 4000); }
    } });
  }
  { const p = toWorld(0, -HL + 8.8);
    amenities.push({ x: p.x, z: p.z, y: site.floor, r: 2.2, get label() { return st.owned ? '🚄 Spawn an Acela on every empty track' : '🚆 Buy the NextGen Acela (600 coins)'; }, use() {
      if (!st.owned) { buy(); return; }
      const n = fillAll();
      toast(n ? `🚄 ${n} more Acela${n > 1 ? 's are' : ' is'} rolling in. All ${TRACKS} tracks are full.` : '🚄 Every track is full. Take one out on the main line to make room.', 5500);
    } }); }
  { const p = toWorld(0, -HL + 3.0);
    amenities.push({ x: p.x, z: p.z, y: site.floor, r: 2.0, label: '🪖 Look at the helmet', use() { toast('🪖 A giant helmet in black with red flashes and a blue, white and red stripe, in honour of Esteban Ocon, number 31.', 6000); } }); }

  // ---- the phone: 🚆 Train Store
  registerPhoneApp({
    id: 'trainstore', name: 'Train Store', icon: '🚆', bg: 'linear-gradient(160deg,#d0121b,#151619)', title: '🚆 Train Store',
    paint(content, repaint) {
      const n = st.tracks.filter(Boolean).length;
      const status = st.owned ? `<b style="color:#30d158">Owned ✓</b><br>At the Acela Display Hall near Austin: ${n} of ${TRACKS} tracks full. Spawn as many as you like at the consoles there.`
        : st.deliverLeft != null ? `<b style="color:#ffd60a">On its way</b><br>Arriving at the Acela Display Hall on track 1 in about ${Math.ceil(st.deliverLeft)} seconds.`
          : 'Delivered by rail to the Acela Display Hall near Austin, on track 1.';
      content.innerHTML = `<div style="padding:14px 16px;">
        <div style="font:800 22px sans-serif;margin-bottom:10px;">Special trains</div>
        <div style="border-radius:16px;overflow:hidden;background:#2c2c2e;">
          <div style="height:96px;background:linear-gradient(180deg,#9fb1c4 0 55%,#8d9484 55%);position:relative;">
            <div style="position:absolute;left:10%;right:6%;top:34px;height:30px;border-radius:30px 8px 8px 30px;background:linear-gradient(180deg,#e4e7eb 0 52%,#1a2740 52% 60%,#e4e7eb 60% 78%,#1a2740 78%);box-shadow:0 2px 4px #0006;"></div>
            <div style="position:absolute;left:18%;right:10%;top:41px;height:6px;background:#0e1319;border-radius:3px;"></div>
          </div>
          <div style="padding:12px 14px;">
            <div style="font:800 19px sans-serif;">🚄 NextGen Acela</div>
            <div style="color:#c7c7cc;font-size:13px;margin:4px 0 8px;">National Passenger's new high-speed train: two power cars and nine passenger cars, 212 m long, 386 seats, built for 160 mph.</div>
            <div style="font-size:13px;margin-bottom:10px;">${status}</div>
            ${st.owned ? `<button type="button" data-go style="width:100%;padding:11px;border:none;border-radius:12px;background:#0a84ff;color:#fff;font:700 15px sans-serif;cursor:pointer;">📍 Go to the Acela Display Hall</button>`
              : `<button type="button" data-buy ${st.deliverLeft != null ? 'disabled' : ''} style="width:100%;padding:11px;border:none;border-radius:12px;background:${st.deliverLeft != null ? '#3a3a3c' : '#d0121b'};color:#fff;font:700 15px sans-serif;cursor:pointer;">${st.deliverLeft != null ? 'Ordered' : `Buy · ${ACELA_PRICE} 🪙`}</button>`}
          </div>
        </div>
      </div>`;
      const b = content.querySelector('[data-buy]'); if (b) b.addEventListener('click', () => { buy(); setTimeout(repaint, 50); });
      const g = content.querySelector('[data-go]'); if (g) g.addEventListener('click', () => { if (goTo) goTo('Acela Display Hall'); });
    },
  });

  // ---- each frame
  let saveT = 0;
  function update(dt, px, pz) {
    const d = Math.hypot(px - site.x, pz - site.z);
    const wasNear = near;
    near = d < SEE;
    if (near !== wasNear) for (const S of sets) if (S) S.group.visible = near;
    root.visible = d < 2200;
    if (st.deliverLeft != null) {
      st.deliverLeft -= dt;
      if ((saveT += dt) > 3) { saveT = 0; save(); }
      if (st.deliverLeft <= 0) deliver(d < 320);
    }
    for (let k = 0; k < TRACKS; k++) {
      const S = sets[k];
      if (S && S.roll) {                               // rolling in through the door, slowing to a stop at the front
        S.roll.t += dt;
        const T = Math.max(8, Math.sqrt(S.roll.from) * 2.4), u = Math.min(1, S.roll.t / T), e = 1 - (1 - u) * (1 - u);
        S.group.position.z = S.roll.from * (1 - e);
        const ahead = S.group.position.z;
        for (const car of S.cars) car.group.visible = car.v + ahead - car.length / 2 < HL + OUT - 1;   // (outside the door's stub of rails: not there yet)
        for (const car of S.cars) for (const w of car.wheels || []) if (w && w.rotation) w.rotation.x -= dt * (1 - u) * 6;
        if (u >= 1) { S.roll = null; S.cars.forEach((cc) => { cc.group.visible = true; }); doors[k].want = 0; }
      }
      const D = doors[k];
      if (D.open !== D.want) { D.open += Math.sign(D.want - D.open) * Math.min(Math.abs(D.want - D.open), dt / 3); D.m.position.y = D.open * (DOOR_H - 0.3); D.m.scale.y = 1 - D.open * 0.92; }
    }
  }
  const near_ = (x, z) => (Math.hypot(x - site.x, z - site.z) < HL + 40 ? amenities : []);
  const NAME = 'Acela Display Hall';
  return {
    root, parts, site, amenities, env,
    update, near: near_, buy, spawnOn, takeOut, fillAll,
    finishNow: () => { if (st.deliverLeft != null) st.deliverLeft = 0.001; },
    state: () => ({ owned: st.owned, coming: st.deliverLeft, tracks: st.tracks.slice(), shown: sets.map((S) => !!S), near }),
    teleports: () => [{ name: NAME, state: '🚄 ten tracks of NextGen Acelas, near Austin' }],
    teleport: (name, spawn) => { if (name !== NAME) return false; const p = toWorld(0, -HL - 9); spawn(p.x, p.z); return true; },
    toWorld, consts: { HW, HL, SP, V_BUFFER, V_NOSE, V_BACK, TRACKS },
  };
}
