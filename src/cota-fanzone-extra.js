// cota-fanzone-extra.js — Jack's Airlines TX Speedway jet, the TX Speedway merch pop-up and the trackside pop-ups at the corners.
//
// Grok first built these on 6 Dec 2026 as plain boxes laid along the main straight's line (a 800..7200), which runs
// off into the fields past Turn 1, so most of them stood far from the track and high in the air; the parts of the
// Choco Bar stand, the trading card stall and the postcard stands were pushed after the mesh was made and never drawn.
// Rebuilt 9 Dec 2026: the team shops, Brick Blocks, Choco Bar and the postcards went to the Turn 15 Fan Village
// (cota-turn15.js) with the TX Speedway merch pop-up (it stood inside the fan zone's Turbo Attacks store), the jet stands on the lawn in front of it, and each corner pop-up is a tent 75 m outside its own
// corner (placed by distance along the lap, cotalayout.js lapPoint), on the ground, facing the track.
import * as THREE from 'three';
import { lapPoint } from './cotalayout.js';
import { heightAt } from './world.js';
import { sign } from './terminal.js';
import { buildJetliner } from './gfx/airliner.js';
import { siteXY, person, SKIN, poleSign, tent } from './cotafans.js';
import { TEAMS } from './cotarace.js';

const COTA_LIVERY = { id: 'cota-jack', name: 'Jack Air TX Speedway', body: 0xc8102e, belly: 0xf2f2f2, cheat: 0xf2c300, tail: 0xc8102e, label: 'TX Speedway', emblem: '★', fg: '#ffffff' };

// a frame beside the lap: front at lap s, `lat` across (negative = outside a left-hand corner), x running away from the track
function besideLap(root, s, lat) {
  const p = lapPoint(s, lat), side = lat < 0 ? -1 : 1, dx = p.nx * side, dz = p.nz * side;
  let gy = -Infinity; for (const [a, b] of [[0, -6], [0, 6], [9, -6], [9, 6], [4, 0]]) gy = Math.max(gy, heightAt(p.x + dx * a + p.tx * b, p.z + dz * a + p.tz * b));
  return siteXY(root, p.x, gy - 0.02, p.z, Math.atan2(-dz, dx));
}

