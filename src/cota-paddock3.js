// cota-paddock3.js — the TURN 15 PADDOCK: TX Speedway's third paddock building, beside the Turn 15 Fan Village.
//
// The owner asked for it on 9 Dec 2026: "Around turn 15 I would like to build a 3rd paddock building. This building has an
// entrance of its own on the fan zone side. You are able to take a bus from the main paddock to here. At this paddock they
// have rooftop viewing, a Silver Arrow car on display, a special Q and A between one of the sessions with Valtteri Bottas, a
// display trophy, and a special gold and red Rosso Racing jacket. The bus runs in the Marshall's area to get across TX Speedway. In this
// building I would like to also be able to look at a model of one of the airports. They should have a couch as well as a
// play area (F-1 themed), and a movie theater."
//
// Where: west of the Rosso Racing Cool-Down Room (cota-ferrari-cooldown.js), in the Turn 15 frame (cotalayout.js TURN15: k out
// from the apex, j along the village row). The building is k 56..112, j -152..-202; its glass front (the entrance) faces
// the village's plaza at j -152, with a paved forecourt joining the two; the Paddock Shuttle's stop and turning loop
// (paddockbus.js) are behind it, j -205..-234. The ground is levelled there (cotalayout.js PADDOCK3). Nothing is near the
// monorail (its beam is 80 m further west at this k).
//
// The building's own frame (siteXY): x runs in from the glass front (0) to the back wall (50), z across (+z away from the
// track, k = 84 + z). One tall storey (5.5 m) and a roof deck.
//
//   front (x 0..9):    the entrance doors with the pass check (a paddock pass, BONO, or the All-Lounge Pass), the welcome
//                      desk, the race weekend board (with the Bottas Q&A on it)
//   track side:        the Silver Arrow W17 on a turntable · the United States Grand Prix trophy in a glass case · the PIT LANE
//                      PLAY ZONE (a mini F1 car to sit in, a podium, a wheel-change game, a ball pit, foam tyres) · the
//                      HAIRPIN CINEMA (the live race on the big screen; a film about TX Speedway's races when nothing is on)
//   middle:            the model of Austin's airport (modelhall.js), planes taking off and landing on it
//   far side:          the lounge (sofas, the race on TV) · the Q&A stage (Valtteri Bottas, Saturday 1:15 to 1:50 PM,
//                      cotaweekend.js BOTTAS_QA) · the stairs to the roof · the TURN 15 PADDOCK SHOP (the gold and red
//                      Rosso Racing jacket on a mannequin and on the shelf)
//   back (x 50):       the door to the Paddock Shuttle's stop
//   roof:              the viewing deck: bleachers facing the hairpin, tables under umbrellas, a lemonade bar
import * as THREE from 'three';
import { TURN15, PTS } from './cotalayout.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { sign } from './terminal.js';
import { extendShop, buildStore } from './shop.js';
import { siteXY, person, SKIN, FLOOR, tyres } from './cotafans.js';
import { makeRig, dressRig } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { trophyParts } from './gfx/trophy.js';
import { TEAMS } from './cotarace.js';
import { registerLayerPrint } from './teamwear.js';
import { drawShield } from './cota-ferrari-cooldown.js';
import { buildModelAirport } from './modelhall.js';
import { hasPaddockPass, passRefusal } from './paddockpass.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { QUESTIONS, ANSWERS } from './driverchat.js';
import { BOTTAS_QA, MEET_BUSY, SCHEDULE, PIT_WALK, fmtHour } from './cotaweekend.js';
import { mulberry32 } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg);
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
const RED = 0xdc0000, GOLD = 0xd4a62a, BLK = 0x17181b, WHT = 0xf4f4f2, TX Speedway = 0xc8102e, TEAL = 0x00a19b;
const team = (n) => TEAMS.find((t) => t.name === n);
const MERC = team('Silver Arrow'), CAD = team('Luxury American');
// the frame: k_c, the middle of the front across; j of the glass front
const KC = 84, JF = -152, D = 50, W = 56, H = 5.5;
const RT = FLOOR + H + 0.4;                                   // the roof deck's top

// ---------------------------------------------------------------- the gold and red Rosso Racing jacket (only sold here)
registerLayerPrint('ferrari_gold', {
  front(g, Wd, Hd) {
    drawShield(g, Wd * 0.73, Hd * 0.38, 92, 118);                                 // the wearer's left chest
    g.fillStyle = '#dc0000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 48px "Segoe UI", Verdana, sans-serif'; g.fillText('racing team', Wd * 0.3, Hd * 0.32);
    g.font = 'italic 900 62px "Segoe UI", Verdana, sans-serif'; g.fillText('Rosso Racing', Wd * 0.3, Hd * 0.52);
    g.fillRect(Wd * 0.08, Hd * 0.66, Wd * 0.44, 7);
    g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillText('TURN 15 · GOLD EDITION', Wd * 0.3, Hd * 0.77);
  },
  back(g, Wd, Hd) {
    g.fillStyle = '#dc0000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 112px "Segoe UI", Verdana, sans-serif'; g.fillText('Rosso Racing', Wd / 2, Hd * 0.36);
    g.fillStyle = '#17181b'; g.font = 'bold 32px "Segoe UI", Verdana, sans-serif'; g.fillText('TURN 15 PADDOCK · AUSTIN', Wd / 2, Hd * 0.62);
    g.fillStyle = '#dc0000'; for (let k = 0; k < 7; k++) { g.beginPath(); const cx = Wd * 0.26 + k * Wd * 0.08; g.moveTo(cx, Hd * 0.76); g.lineTo(cx + 12, Hd * 0.82); g.lineTo(cx, Hd * 0.88); g.lineTo(cx - 12, Hd * 0.82); g.closePath(); g.fill(); }
  },
});
export const GOLD_JACKET = {
  id: 't15p3_ferrari_gold_jacket', name: 'racing team Rosso Racing Gold & Red Jacket', emoji: '🧥', price: 120, look: 'teamjacket', c: GOLD, a: RED,
  o: { team: 'Rosso Racing', print: 'ferrari_gold' }, team: 'Rosso Racing', print: 'ferrari_gold',
  layer: { kind: 'jacket', body: GOLD, panel: RED, trim: BLK },
  sub: 'Only at the Turn 15 Paddock · gold with Rosso Racing red shoulders and sleeves · wear it over any shirt',
};
export const P3_SHOP = {
  id: 't15p3_shop', name: 'TURN 15 PADDOCK SHOP', col: TX Speedway, fg: '#ffffff', clerk: BLK,
  blurb: 'The special gold and red Rosso Racing jacket, only sold here, and the things from the Turn 15 Paddock.',
  items: [
    GOLD_JACKET,
    it('Silver Arrow W17 1:14', '🏎️', 45, 'f1', MERC.c[0], MERC.c[1], { o: { style: MERC.style, number: MERC.drivers[0][2], helmet: MERC.helmet }, sub: 'The car in the Turn 15 Paddock, at 1:14' }),
    it('Silver Arrow-AMG Team Cap', '🧢', 18, 'cap', BLK, TEAL, { sub: 'Silver Arrow-AMG PETRONAS F1 Team' }),
    it('Valtteri Bottas #77 Cap', '🧢', 18, 'cap', CAD.c[0], 0xc9a227, { sub: 'Luxury American F1 Team · Valtteri Bottas, 77' }),
    it('Turn 15 Paddock Tee', '👕', 22, 'shirt', TX Speedway, WHT, { sub: 'TX Speedway · the third paddock, at the hairpin' }),
    it('Hairpin Cinema Popcorn', '🍿', 4, 'cup', 0xfff1c8, TX Speedway, { sub: 'Butter or salt' }),
  ],
};
export const BOTTAS_ITEM = { id: 't15p3_sig_bottas', name: 'Signed Photo · Valtteri Bottas', emoji: '🖊️', price: 0, look: 'photo', c: CAD.c[0], a: 0xc9a227, sub: 'Luxury American #77 · signed at the Turn 15 Paddock Q&A' };
export const P3_GIFTS = { id: 't15p3_gifts', name: 'TURN 15 PADDOCK', col: TX Speedway, fg: '#ffffff', clerk: TX Speedway, items: [BOTTAS_ITEM] };
extendShop({ stores: [P3_SHOP, P3_GIFTS] });

// a soft-edged cushion: a rounded rectangle w x d, h thick, bevelled (sofas, the play area's pads)
const cushion = (w, h, d, r = 0.06) => {
  const s = new THREE.Shape(), x0 = -w / 2 + r, x1 = w / 2 - r, z0 = -d / 2 + r, z1 = d / 2 - r;
  s.moveTo(x0, z0 - r); s.lineTo(x1, z0 - r); s.quadraticCurveTo(x1 + r, z0 - r, x1 + r, z0); s.lineTo(x1 + r, z1); s.quadraticCurveTo(x1 + r, z1 + r, x1, z1 + r);
  s.lineTo(x0, z1 + r); s.quadraticCurveTo(x0 - r, z1 + r, x0 - r, z1); s.lineTo(x0 - r, z0); s.quadraticCurveTo(x0 - r, z0 - r, x0, z0 - r);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - 2 * r * 0.6), bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.5, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(Math.PI / 2); g.translate(0, h / 2 - r * 0.6, 0); return g;
};

