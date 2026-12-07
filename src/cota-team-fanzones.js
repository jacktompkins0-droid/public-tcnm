// cota-team-fanzones.js — Charles Leclerc cafe + Mercedes, Cadillac, and Haas fan zones
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { buildStore, TEAM_COWBOY_HATS } from './shop.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const YAW = yawAlong();

export function buildTeamFanZones(root, ctx) {
  const group = new THREE.Group();
  root.add(group);
  const parts = [];
  const put = (a, n, w, h, d, color, y0 = null) => {
    const [x, z] = A(a, n);
    const y = (y0 ?? trackY(a)) + h / 2;
    parts.push({ geo: B(w, h, d), color, x, y, z, ry: YAW });
  };

  // ---- CHARLES LECLERC CAFE ----
  {
    const a = 1800, n = -80;
    const y = trackY(a);
    // cafe building (Ferrari red)
    put(a, n, 16, 3.4, 12, 0xdc0000, y);
    put(a, n, 16.4, 0.2, 12.4, 0xf4f4f4, y + 3.4);
    const [x, z] = A(a, n + 6.2);
    sign(group, 'LECLERC CAFE', '#ffffff', '#dc0000', 10, 0.8, x, y + 2.8, z, YAW, { lit: true });
    sign(group, 'CHARLES LECLERC', '#f4f4f4', '#1a1a1a', 8, 0.5, x, y + 1.8, z, YAW, { lit: true });
    // outdoor seating
    for (let k = 0; k < 4; k++) {
      put(a - 5 + k * 3, n + 8, 1.4, 0.7, 1.4, 0x3a2a1a, y + 0.35);
      put(a - 5 + k * 3, n + 9.5, 1.8, 0.08, 1.0, 0xf4f4f4, y + 0.75);
    }
    // Ferrari car display
    const fer = TEAMS.find(t => t.name === 'Ferrari');
    const car = buildF1Car({ team: 'Ferrari', number: 16, wheels: true, base: fer.c[0], accent: fer.c[1] });
    const [cx, cz] = A(a + 12, n);
    car.position.set(cx, y + 0.2, cz);
    car.rotation.y = YAW;
    group.add(car);
    const [sx, sz] = A(a + 12, n - 2.5);
    sign(group, '#16 LECLERC', '#ffffff', '#dc0000', 5, 0.4, sx, y + 1.8, sz, YAW, { lit: true });
  }

  // ---- MERCEDES FAN ZONE ----
  {
    const a = 2000, n = -50;
    const y = trackY(a);
    const merc = TEAMS.find(t => t.name === 'Mercedes');
    put(a, n, 18, 3.6, 10, merc.c[0], y);
    put(a, n, 18.4, 0.15, 10.4, merc.c[1], y + 3.6);
    const [x, z] = A(a, n + 5.2);
    sign(group, 'MERCEDES FAN ZONE', '#ffffff', '#00a19b', 11, 0.7, x, y + 2.8, z, YAW, { lit: true });
    // team cars
    for (let k = 0; k < 2; k++) {
      const car = buildF1Car({ team: 'Mercedes', number: merc.drivers[k][2], wheels: true, base: merc.c[0], accent: merc.c[1] });
      const [cx, cz] = A(a + 8 + k * 6, n - 4);
      car.position.set(cx, y + 0.2, cz);
      car.rotation.y = YAW;
      group.add(car);
    }
    // merch wall
    for (let k = 0; k < 5; k++) put(a - 6 + k * 2.5, n + 3, 1.2, 1.6, 0.08, k % 2 ? merc.c[0] : merc.c[1], y + 0.8);
  }

  // ---- CADILLAC FAN ZONE ----
  {
    const a = 2200, n = -70;
    const y = trackY(a);
    const cad = TEAMS.find(t => t.name === 'Cadillac');
    put(a, n, 16, 3.4, 10, cad.c[0], y);
    put(a, n, 16.4, 0.15, 10.4, cad.c[1], y + 3.4);
    const [x, z] = A(a, n + 5.2);
    sign(group, 'CADILLAC FAN ZONE', '#ffffff', '#17181b', 10, 0.7, x, y + 2.6, z, YAW, { lit: true });
    const car = buildF1Car({ team: 'Cadillac', number: 11, wheels: true, base: cad.c[0], accent: cad.c[1] });
    const [cx, cz] = A(a + 10, n);
    car.position.set(cx, y + 0.2, cz);
    car.rotation.y = YAW;
    group.add(car);
    sign(group, 'CADILLAC', '#f2f2f2', '#17181b', 6, 0.4, cx, y + 1.6, cz - 2, YAW, { lit: true });
  }

  // ---- HAAS FAN ZONE ----
  {
    const a = 2400, n = -40;
    const y = trackY(a);
    const haas = TEAMS.find(t => t.name === 'Haas');
    put(a, n, 16, 3.4, 10, haas.c[0], y);
    put(a, n, 16.4, 0.15, 10.4, haas.c[1], y + 3.4);
    const [x, z] = A(a, n + 5.2);
    sign(group, 'HAAS FAN ZONE', '#e6002b', '#f2f2f2', 10, 0.7, x, y + 2.6, z, YAW, { lit: true });
    const car = buildF1Car({ team: 'Haas', number: 31, wheels: true, base: haas.c[0], accent: haas.c[1] });
    const [cx, cz] = A(a + 10, n);
    car.position.set(cx, y + 0.2, cz);
    car.rotation.y = YAW;
    group.add(car);
    // Haas red accent wall
    put(a - 4, n + 2, 8, 2.2, 0.1, haas.c[1], y + 1.1);
  }


  // ---- TEAM COWBOY HATS STORE ----
  {
    const a = 2600, n = -60;
    const y = trackY(a);
    put(a, n, 14, 3.2, 9, 0x8a5a32, y);
    put(a, n, 14.4, 0.15, 9.4, 0xc8102e, y + 3.2);
    const [x, z] = A(a, n + 4.8);
    sign(group, 'TEAM COWBOY HATS', '#ffffff', '#8a5a32', 10, 0.7, x, y + 2.6, z, YAW, { lit: true });
    sign(group, 'EVERY TEAM', '#f2c300', '#1a1a1a', 6, 0.4, x, y + 1.7, z, YAW, { lit: true });
    // hat displays on the front
    const hatColors = [0xdc0000, 0xc8ccd0, 0x1e2a5a, 0xff8000, 0xf2f2f2];
    for (let k = 0; k < 5; k++) {
      put(a - 5 + k * 2.2, n + 3, 0.9, 0.35, 0.9, hatColors[k], y + 1.4);
    }
  }

  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  return { group };
}
