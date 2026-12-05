// dsviews.js — the views of the Durango & Silverton: overlooks, aspen groves and wildflower meadows.
//
// Overlooks. Six timber viewing decks stand on high ground beside the line, one in each part of the trip:
//   Animas Valley Overlook, Rockwood Overlook, High Line View, Cascade Canyon View, Needle Mountains View and
//   Silverton Overlook. Each is a plank deck on posts with a rail round three sides, two benches, a brass telescope
//   (E: what you can see from here) and a painted board with one true thing about the place. A finger post by the
//   track points to it and a line of stone cairns marks the way up.
//   Where each one stands is worked out, not typed in: within its stretch of line the highest open spot is taken
//   that is in a meadow (so no pine grows through the deck), 30 m or more from every track and road, out of the
//   river, off every blocker, clear of Jack's Mansion, and that can be walked to without crossing water.
// Aspens. Groves of quaking aspen (green, and the gold of late September) fill the meadows of the pine forest all
//   the way up the line, about 1,300 trees, drawn instanced with a far model (gfx/alpine.js, gfx/trees.js LOD).
// Wildflowers. Patches of columbine, paintbrush, daisies and lupine in the meadows close to the track.
// Groves and flowers are planned from seeds (the same every time), built when you come near and hidden far away.
// Animals keep out of the groves and off the decks (durango.js hands keepOut to dswildlife.js).
//
//   buildDsViews(scene, rail, env) -> { overlooks, groves, keepOut, sites, update(dt, viewer), setNight(k), scan(x, z), buildNow(), stats() }
//   env = { heightAt, groundAt, addBlocker, addWalkable, wayDist, meadow, wet, blocked, toast, avoid: [{ x, z, r }] }
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import * as K from './gfx/oldwest.js';
import { TREE_MAT, registerTreeLod } from './gfx/trees.js';
import { aspenGeometry, aspenGeometryLow, flowerPatchGeometry } from './gfx/alpine.js';

const { Site } = K;
const WOOD = 0x8a6a48, DARK = 0x5a4430, BRASS = 0xb8923a;

// s0..s1: the stretch of line it may stand beside (metres from Durango; a halt's stretch is set from the halt)
const OVERLOOKS = [
  { id: 'animas', name: 'ANIMAS VALLEY OVERLOOK', s: [1150, 1900],
    fact: ['The Animas River runs 126 miles from these', 'mountains down into New Mexico. Spanish', 'explorers named it the River of Souls.'],
    look: 'Animas Valley Overlook: the river, the meadows and the line back down to Durango. Watch the meadows for elk and mule deer.' },
  { id: 'rockwood', name: 'ROCKWOOD OVERLOOK', halt: 'rockwood', span: [-330, 330],
    fact: ['Rockwood is where the old stagecoach road', 'met the railroad. From here the track', 'climbs out onto the High Line.'],
    look: 'Rockwood Overlook: the siding below, and up the line the cliffs where the High Line begins.' },
  { id: 'highline', name: 'HIGH LINE VIEW', s: [4250, 5300],
    fact: ['The High Line was blasted out of the cliff', 'in 1882. The rails run on a ledge about', '400 feet above the Animas River.'],
    look: 'High Line View: the track on its ledge in the cliff with the river far below. Bighorn sheep live on these rocks, and eagles ride the wind over the canyon.' },
  { id: 'cascade', name: 'CASCADE CANYON VIEW', halt: 'cascade', span: [-200, 520],
    fact: ['Steam engines stop for water on the way up.', 'The tender of a K-36 holds 5,000 gallons,', 'and the engine boils it all into steam.'],
    look: 'Cascade Canyon View: the Animas River winding down the canyon between the pines, and the rails beside it. Moose come down to the water here.' },
  { id: 'needle', name: 'NEEDLE MOUNTAINS VIEW', halt: 'needleton', span: [-330, 330],
    fact: ['The Needle Mountains have peaks more than', '14,000 feet high. Hikers get off the train', 'at Needleton to climb them.'],
    look: 'Needle Mountains View: sharp grey peaks above the trees. Look for white mountain goats high on the slopes.' },
  { id: 'silverton', name: 'SILVERTON OVERLOOK', s: [9350, 9900],
    fact: ['Silverton is 9,318 feet above the sea. The', 'first train reached it in July 1882 to carry', 'silver and gold ore down to Durango.'],
    look: 'Silverton Overlook: the whole mining town, the depot and the trains turning on the wye.' },
];
const DECK_W = 7.2, DECK_D = 5.0;      // a deck: across, and from its back edge (on the ground) to its front rail