export function buildExtraFanZones(root, ctx) {
  const group = new THREE.Group(); root.add(group);
  const amen = [], sites = [];
  const toastAt = (S, x, z, r, kind, label, msg) => { const [wx, wz] = S.W(x, z); amen.push({ x: wx, z: wz, r, kind, label, use: (c) => c.toast(msg(), 4000) }); };

  // ---- the corner pop-ups: a tent, a sticker table, a rack of driver postcards ----
  const cards = TEAMS.flatMap((t) => t.drivers.map(([name, , num]) => ({ name, num, team: t.name })));
  const popups = [
    { s: 600, lat: -75, name: 'TURN 1 POP-UP', color: 0x1b9be0, extra: 'cards' },
    { s: 1700, lat: -75, name: 'ESSES POP-UP', color: 0xd4141e },
    { s: 5600, lat: 75, name: 'BACK STRAIGHT POP-UP', color: 0x0b2a6b },
  ];
  popups.forEach((p, i) => {
    const S = besideLap(group, p.s, p.lat); sites.push(S);
    const hex = '#' + p.color.toString(16).padStart(6, '0');
    tent(S, 10, 7, 0xf4f4f4, p.color);
    sign(S.group, p.name, hex, '#ffffff', 6, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(1.0, 0.95, 4.5, p.color, 1.6, 0.475, -2); S.box(1.1, 0.05, 4.6, 0xf4f4f4, 1.6, 0.97, -2); S.block(1.6, -2, 0.55, 2.3, 1.0);
    for (let k = 0; k < 10; k++) S.box(0.14, 0.012, 0.14, [0xd4141e, 0xf2c300, 0x1b9be0, 0x2e7d46, 0xf4f4f4][k % 5], 1.45, 1.0, -3.8 + k * 0.4);   // stickers
    S.box(0.1, 1.8, 2.4, 0xf4f4f4, 5.4, 0.95, 2.4);                                                          // the postcard rack
    TEAMS.forEach((t, k) => S.box(0.04, 0.3, 0.2, t.c[0], 5.32, 0.5 + Math.floor(k / 4) * 0.4, 1.6 + (k % 4) * 0.55));
    S.block(5.4, 2.4, 0.1, 1.2, 1.9);
    person(S, { shirt: p.color, pants: 0x232a3a, skin: SKIN[i % 4], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 2.7, -2, -Math.PI / 2, 0.64);
    let n = i * 7;
    toastAt(S, 0.4, -2, 2.2, 'popsticker', '🏷️ Press E — take a free sticker', () => `🏷️ A ${p.name.toLowerCase().replace(' pop-up', '')} sticker for your backpack.`);
    toastAt(S, 4.4, 2.4, 1.6, 'poppostcard', '💌 Press E — take a free driver postcard', () => { const c = cards[n++ % cards.length]; return `💌 A postcard of ${c.name}, no. ${c.num} for ${c.team}.`; });
    if (p.extra === 'cards') {                                                                               // Turbo Attacks: a stall beside the Turn 1 tent
      const T = besideLap(group, p.s + 14, p.lat); sites.push(T);
      tent(T, 7, 5, 0x1c3d82, 0xf2c300);
      sign(T.group, 'TURBO ATTACKS', '#1c3d82', '#f2c300', 4.6, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
      T.box(0.9, 0.95, 4.2, 0x1c3d82, 1.4, 0.475, 0); T.box(1.0, 0.05, 4.3, 0xf4f4f4, 1.4, 0.97, 0); T.block(1.4, 0, 0.5, 2.15, 1.0);
      for (let k = 0; k < 8; k++) T.box(0.12, 0.02, 0.17, [0xf2c300, 0xd4141e, 0x1b9be0, 0x2e7d46][k % 4], 1.3, 1.005, -1.6 + k * 0.45);   // card packs
      person(T, { shirt: 0x1c3d82, pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 2.5, 0, -Math.PI / 2, 0.64);
      toastAt(T, 0.3, 0, 2.2, 'popcards', '🃏 Press E — Turbo Attacks', () => '🃏 Packs are sold at the Turbo Attacks stores in the fan zone and trackside. Collect them all!');
    }
  });

  // ---- Jack's Airlines: the TX Speedway-liveried jet on the lawn in front of the Turn 15 Fan Village, with its booth ----
  {
    const S = besideLap(group, 7095, -58); sites.push(S);
    const jet = buildJetliner({ L: 22, R: 1.15, span: 20, engines: 2, engR: 0.65 }, COTA_LIVERY);
    jet.scale.setScalar(0.55);
    const [jx, jz] = S.W(3, -12); jet.position.set(jx, S.gy + 0.02, jz); jet.rotation.y = S.ry; group.add(jet);
    S.block(3, -12, 1.4, 6.2, 3.0); S.block(3, -12, 5.6, 1.0, 2.0);
    tent(S, 8, 6, 0xf4f4f4, 0xc8102e);
    sign(S.group, "JACK'S AIRLINES", '#c8102e', '#ffffff', 5.2, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(0.9, 0.95, 4, 0xf4f4f4, 1.6, 0.475, 0); S.box(1.0, 0.05, 4.1, 0xc8102e, 1.6, 0.97, 0); S.block(1.6, 0, 0.5, 2.05, 1.0);
    person(S, { shirt: 0x1b2a4a, pants: 0x1b2a4a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x17181b, hatStyle: 'pilot', hatColor: 0x1b2a4a }, 2.6, 0, -Math.PI / 2, 0.64);
    poleSign(S, 'JACK AIR  ·  TX Speedway LIVERY', '#ffffff', '#c8102e', 4.4, 0.45, -0.8, -12, 1.8);
    toastAt(S, 0.4, 0, 2.2, 'jackair', "✈️ Press E — Jack's Airlines", () => "✈️ Jack's Airlines flies race fans to Austin. Book a seat at any big airport's desk!");
  }

  for (const S of sites) S.finish();
  return { group, spots: [], amenities: amen, near: (px, pz) => amen.filter((a) => Math.hypot(a.x - px, a.z - pz) < 60) };
}