// ---------------------------------------------------------------- the film for the cinema when no race is on
// (our own: an animated map of the lap with six cars and a running story; nothing copied)
function makeFilm() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 432; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of PTS) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const sc = Math.min(560 / (x1 - x0), 330 / (z1 - z0)), ox = 384 - (x0 + x1) / 2 * sc, oz = 230 - (z0 + z1) / 2 * sc;
  const pt = PTS.map((p) => [ox + p[0] * sc, oz + p[2] * sc]);
  const seg = [0]; for (let i = 1; i <= pt.length; i++) { const a = pt[i - 1], b = pt[i % pt.length]; seg.push(seg[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const LEN = seg[pt.length];
  const on = (u) => { u = ((u % 1) + 1) % 1 * LEN; let i = 0; while (seg[i + 1] < u) i++; const a = pt[i], b = pt[(i + 1) % pt.length], k = (u - seg[i]) / (seg[i + 1] - seg[i] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  const CARS = [['RUS', TEAMS[3]], ['LEC', TEAMS[1]], ['NOR', TEAMS[0]], ['VER', TEAMS[2]], ['BOT', CAD], ['ALB', team('Blue Team')]].map(([code, t], i) => ({ code, col: '#' + t.c[0].toString(16).padStart(6, '0'), edge: '#' + t.c[1].toString(16).padStart(6, '0'), v: 0.0115 + i * 0.0002, ph: -i * 0.012, wob: 0.0016 + 0.0004 * (i % 3) }));
  const STORY = ['The lights go out at the Texas Speedway!', 'Up the hill to Turn 1: everyone squeezes through side by side.', 'Through the Esses, left, right, left: so fast!',
    'Down the long back straight: DRS open, slipstream, here comes a pass!', 'Into the Turn 12 hairpin: brakes glowing orange.', 'Round Turn 15, right outside this building!',
    'Last lap! The crowd in the grandstands are on their feet.', 'The chequered flag! What a race. Everybody gives the marshals a wave.'];
  const TITLE = 'TX Speedway CLASSICS · "HAIRPIN HEROES"';
  let t = 0;
  function draw(dt) {
    t += dt;
    const cyc = t % 96, title = cyc < 6;
    const bg = g.createLinearGradient(0, 0, 0, 432); bg.addColorStop(0, '#0c1424'); bg.addColorStop(1, '#13233d'); g.fillStyle = bg; g.fillRect(0, 0, 768, 432);
    if (title) {
      g.fillStyle = '#c8102e'; g.fillRect(0, 150, 768, 132); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 40px "Segoe UI", Verdana, sans-serif'; g.fillText('THE HAIRPIN CINEMA PRESENTS', 384, 190); g.font = 'italic 900 46px "Segoe UI", Verdana, sans-serif'; g.fillText('"HAIRPIN HEROES"', 384, 246);
      g.globalAlpha = 0.5; g.font = '20px "Segoe UI", sans-serif'; g.fillText('a TX Speedway Race TV cartoon · showing all day, every day', 384, 316); g.globalAlpha = 1;
    } else {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [w, col] of [[16, '#2b3a52'], [9, '#55617a'], [2, '#c9d3e6']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pt.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke(); }
      const tt = cyc - 6, order = [];
      for (const k of CARS) { const u = k.ph + tt * k.v + Math.sin(tt * 0.31 + k.v * 900) * k.wob; order.push({ k, u }); const [x, y] = on(u); g.fillStyle = k.col; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); g.strokeStyle = k.edge; g.lineWidth = 3; g.stroke(); g.fillStyle = '#ffffff'; g.font = 'bold 15px "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillText(k.code, x + 11, y - 9); }
      order.sort((a, b) => b.u - a.u);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(14, 14, 120, 26 + order.length * 22); g.font = 'bold 16px "Segoe UI", sans-serif'; g.textAlign = 'left';
      order.forEach((o, i) => { g.fillStyle = o.k.col; g.fillRect(22, 32 + i * 22, 6, 16); g.fillStyle = '#ffffff'; g.fillText(`${i + 1}  ${o.k.code}`, 34, 46 + i * 22); });
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 384, 768, 48); g.fillStyle = '#ffd23b'; g.font = 'bold 22px "Segoe UI", sans-serif'; g.textAlign = 'center';
      g.fillText(STORY[Math.min(STORY.length - 1, Math.floor(tt / ((96 - 6) / STORY.length)))], 384, 410);
      g.fillStyle = '#c8102e'; g.fillRect(620, 14, 134, 30); g.fillStyle = '#ffffff'; g.font = 'bold 16px "Segoe UI", sans-serif'; g.fillText('TX Speedway CLASSICS', 687, 30);
    }
    tex.needsUpdate = true;
  }
  draw(0);
  return { tex, draw, title: TITLE };
}

// env: { weekend() -> the race weekend or null }
export function buildPaddock3(root, env = {}) {
  const group = new THREE.Group(); group.name = 'turn15-paddock'; root.add(group);
  const amen = [];
  const F = TURN15, ry = Math.atan2(F.ox, F.oz);
  const toW = (k, j) => [F.x + F.ox * k - F.oz * j, F.z + F.oz * k + F.ox * j];
  const [gx, gz] = toW(KC, JF);
  let gy = -Infinity; for (let x = -12; x <= D; x += 4) for (let z = -W / 2; z <= W / 2; z += 4) { const [wx, wz] = toW(KC + z, JF - x); gy = Math.max(gy, heightAt(wx, wz)); }
  const S = siteXY(group, gx, gy, gz, ry);
  const P = (geo, color, x, y, z, o = {}) => S.parts.push({ geo, color, x, y, z, ...o });
  const amenAt = (x, z, r, kind, label, use, y = FLOOR) => { const [wx, wz] = S.W(x, z); const a = { x: wx, z: wz, y: gy + y, r, kind, use }; if (typeof label === 'function') Object.defineProperty(a, 'label', { get: label }); else a.label = label; amen.push(a); return a; };
  const seated = (look, x, y, z, face, scale = 0.64) => {
    const r = makeRig(); dressRig(r, look); r.root.scale.setScalar(scale);
    for (const l of [r.legL, r.legR]) { l.rotation.x = -1.45; if (l.userData.knee) l.userData.knee.rotation.x = 1.45; }
    r.armL.rotation.x = r.armR.rotation.x = -0.35;
    const h = new THREE.Group(); h.add(r.root); r.root.position.y = 0.46 - 0.92 * scale; h.position.set(x, y, z); h.rotation.y = face; h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return h;
  };
  // a seat you can sit on (a couch, a cinema seat, the bleachers): E boards a still "ride" with its seat there
  const sitSpot = (x, y, z, face, name, words, eyeUp = 1.1) => {
    const mount = new THREE.Group(); mount.position.set(x, y, z); mount.rotation.y = face; S.detail.add(mount);
    const [bx, bz] = S.W(x + Math.sin(face) * 0.9, z + Math.cos(face) * 0.9);
    const ride = { name, emoji: '🛋️', board: { x: bx, z: bz - 2, y: gy + y + 0.02 }, mounts: [mount], seat: { x: 0, y: 0.0, z: 0 }, eye: new THREE.Vector3(0, eyeUp, 0.05), quiet: true };
    amenAt(x + Math.sin(face) * 0.7, z + Math.cos(face) * 0.7, 1.0, 't15p3sit', `🛋️ Press E — ${words}`, (c) => { if (c.boardRide) { c.boardRide(ride); c.toast(`🛋️ Ahh. Press E to get up.`, 3000); } }, y);
    return ride;
  };

  // ================================================================ the shell
  const WALL = 0xe9e9e6, BASE = 0x3a3d42, FLOORC = 0x34373c;
  S.floor.push({ geo: B(D, FLOOR, W), color: FLOORC, x: D / 2, y: FLOOR / 2, z: 0 });
  S.walk(D / 2, 0, D / 2, W / 2, FLOOR);
  S.room(D / 2, 0, D / 2 - 0.3, W / 2 - 0.3, FLOOR + H);
  // the forecourt: paving from the village plaza (j -139) to the doors, and a step-free ramp of paving at the same level
  S.floor.push({ geo: B(13.4, 0.18, W + 4), color: 0xc9c4b8, x: -6.7, y: 0.09, z: 0 });
  for (let z = -W / 2 - 1; z <= W / 2 + 1; z += 4) P(B(13.4, 0.012, 0.08), 0xa9a49a, -6.7, 0.185, z);
  S.walk(-6.7, 0, 6.7, W / 2 + 2, 0.18);
  // the outer walls: white panels, a dark base, a red band round the top, the roof slab; glass where you can see out
  const solid = (x, z, w, d) => { P(B(w, H, d), WALL, x, FLOOR + H / 2, z); S.block(x, z, w / 2, d / 2, FLOOR + H); };
  const glassRun = (axis, fixed, a0, a1) => {                         // a glass wall with mullions every ~3.2 m
    const len = a1 - a0, n = Math.max(1, Math.round(len / 3.2)), mid = (a0 + a1) / 2;
    if (axis === 'z') { S.glass.push({ geo: B(0.06, H - 0.2, len), color: 0xffffff, x: fixed, y: FLOOR + (H - 0.2) / 2, z: mid }); S.block(fixed, mid, 0.12, len / 2, FLOOR + H); for (let k = 0; k <= n; k++) P(B(0.16, H, 0.16), BASE, fixed, FLOOR + H / 2, a0 + len * k / n); }
    else { S.glass.push({ geo: B(len, H - 0.2, 0.06), color: 0xffffff, x: mid, y: FLOOR + (H - 0.2) / 2, z: fixed }); S.block(mid, fixed, len / 2, 0.12, FLOOR + H); for (let k = 0; k <= n; k++) P(B(0.16, H, 0.16), BASE, a0 + len * k / n, FLOOR + H / 2, fixed); }
  };
  glassRun('z', 0, -W / 2, -2.2); glassRun('z', 0, 2.2, W / 2);                      // the front, either side of the doors
  P(B(0.3, 0.9, 4.4), BASE, 0, FLOOR + H - 0.45, 0);                                // over the doors
  glassRun('x', -W / 2, 0, 37.6); solid(43.8, -W / 2, 12.4, 0.3);                  // the track side: glass, then the cinema's wall
  solid(D / 2, W / 2, D, 0.3);                                                      // the far side
  solid(D, -16.75, 0.3, 22.5); solid(D, 12.75, 0.3, 30.5);                       // the back wall either side of its door (z -5.5..-2.5)
  P(B(0.3, H - 3.0, 3.2), WALL, D, FLOOR + 3.0 + (H - 3.0) / 2, -4);                 // over the back door
  P(B(D + 0.6, 0.4, W + 0.6), 0xb9bcc2, D / 2, FLOOR + H + 0.2, 0);                  // the roof slab
  for (const [x, z, w, d] of [[D / 2, -W / 2, D + 0.7, 0.32], [D / 2, W / 2, D + 0.7, 0.32], [0, 0, 0.32, W + 0.7], [D, 0, 0.32, W + 0.7]]) P(B(w, 0.55, d), TX Speedway, x, FLOOR + H + 0.12, z);   // the red band
  for (const [x, z, w, d] of [[D / 2, -W / 2, D, 0.34], [D / 2, W / 2, D, 0.34], [D, 0, 0.34, W]]) P(B(w, 0.3, d), BASE, x, 0.15, z);
  // the canopy over the doors, and the name on it
  P(B(5.0, 0.3, 14), 0x2b2d31, -2.3, FLOOR + 4.3, 0); P(B(0.3, 0.55, 14.2), TX Speedway, -4.8, FLOOR + 4.3, 0);
  for (const z of [-6.6, 6.6]) { P(CY(0.12, 0.12, 4.3, 16), BASE, -4.4, FLOOR + 2.15, z); S.block(-4.4, z, 0.15, 0.15, FLOOR + 4.3); }
  sign(S.group, 'TURN 15 PADDOCK', '#c8102e', '#ffffff', 13.6, 0.52, -4.97, FLOOR + 4.3, 0, -Math.PI / 2, { lit: true, px: 2048 });
  sign(S.group, 'TURN 15 PADDOCK', '#17181b', '#ffffff', 16, 1.3, -0.25, FLOOR + H + 1.15, -12, -Math.PI / 2, { lit: true, px: 2048, sub: 'CIRCUIT OF THE AMERICAS · PADDOCK 3' });
  P(B(0.2, 1.6, 16.4), BLK, -0.05, FLOOR + H + 1.15, -12); S.block(-0.05, -12, 0.12, 8.2, RT + 2);
  // inside: the ceiling and its lights
  S.ceil.push({ geo: B(D - 0.4, 0.04, W - 0.4), color: 0xffffff, x: D / 2, y: FLOOR + H - 0.03, z: 0 });
  for (let x = 3; x < D - 1; x += 4) S.lights.push({ geo: B(0.2, 0.05, W - 3), color: 0xfff6e0, x, y: FLOOR + H - 0.07, z: 0 });
  S.ceil.push({ geo: B(D - 0.6, H - 0.3, 0.03), color: 0xffffff, x: D / 2, y: FLOOR + H / 2, z: W / 2 - 0.2 });   // the far wall evenly lit (the track side is glass)

  // ---- the doors: sliding glass at the front (z -2..2) and the back (z -5.5..-2.5); the pass opens them from outside
  const DOOR_MAT = new THREE.MeshPhysicalMaterial({ color: 0xcfe4ee, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const doors = [];
  const door = (x, zc, w) => {
    const leaves = [];
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(B(0.05, 3.0, w / 2 - 0.05), DOOR_MAT); m.position.set(x, FLOOR + 1.5, zc + sd * w / 4); m.renderOrder = 2; S.group.add(m); leaves.push({ m, sd }); }
    P(B(0.2, 0.25, w + 0.3), BASE, x, FLOOR + 3.1, zc);
    const [wx, wz] = S.W(x, zc), blk = addBlocker(wx, wz, ry, 0.15, w / 2, gy + FLOOR + H);
    const d = { x, zc, w, leaves, blk, top: blk.topY, openT: 0, slide: 0 }; doors.push(d); return d;
  };
  const front = door(0, 0, 4), back = door(D, -4, 3);
  if (D > 0) P(B(0.3, H - 3.2, 4.4), WALL, D, FLOOR + 3.2 + (H - 3.2) / 2, -4) ;
  const openDoor = (d, secs = 6) => { d.openT = secs; d.blk.topY = -Infinity; };
  // who may go in: a paddock pass for this race weekend, BONO, or the All-Lounge Pass
  const access = (owns) => { const l = allLoungeAccess(owns); return l === 'promo' ? l : hasPaddockPass(owns) ? 'paddock' : l; };
  const checkIn = (d) => (c) => {
    const why = access(c.owns);
    if (!why) { c.toast(passRefusal(c.owns).replace('the paddock', 'the Turn 15 Paddock'), 7500); return; }
    openDoor(d);
    const how = why === 'paddock' ? 'your paddock pass' : accessWords(why);
    c.toast(`🎫 Beep! ${how[0].toUpperCase() + how.slice(1)} works here too. Welcome to the Turn 15 Paddock! The doors slide open.`, 6000);
  };
  amenAt(-1.6, 0, 2.0, 't15p3door', '🎫 Press E — show your paddock pass at the Turn 15 Paddock', checkIn(front), 0.18);
  amenAt(1.5, 0, 1.3, 't15p3door', '🚪 Press E — open the doors', (c) => { openDoor(front, 4); c.toast('🚪 See you soon! The doors slide open.', 2500); });
  amenAt(D + 1.6, -4, 2.0, 't15p3door', '🎫 Press E — show your paddock pass (back door)', checkIn(back), 0.18);
  amenAt(D - 1.5, -4, 1.3, 't15p3door', '🚪 Press E — open the door to the Paddock Shuttle', (c) => { openDoor(back, 4); c.toast('🚪 The Paddock Shuttle stops right outside.', 2500); });
  // the pass reader and a host at the front, the sign on two posts
  P(B(0.6, 1.05, 0.9), BLK, -2.4, 0.18 + 0.525, 3.4); P(B(0.66, 0.05, 0.96), TX Speedway, -2.4, 0.18 + 1.07, 3.4); S.block(-2.4, 3.4, 0.35, 0.5, 1.3);
  S.lights.push({ geo: B(0.02, 0.18, 0.26), color: 0x9fe6ff, x: -2.72, y: 1.2, z: 3.4 });
  { const r = person(S, { shirt: BLK, pants: BLK, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x111111, shortSleeve: false }, -1.7, 3.6, -Math.PI / 2, 0.64); r.root.parent.position.y = 0.18; }
  for (const sd of [-1, 1]) P(B(0.12, 2.6, 0.12), BASE, -8, 1.3, -6 + sd * 2.1);
  P(B(0.08, 0.9, 4.5), BLK, -8, 2.3, -6); sign(S.group, 'PADDOCK PASS HOLDERS', '#c8102e', '#ffffff', 4.4, 0.42, -8.05, 2.5, -6, -Math.PI / 2, { lit: true, sub: 'BONO · ALL-LOUNGE PASS · SHUTTLE AT THE BACK' });
  S.block(-8, -6, 0.1, 2.3, 2.6);

  // ================================================================ the front: welcome desk and the weekend board
  {
    P(B(1.0, 1.05, 5.2), BLK, 4.4, FLOOR + 0.525, 11.5); P(B(1.06, 0.06, 5.26), TX Speedway, 4.4, FLOOR + 1.08, 11.5); S.block(4.4, 11.5, 0.55, 2.65, FLOOR + 1.1);
    person(S, { shirt: TX Speedway, pants: BLK, skin: SKIN[1], hair: 0x6b3a1e, shoes: 0x1c1c20, shortSleeve: false }, 5.4, 11.5, -Math.PI / 2, 0.64);
    sign(S.group, 'WELCOME', '#17181b', '#ffffff', 3.2, 0.5, 3.86, FLOOR + 0.62, 11.5, -Math.PI / 2, { lit: true, sub: 'TURN 15 PADDOCK' });
    amenAt(3.2, 11.5, 1.6, 't15p3desk', '💁 Press E — ask at the welcome desk', (c) => c.toast('💁 "Welcome! The Silver Arrow and the trophy are on your left, the cinema at the back, the play zone for younger fans, the lounge and the shop on your right, and the stairs up to the rooftop deck. The Paddock Shuttle back to the main paddock leaves from the back door."', 9000));
  }
  // the race weekend board: every session, the pit walk and the Q&A here
  const boardC = document.createElement('canvas'); boardC.width = 1024; boardC.height = 640; const boardT = new THREE.CanvasTexture(boardC); boardT.colorSpace = THREE.SRGBColorSpace;
  {
    const g = boardC.getContext('2d');
    g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#c8102e'; g.fillRect(0, 0, 1024, 84);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 46px "Segoe UI", Verdana, sans-serif'; g.fillText('RACE WEEKEND AT TX Speedway', 512, 44);
    const rows = [...SCHEDULE.map((e) => ({ day: e.day, from: e.from, name: e.name })), ...PIT_WALK.map((e) => ({ day: e.day, from: e.from, name: e.name })), { day: BOTTAS_QA.day, from: BOTTAS_QA.from, name: '⭐ ' + BOTTAS_QA.name + ' · HERE', star: true }]
      .sort((a, b) => a.day - b.day || a.from - b.from);
    g.textAlign = 'left'; let y = 128, lastDay = 0;
    for (const r of rows) {
      if (r.day !== lastDay) { lastDay = r.day; g.fillStyle = '#ffb000'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText(['FRIDAY', 'SATURDAY', 'SUNDAY'][r.day - 1], 60, y); y += 44; }
      g.fillStyle = r.star ? '#3ce07a' : '#ffffff'; g.font = `${r.star ? 'bold ' : ''}30px "Segoe UI", Verdana, sans-serif`;
      g.fillText(fmtHour(r.from), 90, y); g.fillText(r.name.toUpperCase(), 290, y); y += 40;
    }
    boardT.needsUpdate = true;
    for (const sd of [-1, 1]) P(B(0.14, 4.4, 0.14), BASE, 8.2, FLOOR + 2.2, -7 + sd * 2.6);
    P(B(0.12, 3.4, 5.4), BLK, 8.2, FLOOR + 2.7, -7);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.25), new THREE.MeshBasicMaterial({ map: boardT, toneMapped: false })); m.position.set(8.13, FLOOR + 2.7, -7); m.rotation.y = -Math.PI / 2; S.group.add(m);
    S.block(8.2, -7, 0.12, 2.7, FLOOR + 4.4);
  }

  // ================================================================ the Silver Arrow W17 on a turntable
  const turn = new THREE.Group();
  {
    const CX = 15.5, CZ = -18.5;
    P(CY(4.4, 4.5, 0.26, 64), 0x101214, CX, FLOOR + 0.13, CZ); P(CY(4.46, 4.46, 0.04, 64), TEAL, CX, FLOOR + 0.25, CZ);
    S.block(CX, CZ, 3.1, 3.1, FLOOR + 1.3);
    turn.position.set(CX, FLOOR + 0.27, CZ); S.detail.add(turn);
    const car = buildF1Car({ base: MERC.c[0], accent: MERC.c[1], style: MERC.style, number: MERC.drivers[0][2], helmet: MERC.helmet, wheels: true });
    car.traverse((o) => { if (o.isMesh) o.castShadow = true; }); turn.add(car);
    P(B(5.6, 0.9, 0.5), 0x101214, CX, FLOOR + 0.45, -12.4); S.block(CX, -12.4, 2.8, 0.3, FLOOR + 1.0);
    sign(S.group, 'MERCEDES-AMG PETRONAS F1 TEAM', '#101214', '#00d2be', 5.4, 0.62, CX, FLOOR + 0.55, -12.13, 0, { lit: true, px: 2048, sub: `${MERC.car} · ${MERC.drivers[0][0].toUpperCase()} #${MERC.drivers[0][2]} · ${MERC.drivers[1][0].toUpperCase()} #${MERC.drivers[1][2]}` });
    S.lights.push({ geo: CY(2.2, 2.2, 0.04, 40), color: 0xe8fffb, x: CX, y: FLOOR + H - 0.09, z: CZ });
    let shots = 0;
    amenAt(CX, -11.2, 1.6, 't15p3merc', '📸 Press E — your photo with the Silver Arrow', (c) => { shots++; c.toast(['📸 Click! You and the Silver Arrow W17, turning slowly on its stand.', '📸 Flash! Thumbs up beside the silver arrow.', '📸 Another one, from the front wing this time!'][shots % 3], 4500); });
  }
  // ================================================================ the trophy in its glass case
  {
    const TX = 24.2, TZ = -16;
    P(B(1.2, 1.1, 1.2), BLK, TX, FLOOR + 0.55, TZ); P(B(1.26, 0.05, 1.26), GOLD, TX, FLOOR + 1.12, TZ); S.block(TX, TZ, 0.65, 0.65, FLOOR + 2.3);
    S.glass.push({ geo: B(1.05, 1.1, 1.05), color: 0xffffff, x: TX, y: FLOOR + 1.7, z: TZ });
    P(B(1.12, 0.06, 1.12), BLK, TX, FLOOR + 2.27, TZ);
    for (const p of trophyParts({ h: 0.95 })) S.parts.push({ ...p, x: (p.x || 0) + TX, y: (p.y || 0) + FLOOR + 1.15, z: (p.z || 0) + TZ });
    S.lights.push({ geo: CY(0.25, 0.25, 0.04, 24), color: 0xfff6e0, x: TX, y: FLOOR + H - 0.09, z: TZ });
    sign(S.group, "WINNER'S TROPHY", '#17181b', '#d9b13b', 1.1, 0.26, TX, FLOOR + 0.8, TZ + 0.62, 0, { lit: true, px: 1024, sub: 'UNITED STATES GRAND PRIX' });
    amenAt(TX, TZ + 1.6, 1.4, 't15p3trophy', '🏆 Press E — look at the winner\'s trophy', (c) => c.toast('🏆 The United States Grand Prix trophy: the winner holds it up on the podium on Sunday. This one stays here at Turn 15 for everyone to see.', 6500));
  }

  // ================================================================ the PIT LANE PLAY ZONE (track side, x 27..36.5)
  const play = { x0: 27, x1: 36.6, z0: -27.6, z1: -9 };
  {
    const { x0, x1, z0, z1 } = play, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    for (let i = 0; x0 + i < x1 - 0.01; i++) for (let j = 0; z0 + j < z1 - 0.01; j++) S.floor.push({ geo: B(Math.min(1, x1 - x0 - i), 0.05, Math.min(1, z1 - z0 - j)), color: (i + j) % 2 ? 0x2b2d31 : 0xe8e8e8, x: x0 + i + Math.min(1, x1 - x0 - i) / 2, y: FLOOR + 0.025, z: z0 + j + Math.min(1, z1 - z0 - j) / 2 });
    // low padded walls, kerb-striped red and white, with a way in at x 30.5..32.5 on the aisle side
    const pad = (x, z, w, d) => { const n = Math.max(1, Math.round(Math.max(w, d) / 1)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; P(B(w > d ? w / n : w, 0.7, d > w ? d / n : d), k % 2 ? 0xffffff : TX Speedway, w > d ? x - w / 2 + w * t : x, FLOOR + 0.35, d > w ? z - d / 2 + d * t : z); } S.block(x, z, w / 2, d / 2, FLOOR + 0.7); };
    pad(x0, zc, 0.3, z1 - z0); pad((x0 + 30.5) / 2, z1, 30.5 - x0, 0.3); pad((32.5 + x1) / 2, z1, x1 - 32.5, 0.3); pad(x1, zc, 0.3, z1 - z0);
    sign(S.group, 'PIT LANE PLAY ZONE', '#c8102e', '#ffffff', 5, 0.7, 31.5, FLOOR + 2.4, z1 + 0.02, 0, { lit: true, sub: 'FOR YOUNGER RACE FANS · SHOES OFF!' });
    for (const sd of [-1, 1]) P(B(0.1, 2.8, 0.1), BASE, 31.5 + sd * 2.6, FLOOR + 1.4, z1); S.block(29, z1, 0.06, 0.06, FLOOR + 2.8);
    // the mini F1 car to sit in (a show car at 0.6 size, bright red and yellow)
    const MX = 32, MZ = -22.5, mini = buildF1Car({ base: 0xff3b30, accent: 0xffd23b, style: 1, number: 15, helmet: 0x1b3fa0, wheels: true });
    mini.scale.setScalar(0.62); mini.position.set(MX, FLOOR + 0.05, MZ); mini.rotation.y = Math.PI; mini.traverse((o) => { if (o.isMesh) o.castShadow = true; }); S.detail.add(mini);
    S.block(MX, MZ, 0.75, 1.75, FLOOR + 0.7);
    const mount = new THREE.Group(); mount.position.set(MX, FLOOR + 0.05, MZ); mount.rotation.y = Math.PI; S.detail.add(mount);
    const miniRide = { name: 'Mini F1 Car', emoji: '🏎️', board: (() => { const [x, z] = S.W(MX + 1.6, MZ); return { x, z: z - 2, y: gy + FLOOR + 0.05 }; })(), mounts: [mount], seat: { x: 0, y: 0.02, z: 0.2 }, eye: new THREE.Vector3(0, 0.62, 0.35), quiet: true, armX: -0.9 };
    amenAt(MX + 1.4, MZ, 1.5, 't15p3mini', '🏎️ Press E — sit in the mini F1 car', (c) => { if (c.boardRide) c.boardRide(miniRide); c.toast('🏎️ Vroom vroom! Hands on the wheel. Press E to climb out.', 4500); });
    // the podium: 1 2 3, climb up and stand on the top step
    const PX = 34.6, PZ = -15;
    for (const [dz, h, col, n] of [[0, 0.6, GOLD, '1'], [-1.25, 0.4, 0xc0c4ca, '2'], [1.25, 0.25, 0xb87333, '3']]) {
      P(B(1.2, h, 1.2), col, PX, FLOOR + h / 2, PZ + dz); S.walk(PX, PZ + dz, 0.6, 0.6, FLOOR + h);
      sign(S.group, n, '#17181b', '#ffffff', 0.4, 0.3, PX - 0.61, FLOOR + h / 2, PZ + dz, -Math.PI / 2, { px: 256 });
    }
    amenAt(PX - 1.4, PZ, 1.4, 't15p3podium', '🏆 Press E — stand on the top step of the podium', (c) => { if (c.moveTo) { const [x, z] = S.W(PX, PZ); c.moveTo(x, gy + FLOOR + 0.6, z); } c.toast('🏆 P1! The national anthem plays, everyone cheers and you spray the (pretend) champagne!', 5500); });
    // the wheel-change game: a big foam wheel on a stand and a foam wheel gun
    const WX = 28.6, WZ = -12;
    P(B(0.5, 0.7, 0.5), 0x3a3d42, WX, FLOOR + 0.35, WZ); P(CY(0.45, 0.45, 0.35, 32), BLK, WX, FLOOR + 1.05, WZ + 0.0, { rx: Math.PI / 2 }); P(CY(0.25, 0.25, 0.37, 24), 0xffd23b, WX, FLOOR + 1.05, WZ, { rx: Math.PI / 2 });
    P(B(0.18, 0.16, 0.5), 0xff8000, WX + 0.6, FLOOR + 0.9, WZ + 0.6); S.block(WX, WZ, 0.5, 0.5, FLOOR + 1.5);
    let tries = 0; const rnd = mulberry32(1515);
    amenAt(WX + 1.0, WZ, 1.4, 't15p3wheel', '🔧 Press E — change the wheel as fast as you can', (c) => { tries++; const t = (1.9 + rnd() * 1.6).toFixed(1); c.toast(`🔧 Bzzzt, off! New wheel on! Bzzzt! ${t} seconds. ${+t < 2.4 ? 'Pit crew speed, amazing!' : 'Great job! Try again to beat it.'}`, 5000); });
    // a ball pit in TX Speedway red, white and black, and stacks of soft tyres
    const BPX = 33.6, BPZ = -26;
    for (const [x, z, w, d] of [[BPX, BPZ - 1.4, 5.2, 0.25], [BPX, BPZ + 1.4, 5.2, 0.25], [BPX - 2.6, BPZ, 0.25, 3.0], [BPX + 2.6, BPZ, 0.25, 3.0]]) { P(B(w, 0.6, d), 0x1b3fa0, x, FLOOR + 0.3, z); }
    S.block(BPX, BPZ, 2.7, 1.55, FLOOR + 0.6);
    { const n = 360, inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), n), r = mulberry32(77), m = new THREE.Matrix4(), col = new THREE.Color();
      for (let k = 0; k < n; k++) { m.makeTranslation(BPX - 2.35 + r() * 4.7, FLOOR + 0.1 + r() * 0.38, BPZ - 1.15 + r() * 2.3); inst.setMatrixAt(k, m); inst.setColorAt(k, col.setHex([TX Speedway, 0xffffff, BLK, 0xffd23b][k % 4])); }
      inst.castShadow = false; S.detail.add(inst); }
    amenAt(BPX, BPZ + 2.0, 1.6, 't15p3balls', '🔴 Press E — jump in the ball pit', (c) => c.toast('🔴⚪⚫ Splash! Hundreds of red, white and black balls. You dig your way out laughing.', 4500));
    for (const [x, z, n, cc] of [[27.8, -26.8, 3, 0xff8000], [28.6, -26.8, 2, 0x1b3fa0], [35.8, -10, 3, 0x3ce07a], [27.8, -19, 2, 0xffd23b]]) { tyres(S, x, z, n, cc); S.block(x, z, 0.38, 0.38, FLOOR + n * 0.31); }
  }

  // ================================================================ the HAIRPIN CINEMA (track side, x 38..50)
  const film = makeFilm();
  const SCREEN_MAT = new THREE.MeshBasicMaterial({ map: film.tex, toneMapped: false });
  const cine = { x0: 38, x1: D - 0.15, z0: -W / 2 + 0.15, z1: -8.5 };
  {
    const { x0, x1, z0, z1 } = cine, zc = (z0 + z1) / 2, DARK = 0x1c1d22;
    // its walls (the outer walls are the building's): x 38 and z -8.5, with the door at x 39..41
    P(B(0.25, H, z1 - z0), DARK, x0, FLOOR + H / 2, zc); S.block(x0, zc, 0.15, (z1 - z0) / 2, FLOOR + H);
    P(B(x1 - 41.2, H, 0.25), DARK, (41.2 + x1) / 2, FLOOR + H / 2, z1); S.block((41.2 + x1) / 2, z1, (x1 - 41.2) / 2, 0.15, FLOOR + H);
    P(B(1.0, H, 0.25), DARK, 38.5, FLOOR + H / 2, z1); S.block(38.5, z1, 0.5, 0.15, FLOOR + H);
    P(B(2.2, H - 2.6, 0.25), DARK, 40.1, FLOOR + 2.6 + (H - 2.6) / 2, z1);
    for (const sd of [-1, 1]) P(B(0.03, H - 0.2, z1 - z0 - 0.4), 0x26272d, sd < 0 ? x0 + 0.14 : x1 - 0.02, FLOOR + H / 2, zc);
    P(B(x1 - x0, 0.05, z1 - z0), 0x6a1420, (x0 + x1) / 2, FLOOR + 0.03, zc);          // red carpet
    S.ceil.push({ geo: B(x1 - x0 - 0.3, 0.03, z1 - z0 - 0.3), color: 0x222226, x: (x0 + x1) / 2, y: FLOOR + H - 0.05, z: zc });
    // the screen on the back wall, in a black frame, and the curtains each side
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), SCREEN_MAT); scr.position.set(x1 - 0.14, FLOOR + 3.0, zc); scr.rotation.y = -Math.PI / 2; S.group.add(scr);
    P(B(0.1, 5.8, 10.0), BLK, x1 - 0.08, FLOOR + 3.0, zc);
    for (const sd of [-1, 1]) P(B(0.3, H - 0.4, 2.0), 0x8a1020, x1 - 0.3, FLOOR + (H - 0.4) / 2, zc + sd * 6.0);
    // four rows of red seats on risers, stepping up toward the back
    for (let r = 0; r < 4; r++) {
      const rx = 46.3 - r * 1.75, top = r * 0.32;
      if (r) { P(B(1.75, top, z1 - z0 - 0.8), 0x2a1a1e, rx - 0.15, FLOOR + top / 2, zc); S.walk(rx - 0.15, zc, 0.875, (z1 - z0 - 0.8) / 2, FLOOR + top); }
      for (let k = 0; k < 9; k++) {
        const z = z0 + 1.6 + k * ((z1 - z0 - 3.2) / 8), y = FLOOR + top;
        S.parts.push({ geo: cushion(0.56, 0.14, 0.52, 0.05), color: 0xb3121f, x: rx, y: y + 0.46, z });
        S.parts.push({ geo: cushion(0.12, 0.7, 0.56, 0.05), color: 0xb3121f, x: rx - 0.3, y: y + 0.82, z, rz: Math.PI / 2, ry: Math.PI / 2 });
        P(B(0.5, 0.42, 0.06), 0x2b2d31, rx, y + 0.21, z - 0.31); P(B(0.5, 0.42, 0.06), 0x2b2d31, rx, y + 0.21, z + 0.31);
      }
      S.block(rx - 0.1, zc, 0.34, (z1 - z0 - 3.0) / 2, FLOOR + top + 0.6);
      S.lights.push({ geo: B(0.04, 0.03, z1 - z0 - 1), color: 0x7a2030, x: rx - 0.85, y: FLOOR + top + 0.02, z: zc });
    }
    sitSpot(42.8 + 0.25, FLOOR + 0.64 + 0.04, zc + 0.9, Math.PI / 2, 'Hairpin Cinema seat', 'take a seat in the Hairpin Cinema', 1.15);
    // outside the door: the name, NOW SHOWING, and the popcorn stand
    sign(S.group, 'HAIRPIN CINEMA', '#17181b', '#ffd23b', 4.2, 0.6, 44.6, FLOOR + 3.6, z1 + 0.15, 0, { lit: true, sub: 'LIVE RACES · TX Speedway CLASSICS' });
    P(B(1.4, 1.0, 0.7), TX Speedway, 45.0, FLOOR + 0.5, -6.9); P(B(1.0, 0.7, 0.6), 0xfff1c8, 45.0, FLOOR + 1.35, -6.9); S.glass.push({ geo: B(1.04, 0.74, 0.64), color: 0xffffff, x: 45.0, y: FLOOR + 1.35, z: -6.9 }); S.block(45, -6.9, 0.7, 0.36, FLOOR + 1.8);
    amenAt(45.0, -5.9, 1.3, 't15p3popcorn', '🍿 Press E — a free box of popcorn', (c) => c.toast('🍿 A warm box of popcorn, on the house. The film is on in the Hairpin Cinema!', 4000));
  }
  const inCinema = (px, pz) => { const [lx, lz] = toLocal(px, pz); return lx > cine.x0 && lx < cine.x1 && lz > cine.z0 && lz < cine.z1; };
  function toLocal(px, pz) { const dx = px - gx, dz = pz - gz, c = Math.cos(ry), s = Math.sin(ry); return [dx * c - dz * s, dx * s + dz * c]; }

  // ================================================================ the model airport (Austin's, 1:150) in the middle
  const air = buildModelAirport('hub_austin', { x0: 25.2, x1: 30.8, z0: -7.4, z1: 7.9 }, { detail: S.detail, block: (x, z, hx, hz, top) => S.block(x, z, hx, hz, top), FLOOR }, -1);
  if (air) { const [x, z] = S.W(air.spot.x, air.spot.z); amen.push({ x, z, y: gy + FLOOR, r: 3.0, kind: 't15p3air', label: '✈️ Press E — the model of Austin\'s airport', use: (c) => c.toast('✈️ Austin\'s airport at 1:150: the runway, the terminal and the jets taking off and landing. Look for the jet with the TX Speedway red tail!', 6500) }); }

  // ================================================================ the lounge (far side, x 10..21): sofas round a TV
  const TV_MAT = new THREE.MeshBasicMaterial({ map: film.tex, toneMapped: false });
  {
    const LX = 15.6;
    P(B(9.6, 0.02, 13), 0x6d5a48, LX, FLOOR + 0.012, 19.8);
    const sofa = (x, z, face, len) => {                       // face: the way the sitters look
      const c = Math.cos(face), s = Math.sin(face), along = Math.abs(s) > 0.5;   // (along z if facing ±x)
      const w = along ? 0.95 : len, d = along ? len : 0.95;
      S.parts.push({ geo: cushion(w, 0.42, d, 0.06), color: 0x2b2f38, x, y: FLOOR + 0.21, z });
      S.parts.push({ geo: cushion(along ? 0.26 : len, 0.55, along ? len : 0.26, 0.08), color: 0x2b2f38, x: x - s * 0.36, y: FLOOR + 0.66, z: z - c * 0.36 });
      const n = Math.max(1, Math.round(len / 0.9));
      for (let k = 0; k < n; k++) { const t = -len / 2 + len * (k + 0.5) / n; S.parts.push({ geo: cushion(along ? 0.6 : len / n - 0.04, 0.12, along ? len / n - 0.04 : 0.6, 0.05), color: k % 2 ? TX Speedway : 0x3a404c, x: x + (along ? s * 0.05 : t), y: FLOOR + 0.48, z: z + (along ? t : c * 0.05) }); }
      S.block(x, z, w / 2, d / 2, FLOOR + 0.95);
      return sitSpot(x + s * 0.1, FLOOR + 0.48, z + c * 0.1, face, 'sofa', 'sit on the sofa', 1.0);
    };
    sofa(LX, 15.6, 0, 4.6); sofa(11.6, 21.4, Math.PI / 2, 3.6); sofa(19.6, 21.4, -Math.PI / 2, 3.6);
    P(B(2.2, 0.4, 1.2), 0x8a6a4a, LX, FLOOR + 0.2, 20.6); S.block(LX, 20.6, 1.1, 0.6, FLOOR + 0.45);
    P(B(0.5, 0.05, 0.36), TX Speedway, LX - 0.4, FLOOR + 0.43, 20.6); P(B(0.36, 0.08, 0.28), 0x1b3fa0, LX + 0.5, FLOOR + 0.44, 20.4);   // books on the table
    // the TV on the far wall, the race on it (or the film)
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.92), TV_MAT); tv.position.set(LX, FLOOR + 2.0, W / 2 - 0.22); tv.rotation.y = Math.PI; S.group.add(tv);
    P(B(3.56, 2.06, 0.08), BLK, LX, FLOOR + 2.0, W / 2 - 0.18);
    for (const [x, z] of [[10.6, 26.6], [20.6, 26.6]]) { P(CY(0.32, 0.26, 0.6, 20), 0xe8e4da, x, FLOOR + 0.3, z); P(new THREE.SphereGeometry(0.55, 16, 12), 0x3f7a3a, x, FLOOR + 1.05, z); S.block(x, z, 0.35, 0.35, FLOOR + 1.5); }
    sign(S.group, 'LOUNGE', '#17181b', '#ffffff', 2.4, 0.45, LX, FLOOR + 4.3, W / 2 - 0.2, Math.PI, { lit: true });
  }

  // ================================================================ the Q&A stage (far side, x 22..36)
  const qa = (() => {
    const QX = 29, y0 = FLOOR + 0.6;
    P(B(13, 0.6, 3.8), 0x2b2d31, QX, FLOOR + 0.3, 25.8); P(B(13.04, 0.06, 0.06), TX Speedway, QX, FLOOR + 0.6, 23.9); S.walk(QX, 25.8, 6.5, 1.9, FLOOR + 0.6); S.block(QX, 24.0, 6.5, 0.05, FLOOR + 0.25);
    // the backdrop: Luxury American black, white and gold, and when
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#0b0c0e'); gr.addColorStop(1, '#25272b'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 320);
    g.strokeStyle = '#c9a227'; g.lineWidth = 8; g.strokeRect(14, 14, 996, 292);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 78px "Segoe UI", Verdana, sans-serif'; g.fillText('VALTTERI BOTTAS', 512, 104);
    g.fillStyle = '#c9a227'; g.font = 'bold 44px "Segoe UI", Verdana, sans-serif'; g.fillText('#77 · CADILLAC F1 TEAM · FAN Q&A', 512, 184);
    g.fillStyle = '#c8ccd0'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText(`SATURDAY ${fmtHour(BOTTAS_QA.from)} – ${fmtHour(BOTTAS_QA.to)} · TURN 15 PADDOCK`, 512, 254);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.75), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); bd.position.set(QX, y0 + 2.3, W / 2 - 0.2); bd.rotation.y = Math.PI; S.group.add(bd);
    // two tall stools and a little table with water, two microphones on stands
    for (const z of [26.0]) for (const x of [QX - 1.2, QX + 1.2]) { P(CY(0.22, 0.22, 0.06, 20), BLK, x, y0 + 0.78, z); P(CY(0.03, 0.03, 0.75, 10), 0x8a8f96, x, y0 + 0.39, z); P(CY(0.2, 0.22, 0.03, 20), 0x8a8f96, x, y0 + 0.02, z); }
    P(CY(0.25, 0.25, 0.04, 20), 0xe8e4da, QX, y0 + 0.62, 26.3); P(CY(0.03, 0.03, 0.6, 8), 0x8a8f96, QX, y0 + 0.3, 26.3); P(CY(0.03, 0.03, 0.16, 10), 0x9fd3ff, QX - 0.08, y0 + 0.72, 26.3);
    for (let k = 0; k < 18; k++) { const row = Math.floor(k / 6), x = 24.5 + (k % 6) * 1.8, z = 20.6 - row * 1.9;   // the audience's chairs, facing the stage
      P(B(0.48, 0.06, 0.46), 0x3a3d42, x, FLOOR + 0.46, z); P(B(0.48, 0.5, 0.05), 0x3a3d42, x, FLOOR + 0.74, z - 0.22); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) P(B(0.04, 0.44, 0.04), 0x8a8f96, x + a, FLOOR + 0.22, z + b); }
    for (let row = 0; row < 3; row++) S.block(29, 20.6 - row * 1.9, 5.0, 0.28, FLOOR + 0.9);
    // live: Bottas and the host on the stools, fans in the chairs
    const live = new THREE.Group(); live.visible = false; S.detail.add(live);
    live.add(seated({ shirt: BLK, pants: BLK, skin: SKIN[0], hair: 0xc8a060, shoes: BLK, hatStyle: 'cap', hatColor: BLK, shortSleeve: false }, QX + 1.2, y0 + 0.36, 26.0, Math.PI, 0.66));
    live.add(seated({ shirt: TX Speedway, pants: 0x2b2f38, skin: SKIN[3], hair: 0x1a1a1e, shoes: BLK, shortSleeve: false }, QX - 1.2, y0 + 0.36, 26.0, Math.PI, 0.64));
    const fans = mulberry32(915);
    for (let k = 0; k < 18; k++) { if (k === 8) continue; const row = Math.floor(k / 6), x = 24.5 + (k % 6) * 1.8, z = 20.6 - row * 1.9;
      live.add(seated({ shirt: [TX Speedway, BLK, 0x00a19b, 0xff8000, 0x1b3fa0, 0xc9a227][Math.floor(fans() * 6)], pants: 0x35415c, skin: SKIN[Math.floor(fans() * 4)], hair: [0x3a2a1c, 0x6b3a1e, 0x1a1a1e, 0xb8860b][Math.floor(fans() * 4)], shoes: 0x2b2b30, hatStyle: fans() < 0.3 ? 'cap' : undefined, hatColor: BLK }, x, FLOOR + 0.02, z, 0, 0.6)); }
    sign(S.group, 'Q&A STAGE', '#17181b', '#c9a227', 2.8, 0.45, 23.1, FLOOR + 3.6, 24.6, -Math.PI / 2, { lit: true });
    let on = null, asked = 0;
    const wk = () => (env.weekend ? env.weekend() : null);
    const isOn = () => { const w = wk(); return !!w && w.day === BOTTAS_QA.day && w.hour >= BOTTAS_QA.from && w.hour < BOTTAS_QA.to; };
    amenAt(29, 22.2, 2.6, 't15p3qa', () => (isOn() ? '🎤 Press E — put your hand up and ask Valtteri Bottas a question' : `🎤 Press E — Valtteri Bottas Q&A: Saturday ${fmtHour(BOTTAS_QA.from)}`), (c) => {
      const w = wk();
      if (!isOn()) { const left = w && w.day === BOTTAS_QA.day && w.hour < BOTTAS_QA.from ? ` It starts in ${Math.max(1, Math.round((BOTTAS_QA.from - w.hour) * 60))} game minutes.` : ''; c.toast(`🎤 Valtteri Bottas answers fans' questions on this stage on Saturday from ${fmtHour(BOTTAS_QA.from)} to ${fmtHour(BOTTAS_QA.to)}, between Practice 3 and Qualifying.${left}`, 6500); return; }
      const q = asked % QUESTIONS.length; asked++;
      const have = c.owns && c.owns(BOTTAS_ITEM.id);
      if (!have && c.give) { c.give(BOTTAS_ITEM.id); if (c.note) c.note('autograph', 1); }
      c.toast(`🎤 You: "${QUESTIONS[q]}" Valtteri Bottas: "${ANSWERS.BOT[q]}"${have ? '' : ' 🖊️ Afterwards he signs a photo for you: it is in your backpack!'}`, 11000);
    });
    return {
      update(cam) {
        const v = isOn();
        if (v !== on) { on = v; live.visible = v; if (v) MEET_BUSY.add(BOTTAS_QA.code); else MEET_BUSY.delete(BOTTAS_QA.code); if (v && cam && Math.hypot(cam.x - gx, cam.z - gz) < 2500) news = `⭐ Valtteri Bottas is answering fans' questions in the Turn 15 Paddock until ${fmtHour(BOTTAS_QA.to)}! Take the Paddock Shuttle from the main paddock.`; }
      },
      get on() { return !!on; },
    };
  })();
  let news = null;

  // ================================================================ the stairs up to the roof (far side, x 37.5..49.3)
  const stair = { x0: 37.5, x1: 48.5, z0: 25.4, z1: 27.75, n: 33 };
  {
    const { x0, x1, z0, z1, n } = stair, tread = (x1 - x0) / n, rise = (RT - FLOOR) / n, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2;
    for (let k = 0; k < n; k++) {
      const x = x0 + (k + 0.5) * tread, top = FLOOR + rise * (k + 1);
      P(B(tread + 0.01, 0.05, z1 - z0), 0x8a8f96, x, top - 0.025, zc); P(B(0.02, rise, z1 - z0), 0x5a5f66, x - tread / 2, top - rise / 2, zc);
      S.walk(x, zc, tread / 2, hz, top);
    }
    P(B(49.85 - x1, 0.12, z1 - z0), 0x8a8f96, (x1 + 49.85) / 2, RT - 0.06, zc); S.walk((x1 + 49.85) / 2, zc, (49.85 - x1) / 2, hz, RT, RT - 1.5);   // the landing at the top
    // the side under the stair, closed in white, with a steel handrail along the top; blockers along it a step at a time
    for (let k = 0; k < 6; k++) {
      const a = x0 + (x1 - x0) * k / 6, b = x0 + (x1 - x0) * (k + 1) / 6, topB = FLOOR + rise * n * (k + 1) / 6;
      P(B(b - a, topB - FLOOR, 0.12), WALL, (a + b) / 2, FLOOR + (topB - FLOOR) / 2, z0 - 0.06); S.block((a + b) / 2, z0 - 0.06, (b - a) / 2, 0.1, topB + 1.0);
    }
    { const len = Math.hypot(x1 - x0, RT - FLOOR), ang = Math.atan2(RT - FLOOR, x1 - x0); P(B(len, 0.05, 0.05), 0xc8ccd0, (x0 + x1) / 2, (FLOOR + RT) / 2 + 0.95, z0 - 0.06, { rz: ang }); }
    sign(S.group, 'ROOFTOP DECK ↑', '#c8102e', '#ffffff', 2.6, 0.45, x0 - 0.02, FLOOR + 2.5, zc, -Math.PI / 2, { lit: true });
  }
  // ================================================================ the shop (back corner of the far side, x 44..50)
  {
    const st = buildStore(P3_SHOP, { x0: 44.2, x1: D - 0.15, z0: 9.0, z1: 24.6 }, { group: S.group, P: S.P, box: S.box, block: S.block, lights: S.lights, ceil: S.ceil, glass: S.glass });
    const [cx, cz] = S.W(st.center.x, st.center.z), where = { def: P3_SHOP, x: cx, z: cz, r: 12 };
    for (const pr of st.products) {
      const [x, z] = S.W(pr.x, pr.z);
      amen.push({ x, z, y: gy + FLOOR, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return env.labels && env.labels.item ? env.labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, P3_SHOP, where) });
    }
    const [tx, tz] = S.W(st.till.x, st.till.z);
    amen.push({ x: tx, z: tz, y: gy + FLOOR, r: 1.7, kind: 'shoptill', store: st, get label() { return env.labels && env.labels.till ? env.labels.till(P3_SHOP) : `🧾 Press E — ${P3_SHOP.name}`; }, use: (c) => c.shop.checkout(P3_SHOP, where) });
    // the gold and red jacket on a mannequin out front, under a spotlight, on a turning plinth
    const MX = 40.6, MZ = 13.0;
    P(CY(0.6, 0.65, 0.2, 40), BLK, MX, FLOOR + 0.1, MZ); P(CY(0.62, 0.62, 0.03, 40), GOLD, MX, FLOOR + 0.21, MZ); S.block(MX, MZ, 0.6, 0.6, FLOOR + 2.0);
    const man = makeRig(); dressRig(man, { shirt: 0xd8d8d8, pants: 0x2b2d31, skin: 0xd8d8d8, hair: 0xd8d8d8, shoes: 0x2b2d31, shortSleeve: false, layer: { ...GOLD_JACKET.layer } });
    man.root.scale.setScalar(0.66); man.root.position.set(MX, FLOOR + 0.23, MZ); man.root.rotation.y = -Math.PI / 2; man.root.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.detail.add(man.root);
    S.lights.push({ geo: CY(0.3, 0.3, 0.04, 24), color: 0xfff1c8, x: MX, y: FLOOR + H - 0.09, z: MZ });
    sign(S.group, 'GOLD & RED · FERRARI', '#dc0000', '#ffd23b', 2.4, 0.42, MX - 0.85, FLOOR + 0.62, MZ, -Math.PI / 2, { lit: true, sub: 'ONLY AT THE TURN 15 PADDOCK · 120' });
    P(B(0.4, 0.9, 2.5), BLK, MX - 0.85, FLOOR + 0.45, MZ); S.block(MX - 0.85, MZ, 0.22, 1.25, FLOOR + 1.0);
    amenAt(MX - 1.5, MZ, 1.4, 't15p3jacket', '🧥 Press E — the gold and red Rosso Racing jacket', (c) => c.shop.add(GOLD_JACKET, P3_SHOP, where));
  }

  // ================================================================ the ROOFTOP DECK
  {
    // everything up here stands on the roof: its rails, tables and bar are no walls on the floor below, and the deck is
    // no floor for anyone down there (it used to be both, so the doors would not let you in: the rail along the front edge
    // stood across them, and the deck counted as the ground everywhere inside)
    const RB = (x, z, hx, hz, top) => S.block(x, z, hx, hz, top, RT - 0.1), RW = (x, z, hx, hz, top) => S.walk(x, z, hx, hz, top, RT - 1.5);
    const y = RT, hole = { x0: 43.3, z0: 25.1 };
    RW(D / 2, (-W / 2 + hole.z0) / 2, D / 2, (hole.z0 + W / 2) / 2, y);
    RW(hole.x0 / 2, (hole.z0 + W / 2) / 2, hole.x0 / 2, (W / 2 - hole.z0) / 2, y);
    S.floor.push({ geo: B(D - 0.4, 0.04, W - 0.4), color: 0x8a6e52, x: D / 2, y: y - 0.01, z: 0 });
    for (let x = 1; x < D; x += 1.2) P(B(0.03, 0.005, W - 0.6), 0x6e563f, x, y + 0.012, 0);
    // the glass balustrade round the edge (and round the top of the stairs)
    const rail = (x, z, w, d) => { S.glass.push({ geo: B(Math.max(w, 0.04), 1.0, Math.max(d, 0.04)), color: 0xffffff, x, y: y + 0.52, z }); P(B(Math.max(w, 0.08), 0.06, Math.max(d, 0.08)), 0x9aa1aa, x, y + 1.05, z); RB(x, z, Math.max(w, 0.1) / 2, Math.max(d, 0.1) / 2, y + 1.1); };
    rail(D / 2, -W / 2 + 0.1, D, 0); rail(D / 2, W / 2 - 0.1, D, 0); rail(0.1, 0, 0, W); rail(D - 0.1, 0, 0, W);
    // the stair house over the top of the stairs: glass, a roof, its door facing the deck (x 47..49.6)
    const sh = { x0: hole.x0, x1: D - 0.1, z0: hole.z0 - 0.3, z1: W / 2 - 0.1 }, shH = 2.7;
    S.glass.push({ geo: B(0.05, shH, sh.z1 - sh.z0), color: 0xffffff, x: sh.x0, y: y + shH / 2, z: (sh.z0 + sh.z1) / 2 }); RB(sh.x0, (sh.z0 + sh.z1) / 2, 0.1, (sh.z1 - sh.z0) / 2, y + shH);
    S.glass.push({ geo: B(47 - sh.x0, shH, 0.05), color: 0xffffff, x: (sh.x0 + 47) / 2, y: y + shH / 2, z: sh.z0 }); RB((sh.x0 + 47) / 2, sh.z0, (47 - sh.x0) / 2, 0.1, y + shH);
    P(B(sh.x1 - sh.x0 + 0.4, 0.15, sh.z1 - sh.z0 + 0.4), BASE, (sh.x0 + sh.x1) / 2, y + shH + 0.07, (sh.z0 + sh.z1) / 2);
    for (const [x, z] of [[sh.x0, sh.z0], [47, sh.z0], [sh.x1, sh.z0]]) P(B(0.12, shH, 0.12), BASE, x, y + shH / 2, z);
    sign(S.group, 'STAIRS DOWN', '#17181b', '#ffffff', 2.0, 0.36, 48.3, y + shH - 0.35, sh.z0 - 0.04, Math.PI, { lit: true });
    // bleachers along the track side, three steps up away from the edge, red seats facing the hairpin
    const BL = { x0: 3, x1: 36 };
    for (let r = 0; r < 3; r++) {
      const z = -W / 2 + 1.6 + r * 1.3, top = 0.42 * (r + 1);
      P(B(BL.x1 - BL.x0, top, 1.3), 0x9aa1aa, (BL.x0 + BL.x1) / 2, y + top / 2, z); RW((BL.x0 + BL.x1) / 2, z, (BL.x1 - BL.x0) / 2, 0.65, y + top);
      for (let x = BL.x0 + 0.5; x < BL.x1 - 0.3; x += 0.6) P(B(0.46, 0.08, 0.42), TX Speedway, x, y + top + 0.04, z + 0.15);
    }
    sitSpot(18.0, y + 0.42 * 2 + 0.05, -W / 2 + 1.6 + 1.3 + 0.1, Math.PI, 'bleachers', 'sit on the bleachers and watch Turn 15', 1.05);
    // tables under red umbrellas, and the lemonade bar
    const rT = mulberry32(1515);
    for (let k = 0; k < 6; k++) {
      const x = 6 + (k % 3) * 9 + rT() * 1.2, z = -8 + Math.floor(k / 3) * 11 + rT() * 1.2;
      P(CY(0.55, 0.55, 0.05, 28), WHT, x, y + 0.75, z); P(CY(0.04, 0.05, 0.75, 10), 0x8a8f96, x, y + 0.37, z); P(CY(0.04, 0.04, 2.4, 10), 0xe8e8e8, x, y + 1.2, z);
      P(new THREE.ConeGeometry(1.5, 0.55, 16, 1, true), k % 2 ? TX Speedway : WHT, x, y + 2.55, z);
      for (let a = 0; a < 4; a++) { const ca = Math.cos(a * Math.PI / 2 + 0.4), sa = Math.sin(a * Math.PI / 2 + 0.4); P(B(0.44, 0.05, 0.44), BLK, x + ca * 0.9, y + 0.45, z + sa * 0.9); P(B(0.05, 0.45, 0.05), 0x8a8f96, x + ca * 0.9, y + 0.22, z + sa * 0.9); }
      RB(x, z, 0.55, 0.55, y + 0.8);
    }
    const BX = 24, BZ = 20;
    P(B(1.0, 1.1, 6), TX Speedway, BX, y + 0.55, BZ); P(B(1.1, 0.06, 6.1), WHT, BX, y + 1.13, BZ); RB(BX, BZ, 0.55, 3.0, y + 1.2);
    P(B(0.6, 2.4, 6), 0xe8e4da, BX + 1.6, y + 1.2, BZ); RB(BX + 1.6, BZ, 0.3, 3.0, y + 2.4);
    for (let k = 0; k < 6; k++) P(CY(0.07, 0.07, 0.24, 10), [0xffe04a, 0xff8a3a, 0xff5b7a][k % 3], BX + 1.25, y + 1.42, BZ - 2.4 + k * 0.95);
    { const r = person(S, { shirt: WHT, pants: BLK, skin: SKIN[1], hair: 0x6b3a1e, shoes: BLK }, BX + 0.9, BZ, -Math.PI / 2, 0.64); r.root.parent.position.y = y; }
    sign(S.group, 'LEMONADE BAR', '#c8102e', '#ffffff', 3.2, 0.5, BX - 0.52, y + 2.0, BZ, -Math.PI / 2, { lit: true });
    let lem = 0;
    amenAt(BX - 1.2, BZ, 1.8, 't15p3bar', '🍋 Press E — a free lemonade', (c) => { lem++; c.toast(['🍋 An ice-cold Texas lemonade. Cheers!', '🍓 A strawberry lemonade this time, with a red straw.', '🧊 Iced water with a slice of lemon. Stay cool in the sun!'][lem % 3], 4000); }, y);
    amenAt(18, -W / 2 + 4.5, 3.0, 't15p3view', '👀 Press E — look out over Turn 15', (c) => c.toast('👀 From up here you can see the cars brake hard for the Turn 15 hairpin, then power away toward Turn 16. Sit on the bleachers to watch!', 6000), y);
    sign(S.group, 'ROOFTOP DECK', '#c8102e', '#ffffff', 4.4, 0.55, -0.22, y + 1.55, 12, -Math.PI / 2, { lit: true, sub: 'THE BEST VIEW OF TURN 15' });
    P(B(0.12, 1.2, 4.6), BLK, -0.12, y + 1.55, 12); RB(-0.12, 12, 0.1, 2.3, y + 2.2);
  }

  S.finish();
  // ---- every frame
  let filmT = 0, feed = null;
  const center = (() => { const [x, z] = S.W(D / 2, 0); return { x, z, y: gy }; })();
  function update(dt, cam) {
    const near = !cam || Math.hypot(cam.x - center.x, cam.z - center.z) < 160;
    for (const d of doors) {
      if (d.openT > 0) { d.openT -= dt; if (d.openT <= 0) { d.openT = 0; d.blk.topY = d.top; } }
      const want = d.openT > 0 ? 1 : 0;
      if (d.slide !== want) { d.slide = want > d.slide ? Math.min(1, d.slide + dt * 2.2) : Math.max(0, d.slide - dt * 2.2); for (const L of d.leaves) L.m.position.z = d.zc + L.sd * (d.w / 4 + d.slide * (d.w / 2 - 0.2)); }
    }
    qa.update(cam);
    if (!near) return;
    turn.rotation.y += dt * 0.18;
    if (air) air.update(dt, !cam || Math.hypot(cam.x - center.x, cam.z - center.z) < 60);
    // the cinema always shows its film; the lounge TV shows the live race when one is on (racefeed.js)
    const live = feed && feed.live && feed.live(), tvMap = live ? feed.texture : film.tex;
    if (SCREEN_MAT.map !== film.tex) { SCREEN_MAT.map = film.tex; SCREEN_MAT.needsUpdate = true; }
    if (TV_MAT.map !== tvMap) { TV_MAT.map = tvMap; TV_MAT.needsUpdate = true; }
    filmT += dt; if (filmT > 0.1) { film.draw(filmT); filmT = 0; }
  }
  const spot = (() => { const [x, z] = S.W(-7, 6); return { x, z }; })();
  const inside = (() => { const [x, z] = S.W(5, 0); return { x, z, y: gy + FLOOR }; })();
  const nearList = (px, pz) => (Math.hypot(px - center.x, pz - center.z) < 90 ? amen : []);
  return {
    group, amenities: amen, near: nearList, update, spot, inside, center, access, doors, openDoor: (k = 'front', s = 6) => openDoor(k === 'back' ? back : front, s), qa, air,
    // main.js: the live race picture for the lounge TV (wanted while you are near it); the cinema shows its own film
    setFeed(f) { feed = f; },
    wantsFeed(px, pz) { if (!feed || !feed.live || !feed.live()) return false; const [lx, lz] = toLocal(px, pz); return lx > 9 && lx < 22 && lz > 9 && lz < W / 2; },
    inCinema, takeNews() { const n = news; news = null; return n; },
    frame: { toLocal, W: S.W, gy, ry },
  };
}