export function buildDsViews(scene, rail, env) {
  const { heightAt, groundAt, wayDist, meadow, wet, blocked } = env;
  const sil = rail.place.silverton, dur = rail.place.durango, [sx, sz] = sil.town(0, 0);
  const avoid = env.avoid || [];
  const towns = [{ x: dur.centre.x, z: dur.centre.z, r: 400 }, { x: dur.plat.x, z: dur.plat.z, r: 300 }, { x: sx, z: sz, r: 330 }, ...rail.HALTS.map((h) => { const p = rail.at(h.s); return { x: p[0], z: p[2], r: 130 }; }), ...avoid];
  const inAny = (list, x, z, pad = 0) => list.some((t) => (x - t.x) * (x - t.x) + (z - t.z) * (z - t.z) < (t.r + pad) * (t.r + pad));
  const slopeAt = (x, z) => Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
  const keepOut = [];                   // discs the animals stay out of: decks, cairns, groves
  const sites = [], overlooks = [];

  // ------------------------------------------------------------------ overlooks
  // is this a fit place for a deck? gives its score (higher is a better view) or -1
  function deckSpot(x, z, p, sideOut, strict) {
    if (inAny(avoid, x, z, 30) || inAny(towns.slice(0, 3), x, z, -120) || overlooks.some((v) => Math.hypot(v.x - x, v.z - z) < 500)) return -1;
    if (!meadow(x, z, 0.33) || wayDist(x, z, 60) < 30 || wet(x, z, 10) || blocked(x, z, 6)) return -1;
    for (const rr of [8, 15]) for (let a = 0; a < 8; a++) { const qx = x + Math.cos(a * 0.785) * rr, qz = z + Math.sin(a * 0.785) * rr; if (!meadow(qx, qz, rr > 10 ? 0.354 : 0.345) || (rr < 10 && (blocked(qx, qz, 1) || wet(qx, qz, 4)))) return -1; }      // (a big pine's branches reach 6 m)
    const y = heightAt(x, z), rise = y - p[1], sl = slopeAt(x, z);
    if (rise < (strict === 2 ? 4 : 8) || sl > 0.75) return -1;
    // the way up from the track: not through water or over another track
    for (let t = 0.15; t < 0.95; t += 0.1) { const qx = p[0] + (x - p[0]) * t, qz = p[2] + (z - p[2]) * t; if (wet(qx, qz, 1) || (t > 0.3 && wayDist(qx, qz, 20) < 6)) return -1; }
    // it must stand on the brink: the ground falling away in front, and the rails in plain sight over it
    const ux = (p[0] - x) / sideOut, uz = (p[2] - z) / sideOut, drop = y - heightAt(x + ux * 30, z + uz * 30);
    // (the valley sides are steep with level ground on top: the deck stands at the rim, its back on the level and its
    //  front posts short; you can walk up any slope in this game, and the cairns show the way)
    if (drop < [8, 3, 0.3][strict] || y - heightAt(x + ux * 5.4, z + uz * 5.4) > 3.2) return -1;
    if (!strict) for (let t = 0.12; t < 0.95; t += 0.08) { if (heightAt(x + (p[0] - x) * t, z + (p[2] - z) * t) > y + 1.7 + (p[1] + 1.5 - y - 1.7) * t - 0.5) return -1; }
    return Math.min(rise, 60) + Math.min(drop, 30) - sideOut * 0.06;
  }
  function placeOverlook(o, i) {
    const [s0, s1] = o.halt ? o.span.map((d) => rail.HALTS.find((h) => h.id === o.halt).s + d) : o.s;
    let best = null;
    for (const strict of [0, 1, 2]) {                       // 0: a sharp brink with the rails in plain sight; 1: a gentler one; 2: any rise, a longer stretch
      if (best) break;
      const wide = strict === 2 ? 600 : 0;
      for (let s = Math.max(rail.SWITCH_BACK + 400, s0 - wide); s <= Math.min(rail.sA - 150, s1 + wide); s += 30) {
        const p = rail.mainAt(s), d = rail.mainDir(s);
        for (const side of [1, -1]) for (let out = 50; out <= 250 + wide * 0.14; out += 14) {
          const x = p[0] - d.z * side * out, z = p[2] + d.x * side * out, sc = deckSpot(x, z, p, out, strict);
          if (sc > 0 && (!best || sc > best.sc)) best = { sc, x, z, p, d, side, out, s };
        }
      }
    }
    if (!best) return null;
    // the deck looks back at the line: its back edge on the ground, its front out over the slope on posts
    const { x, z, p } = best, vx = p[0] - x, vz = p[2] - z, vl = Math.hypot(vx, vz), yaw = Math.atan2(vx / vl, vz / vl);
    const S = new Site();
    let y = -1e9;
    const F0 = Site.frame(x, 0, z, yaw);
    for (const lx of [-DECK_W / 2, 0, DECK_W / 2]) { const q = Site.at(F0, lx, 0, 0); y = Math.max(y, groundAt(q[0], q[2])); }
    const F = Site.frame(x, y + 0.18, z, yaw), HW = DECK_W / 2;
    const gy = (lx, lz) => { const q = Site.at(F, lx, 0, lz); return Math.min(heightAt(q[0], q[2]), groundAt(q[0], q[2])) - F.y; };
    // the deck: planks on joists, on posts that go down to the ground however far it has fallen away
    S.box(F, 0, -0.05, DECK_D / 2, DECK_W, 0.1, DECK_D, WOOD, 0, 'plank');
    for (const lz of [0.15, DECK_D / 2, DECK_D - 0.15]) S.box(F, 0, -0.2, lz, DECK_W, 0.2, 0.16, DARK);
    for (const lx of [-HW + 0.12, 0, HW - 0.12]) for (const lz of [0.15, DECK_D / 2, DECK_D - 0.15]) {
      const g = gy(lx, lz) - 0.5, h = -0.1 - g;
      S.box(F, lx, g + h / 2, lz, 0.2, h, 0.2, DARK);
      if (h > 2.2 && lz > 0.2) S.beam(F, [lx, -0.3, lz - 1.6], [lx, -0.3 - Math.min(h - 0.8, 1.6), lz], 0.12, DARK);        // a brace under the long posts
    }
    // a step up at the back, the rail round the other three sides
    S.box(F, 0, -0.14, -0.3, 2.4, 0.12, 0.6, WOOD, 0, 'plank');
    const rail3 = [[-HW, 0, -HW, DECK_D], [-HW, DECK_D, HW, DECK_D], [HW, DECK_D, HW, 0]];
    for (const [ax, az, bx, bz] of rail3) {
      const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.8);
      for (let k = 0; k <= n; k++) S.box(F, ax + (bx - ax) * k / n, 0.55, az + (bz - az) * k / n, 0.12, 1.1, 0.12, DARK);
      for (const yy of [0.35, 0.72]) S.beam(F, [ax, yy, az], [bx, yy, bz], 0.07, WOOD);
      S.beam(F, [ax, 1.1, az], [bx, 1.1, bz], 0.13, WOOD);
    }
    S.blocker(F, -HW, DECK_D / 2, 0.12, DECK_D / 2, 1.15); S.blocker(F, HW, DECK_D / 2, 0.12, DECK_D / 2, 1.15); S.blocker(F, 0, DECK_D, HW, 0.12, 1.15);
    S.walkable(F, 0, DECK_D / 2 - 0.3, HW, DECK_D / 2 + 0.3, 0);
    // benches against the side rails, facing in
    K.bench(S, F, -HW + 0.75, 1.9, Math.PI / 2); K.bench(S, F, HW - 0.75, 1.9, -Math.PI / 2);
    S.blocker(F, -HW + 0.75, 1.9, 0.3, 0.85, 0.8); S.blocker(F, HW - 0.75, 1.9, 0.3, 0.85, 0.8);
    // the telescope: a brass tube on a swivel post at the front rail, tipped down toward the line
    const tx = 1.4, tz = DECK_D - 0.75;
    S.tube(F, tx, 0, tz, 0.09, 0.06, 1.25, 0x2e2b28, 12, 'iron');
    S.tube(F, tx, 1.25, tz, 0.11, 0.11, 0.1, BRASS, 12);
    S.beam(F, [tx, 1.44, tz - 0.4], [tx, 1.33, tz + 0.45], 0.1, BRASS);
    S.beam(F, [tx, 1.33, tz + 0.45], [tx, 1.32, tz + 0.55], 0.14, 0x2e2b28);
    S.beam(F, [tx, 1.45, tz - 0.46], [tx, 1.44, tz - 0.4], 0.07, 0x2e2b28);
    S.blocker(F, tx, tz, 0.16, 0.16, 1.4);
    // the painted board on two posts at the back corner, facing the deck
    const bw = 3.0, G = Site.sub(F, -HW + bw / 2 - 0.1, 0, -0.75, 0);
    for (const lx of [-bw / 2 + 0.1, bw / 2 - 0.1]) { const g = gy(-HW + bw / 2 - 0.1 + lx, -0.75) - 0.4; S.box(G, lx, (2.75 + g) / 2, 0, 0.14, 2.75 - g, 0.14, DARK); }
    S.box(G, 0, 1.95, 0, bw - 0.2, 1.5, 0.06, 0x3a2c20);
    S.front(G, -bw / 2 + 0.14, 1.24, bw / 2 - 0.14, 2.66, 0.04, (g, W, H) => {
      g.fillStyle = K.rgb(0x2f4a36); g.fillRect(0, 0, W, H);
      g.strokeStyle = K.rgb(0xe8d9a8); g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10);
      K.paintLetters(g, o.name, W / 2, H * 0.17, W - 30, H * 0.17, K.rgb(0xf2e2a8));
      g.fillStyle = K.rgb(0xe8d9a8); g.fillRect(W * 0.2, H * 0.3, W * 0.6, 2);
      o.fact.forEach((line, k) => K.paintLetters(g, line, W / 2, H * (0.45 + k * 0.17), W - 30, H * 0.105, K.rgb(0xf4efe2), 'rgba(0,0,0,0.25)'));
    }, 1.2, 'overlook|' + o.id);
    S.blocker(G, 0, 0, bw / 2, 0.12, 2.7);
    // the finger post by the track, and cairns up to the deck
    const fpx = p[0] - best.d.z * best.side * 9, fpz = p[2] + best.d.x * best.side * 9;
    if (!blocked(fpx, fpz, 0.6) && !wet(fpx, fpz, 1)) {
      const yawP = Math.atan2(x - fpx, z - fpz), P = Site.frame(fpx, groundAt(fpx, fpz), fpz, yawP + Math.PI / 2);     // the board lies along the way to go
      S.box(P, 0, 1.1, 0, 0.13, 2.4, 0.13, DARK);
      for (const side of [0, Math.PI]) S.front(Site.sub(P, 0, 0, 0, side), -0.95, 1.75, 0.95, 2.2, 0.075, (g, W, H) => { g.fillStyle = K.rgb(0xf3ecd8); g.fillRect(0, 0, W, H); g.strokeStyle = K.rgb(0x2a211a); g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4); K.paintLetters(g, o.name.replace(' OVERLOOK', '').replace(' VIEW', '') + ' VIEW  ' + Math.round(best.out / 10) * 10 + ' m', W / 2, H / 2 + 1, W - 16, H * 0.5, K.rgb(0x1e1812), 'rgba(0,0,0,0.1)'); }, 1, 'finger|' + o.id);
      S.box(P, 0, 1.975, 0, 1.9, 0.45, 0.05, 0x3a2c20);
      S.blocker(P, 0, 0, 0.12, 0.12, 2.3);
      keepOut.push({ x: fpx, z: fpz, r: 3 });
    }
    const cairns = [];
    for (let d = 26; d < vl - 14; d += 17) {
      const t = 1 - d / vl, cx = p[0] + (x - p[0]) * t * 1 + 0, cz = p[2] + (z - p[2]) * t;      // from the deck end downwards
      if (wayDist(cx, cz, 20) < 9 || wet(cx, cz, 2) || blocked(cx, cz, 1) || slopeAt(cx, cz) > 1.1) continue;
      const C = Site.frame(cx, groundAt(cx, cz), cz, d);
      K.rockPile(S, C, 0.42, 0.75, 0x9a948a, 300 + i * 20 + cairns.length);
      S.blocker(C, 0, 0, 0.4, 0.4, 0.75);
      cairns.push([cx, cz]); keepOut.push({ x: cx, z: cz, r: 3 });
    }
    S.build(scene, env.addBlocker, env.addWalkable);
    sites.push(S);
    keepOut.push({ x, z, r: 14 });
    const scope = Site.at(F, tx, 0, tz - 0.7);
    return { id: o.id, name: o.name, x, y: F.y, z, yaw, s: best.s, side: best.side, out: best.out, rise: heightAt(x, z) - p[1], scope: { x: scope[0], z: scope[2] }, look: o.look, cairns: cairns.length };
  }
  OVERLOOKS.forEach((o, i) => { const v = placeOverlook(o, i); if (v) overlooks.push(v); });

  // ------------------------------------------------------------------ aspen groves and wildflowers: the plan
  const rng = mulberry32(271828), groves = [], flowers = [];
  for (let s = rail.SWITCH_BACK + 260; s < rail.sA - 120; s += 16 + rng() * 20) {
    const p = rail.mainAt(s), d = rail.mainDir(s), side = rng() < 0.5 ? 1 : -1, out = 34 + rng() * rng() * 240, al = (rng() - 0.5) * 60, seed = Math.floor(rng() * 1e9), gold = rng() < 0.38, r = 9 + rng() * 9;
    const x = p[0] - d.z * side * out + d.x * al, z = p[2] + d.x * side * out + d.z * al;
    if (inAny(towns, x, z, r) || inAny(keepOut, x, z, r + 2) || inAny(groves, x, z, r + 4)) continue;
    if (!meadow(x, z, 0.35) || wayDist(x, z, 60) < 26 + r * 0.4 || wet(x, z, 6)) continue;
    groves.push({ x, z, r, seed, gold, built: null });
  }
  for (const g of groves) keepOut.push({ x: g.x, z: g.z, r: g.r + 2.5 });
  for (let s = rail.SWITCH_BACK + 240; s < rail.sA - 100; s += 12 + rng() * 16) {
    const p = rail.mainAt(s), d = rail.mainDir(s), side = rng() < 0.5 ? 1 : -1, out = 12 + rng() * 70, seed = Math.floor(rng() * 1e9);
    const x = p[0] - d.z * side * out, z = p[2] + d.x * side * out;
    if (inAny(towns, x, z, 10) || inAny(groves, x, z, 4) || inAny(keepOut, x, z, 1) || !meadow(x, z, 0.36)) continue;
    flowers.push({ x, z, seed, built: null });
  }

  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _col = new THREE.Color();
  const group = new THREE.Group();
  group.name = 'ds-views';
  scene.add(group);
  const HI = {}, LO = {}, FL = {};
  const aspen = (v, gold) => { const k = v + (gold ? 'g' : ''); if (!HI[k]) { HI[k] = aspenGeometry(v + 1, gold); LO[k] = aspenGeometryLow(v + 1, gold); } return k; };
  const patch = (kind) => FL[kind] || (FL[kind] = flowerPatchGeometry(3, kind));
  let trees = 0, patches = 0;

  function buildGrove(G) {
    const r = mulberry32(G.seed), spots = [], n = Math.round(G.r * G.r * 0.085);
    for (let i = 0, t = 0; i < n && t < n * 5; t++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * G.r, x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d, sc = 0.8 + r() * 0.75, yaw = r() * 6.283, gold = r() < (G.gold ? 0.85 : 0.08), v = Math.floor(r() * 2);
      if (!meadow(x, z, 0.352) || wayDist(x, z, 40) < 24 || wet(x, z, 4) || blocked(x, z, 2.2) || slopeAt(x, z) > 1.0) continue;
      if (spots.some((q) => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < 2.2 * 2.2)) continue;
      spots.push({ x, y: Math.min(heightAt(x, z), groundAt(x, z)) - 0.12, z, sc, yaw, k: aspen(v, gold) });
      i++;
    }
    const obj = new THREE.Group();
    const by = new Map();
    for (const q of spots) { if (!by.has(q.k)) by.set(q.k, []); by.get(q.k).push(q); }
    for (const [k, qs] of by) {
      const inst = new THREE.InstancedMesh(HI[k], TREE_MAT, qs.length);
      qs.forEach((q, i) => { _q.setFromEuler(_e.set(0, q.yaw, 0)); inst.setMatrixAt(i, _m.compose(_p.set(q.x, q.y, q.z), _q, _s.set(q.sc, q.sc, q.sc))); const b = 0.86 + r() * 0.26; inst.setColorAt(i, _col.setRGB(b, b, b)); });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.receiveShadow = true; inst.matrixAutoUpdate = false;
      registerTreeLod(inst, HI[k], LO[k]);
      obj.add(inst);
    }
    trees += spots.length;
    group.add(obj);
    G.built = { obj, n: spots.length, spots };
  }
  function buildFlowers(G) {
    const r = mulberry32(G.seed), spots = [], kind0 = Math.floor(r() * 5);
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 8, x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d;
      if (!meadow(x, z, 0.36) || wayDist(x, z, 30) < 7.5 || wet(x, z, 1.5) || blocked(x, z, 1.4) || slopeAt(x, z) > 0.5) continue;
      const gx = (heightAt(x + 1.2, z) - heightAt(x - 1.2, z)) / 2.4, gz = (heightAt(x, z + 1.2) - heightAt(x, z - 1.2)) / 2.4;
      spots.push({ x, y: Math.max(heightAt(x, z), groundAt(x, z)) - 0.05 - 1.2 * Math.hypot(gx, gz) * 0.5, z, sc: 0.8 + r() * 0.6, yaw: r() * 6.283, kind: r() < 0.6 ? kind0 : 4 });
    }
    const obj = new THREE.Group(), by = new Map();
    for (const q of spots) { if (!by.has(q.kind)) by.set(q.kind, []); by.get(q.kind).push(q); }
    for (const [kind, qs] of by) {
      const inst = new THREE.InstancedMesh(patch(kind), TREE_MAT, qs.length);
      qs.forEach((q, i) => { _q.setFromEuler(_e.set(0, q.yaw, 0)); inst.setMatrixAt(i, _m.compose(_p.set(q.x, q.y, q.z), _q, _s.set(q.sc, q.sc, q.sc))); });
      inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); inst.matrixAutoUpdate = false;
      obj.add(inst);
    }
    patches += spots.length;
    group.add(obj);
    G.built = { obj, n: spots.length, spots };
  }

  const TREE_BUILD = 900, TREE_SHOW = 820, FLOWER_BUILD = 190, FLOWER_SHOW = 160;
  const pass = (list, build, B, R, viewer) => {
    let made = false;
    for (const G of list) {
      const d2 = (G.x - viewer.x) * (G.x - viewer.x) + (G.z - viewer.z) * (G.z - viewer.z);
      if (!G.built) { if (!made && d2 < B * B) { build(G); made = true; } else continue; }
      const vis = d2 < R * R;
      if (G.built.obj.visible !== vis) G.built.obj.visible = vis;
    }
  };
  return {
    overlooks, groves, flowers, keepOut, sites, group,
    update(dt, viewer) { pass(groves, buildGrove, TREE_BUILD, TREE_SHOW, viewer); pass(flowers, buildFlowers, FLOWER_BUILD, FLOWER_SHOW, viewer); },
    setNight(k) { for (const S of sites) S.setNight(k); },
    // the E prompt at a telescope: { d, label, go }
    scan(x, z) {
      let best = null;
      for (const o of overlooks) { const d = Math.hypot(o.scope.x - x, o.scope.z - z); if (d < 1.5 && (!best || d < best.d)) best = { d, label: '🔭 Press E — look through the telescope', go: () => env.toast && env.toast(o.look, 9000) }; }
      return best;
    },
    buildNow() { for (const G of groves) if (!G.built) buildGrove(G); for (const G of flowers) if (!G.built) buildFlowers(G); return this.stats(); },
    stats() { return { overlooks: overlooks.map((o) => ({ id: o.id, s: Math.round(o.s), side: o.side, out: o.out, rise: Math.round(o.rise), cairns: o.cairns })), groves: groves.length, grovesBuilt: groves.filter((g) => g.built).length, trees, flowerSpots: flowers.length, patches }; },
  };
}
