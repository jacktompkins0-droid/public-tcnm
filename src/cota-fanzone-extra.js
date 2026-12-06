// cota-fanzone-extra.js — extra fan zones, pop-up shops, and Jack's Airlines booth
// with a special COTA livery jet replica. Free activities and visit-here incentives.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { buildJetliner } from './gfx/airliner.js';
import { buildStore, COTA_AUTOGRAPHS } from './shop.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const YAW = yawAlong();

// COTA special livery for the replica jet
const COTA_LIVERY = {
  id: 'cota-jack', name: 'Jack Air COTA', body: 0xc8102e, belly: 0xf2f2f2, cheat: 0xf2c300, tail: 0xc8102e,
  label: 'COTA', emblem: '★', fg: '#ffffff'
};

export function buildExtraFanZones(root, ctx) {
  const group = new THREE.Group();
  root.add(group);
  const parts = [], lights = [];
  const put = (a, n, w, h, d, color, y0 = null) => {
    const [x, z] = A(a, n);
    const y = (y0 ?? trackY(a)) + h / 2;
    parts.push({ geo: B(w, h, d), color, x, y, z, ry: YAW });
  };

  // ---- JACK'S AIRLINES BOOTH + COTA JET REPLICA ----
  {
    const a = 220, n = -280; // near the main fan zone but distinct
    const y = trackY(a);
    // booth
    put(a, n, 12, 3.2, 8, 0xc8102e, y);
    put(a, n, 12.4, 0.15, 8.4, 0xf2c300, y + 3.2);
    const [bx, bz] = A(a, n + 4.2);
    sign(group, "JACK'S AIRLINES", '#ffffff', '#c8102e', 10, 0.8, bx, y + 2.6, bz, YAW, { lit: true });
    sign(group, 'COTA SPECIAL LIVERY', '#f2c300', '#1a1a1a', 8, 0.5, bx, y + 1.6, bz, YAW, { lit: true });
    // free ticket desk
    put(a - 4, n + 1, 2.2, 0.9, 1.2, 0xf4f4f4, y + 0.45);
    sign(group, 'FREE COTA FLIGHT INFO', '#ffffff', '#00305f', 4, 0.4, bx - 4, y + 1.4, bz, YAW, { lit: true });
    // the jet replica (static display)
    const jetSpec = { L: 22, R: 1.15, span: 20, engines: 2, engR: 0.65 };
    const jet = buildJetliner(jetSpec, COTA_LIVERY, true);
    jet.scale.setScalar(0.55);
    const [jx, jz] = A(a + 18, n);
    jet.position.set(jx, y + 0.2, jz);
    jet.rotation.y = YAW + Math.PI / 2;
    group.add(jet);
    const [jx2, jz2] = A(a + 18, n - 3);
    sign(group, 'JACK AIR · COTA LIVERY', '#ffffff', '#c8102e', 8, 0.5, jx2, y + 2.8, jz2, YAW, { lit: true });
  }

  // ---- POP-UP FAN ZONES around the track ----
  // exact duplicate of the main fan zone row (same shops/activities layout)
  {
    const baseA = 1200, baseN = -40;
    const y = trackY(baseA);
    // LEGO-style
    put(baseA, baseN, 14, 3.2, 8, 0xf2efe6, y);
    const [x1, z1] = A(baseA, baseN + 4.2);
    sign(group, 'LEGO STORE', '#ffffff', '#d01012', 8, 0.6, x1, y + 2.6, z1, YAW, { lit: true });
    // COTA Official
    put(baseA + 16, baseN, 14, 3.2, 8, 0x1a1a1a, y);
    const [x2, z2] = A(baseA + 16, baseN + 4.2);
    sign(group, 'COTA OFFICIAL', '#ffffff', '#c8102e', 8, 0.6, x2, y + 2.6, z2, YAW, { lit: true });
    // Sim Centre
    put(baseA + 32, baseN, 14, 3.2, 8, 0x2a2d33, y);
    const [x3, z3] = A(baseA + 32, baseN + 4.2);
    sign(group, 'F1 SIM CENTRE', '#ffffff', '#f2c300', 8, 0.5, x3, y + 2.6, z3, YAW, { lit: true });
  }

  const popups = [
    { a: 800, n: -40, name: 'TURN 1 POP-UP', color: 0x1b9be0 },
    { a: 2400, n: 60, name: 'ESSES VISIT', color: 0xd4141e },
    { a: 5200, n: -30, name: 'BACK STRAIGHT POP-UP', color: 0x0b2a6b },
    { a: 7200, n: 40, name: 'TURN 15 STOP', color: 0x2e7d46 },
  ];
  for (const p of popups) {
    const y = trackY(p.a);
    put(p.a, p.n, 10, 0.08, 8, 0xe8e8e0, y);
    put(p.a, p.n, 10.2, 2.4, 0.12, p.color, y + 1.2);
    put(p.a, p.n + 3.8, 8, 0.06, 0.8, p.color, y + 2.5);
    const [x, z] = A(p.a, p.n + 4.2);
    sign(group, p.name, '#ffffff', '#' + p.color.toString(16).padStart(6, '0'), 7, 0.55, x, y + 2.2, z, YAW, { lit: true });
    // free stuff incentive
    put(p.a - 3, p.n + 1, 1.8, 0.7, 1.0, 0xf2c300, y + 0.35);
    sign(group, 'FREE STICKER', '#1a1a1a', '#f2c300', 3, 0.3, x - 3, y + 1.3, z, YAW, { lit: true });
  }

  // ---- EXTRA SHOPS / ACTIVITIES ----
  {
    const a = 340, n = -260;
    const y = trackY(a);
    put(a, n, 14, 3.0, 10, 0x2a2d33, y);
    const [x, z] = A(a, n + 5.2);
    sign(group, 'COTA MERCH POP-UP', '#ffffff', '#c8102e', 9, 0.6, x, y + 2.4, z, YAW, { lit: true });
    sign(group, 'VISIT THE MAIN FAN ZONE', '#f2c300', '#1a1a1a', 7, 0.4, x, y + 1.6, z, YAW, { lit: true });
  }

  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));


  // ---- DRIVER POSTCARDS (collectible, free) ----
  const POSTCARDS = TEAMS.flatMap((t) => t.drivers.map(([name, code, num]) => ({
    id: 'postcard_' + code.toLowerCase(),
    name: name + ' Postcard',
    team: t.name,
    num,
    color: t.c[0],
  })));
  // place postcard stands at pop-ups
  popups.forEach((p, i) => {
    const y = trackY(p.a);
    put(p.a + 4, p.n, 1.6, 0.9, 0.08, 0xf4f4f4, y + 0.5);
    const [x, z] = A(p.a + 4, p.n + 1.5);
    sign(group, 'FREE POSTCARD', '#1a1a1a', '#ffffff', 3.2, 0.35, x, y + 1.6, z, YAW, { lit: true });
  });

  // ---- KITKAT POP-UP + KITKAT F1 CAR ----
  {
    const a = 480, n = -200;
    const y = trackY(a);
    // KitKat booth (red/white)
    put(a, n, 10, 3.0, 7, 0xd40000, y);
    put(a, n, 10.4, 0.12, 7.4, 0xffffff, y + 3.0);
    const [kx, kz] = A(a, n + 3.8);
    sign(group, 'KITKAT', '#ffffff', '#d40000', 8, 0.7, kx, y + 2.4, kz, YAW, { lit: true });
    sign(group, 'HAVE A BREAK', '#d40000', '#ffffff', 6, 0.4, kx, y + 1.6, kz, YAW, { lit: true });
    // KitKat F1 car (red with white accents)
    const kitcar = buildF1Car({ team: 'Ferrari', number: 16, wheels: true, base: 0xd40000, accent: 0xffffff, helmet: 0xd40000 });
    const [cx, cz] = A(a + 14, n);
    kitcar.position.set(cx, y + 0.15, cz);
    kitcar.rotation.y = YAW;
    group.add(kitcar);
    const [sx, sz] = A(a + 14, n - 2.5);
    sign(group, 'KITKAT F1 CAR', '#ffffff', '#d40000', 6, 0.45, sx, y + 2.2, sz, YAW, { lit: true });
    // free KitKat bar stand
    put(a - 3, n + 1, 1.4, 0.6, 0.8, 0xd40000, y + 0.3);
    sign(group, 'FREE KITKAT', '#ffffff', '#d40000', 3, 0.3, kx - 3, y + 1.2, kz, YAW, { lit: true });
  }

  // ---- MORE TRADING CARD POP-UPS ----
  {
    const a = 600, n = -50;
    const y = trackY(a);
    put(a, n, 8, 2.6, 6, 0x1c3d82, y);
    const [x, z] = A(a, n + 3.2);
    sign(group, 'TURBO ATTACKS', '#ffffff', '#1c3d82', 7, 0.5, x, y + 2.0, z, YAW, { lit: true });
    sign(group, 'MORE CARDS HERE', '#f2c300', '#1a1a1a', 5, 0.35, x, y + 1.4, z, YAW, { lit: true });
  }

  return { group, spots: [] };
}
