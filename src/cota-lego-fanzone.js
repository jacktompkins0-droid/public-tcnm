// cota-lego-fanzone.js — special LEGO fan zone with lots of LEGO, F1 cars, and a custom LEGO badge designer
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const YAW = yawAlong();

export function buildLegoFanZone(root, ctx) {
  const group = new THREE.Group();
  root.add(group);
  const parts = [];
  const put = (a, n, w, h, d, color, y0 = null) => {
    const [x, z] = A(a, n);
    const y = (y0 ?? trackY(a)) + h / 2;
    parts.push({ geo: B(w, h, d), color, x, y, z, ry: YAW });
  };

  // main LEGO fan zone area
  const baseA = 1600, baseN = -60;
  const y0 = trackY(baseA);

  // big LEGO arch entrance
  put(baseA, baseN, 18, 5.5, 2, 0xffd500, y0);
  put(baseA, baseN, 2, 5.5, 8, 0xd01012, y0);
  put(baseA + 16, baseN, 2, 5.5, 8, 0xd01012, y0);
  const [ax, az] = A(baseA + 8, baseN + 4.5);
  sign(group, 'LEGO FAN ZONE', '#ffffff', '#d01012', 12, 1.0, ax, y0 + 4.2, az, YAW, { lit: true });

  // lots of LEGO brick displays and F1 cars
  const legoColors = [0xd01012, 0xffd500, 0x0055bf, 0x237841, 0xf4f4f4, 0xff8000];
  for (let k = 0; k < 8; k++) {
    const a = baseA + 10 + k * 8;
    const n = baseN - 12 - (k % 2) * 6;
    const y = trackY(a);
    // LEGO brick stack
    for (let b = 0; b < 4; b++) {
      put(a, n, 1.8, 0.4, 1.2, legoColors[(k + b) % legoColors.length], y + b * 0.4);
    }
    // small F1 car display next to it
    if (k % 2 === 0) {
      const team = TEAMS[k % TEAMS.length];
      const car = buildF1Car({ team: team.name, number: 1 + k, wheels: true, base: team.c[0], accent: team.c[1] });
      const [cx, cz] = A(a + 3, n);
      car.position.set(cx, y + 0.2, cz);
      car.rotation.y = YAW;
      car.scale.setScalar(0.7);
      group.add(car);
    }
  }

  // big LEGO F1 car display (life-size brick style)
  {
    const a = baseA + 40, n = baseN - 8;
    const y = trackY(a);
    // brick-built F1 car silhouette
    put(a, n, 6, 0.6, 2.2, 0xff8000, y);
    put(a, n + 1.5, 1.2, 0.5, 1.0, 0x17181b, y + 0.6);
    put(a - 2.5, n, 0.8, 0.4, 0.8, 0x17181b, y + 0.3);
    put(a + 2.5, n, 0.8, 0.4, 0.8, 0x17181b, y + 0.3);
    const [sx, sz] = A(a, n - 2.5);
    sign(group, 'LEGO F1 CAR', '#ffffff', '#ff8000', 6, 0.5, sx, y + 1.8, sz, YAW, { lit: true });
  }

  // ---- CUSTOM LEGO BADGE DESIGNER ----
  {
    const a = baseA + 55, n = baseN - 5;
    const y = trackY(a);
    // designer booth
    put(a, n, 10, 3.2, 7, 0xffd500, y);
    put(a, n, 10.4, 0.15, 7.4, 0xd01012, y + 3.2);
    const [bx, bz] = A(a, n + 3.8);
    sign(group, 'LEGO BADGE DESIGNER', '#ffffff', '#d01012', 9, 0.7, bx, y + 2.6, bz, YAW, { lit: true });
    sign(group, 'MAKE YOUR OWN', '#d01012', '#ffd500', 6, 0.4, bx, y + 1.7, bz, YAW, { lit: true });
    // design table
    put(a - 2, n + 1, 3, 0.7, 2, 0xf4f4f4, y + 0.35);
    // sample badges on wall
    for (let k = 0; k < 4; k++) {
      put(a + 3, n - 2 + k * 1.2, 0.8, 0.8, 0.06, legoColors[k], y + 1.2);
    }
  }

  // more LEGO sets display wall
  {
    const a = baseA + 25, n = baseN + 8;
    const y = trackY(a);
    put(a, n, 16, 0.1, 4, 0xe6e1d6, y);
    for (let k = 0; k < 6; k++) {
      put(a - 6 + k * 2.2, n, 1.4, 1.8, 0.4, legoColors[k % legoColors.length], y + 0.9);
    }
    const [sx, sz] = A(a, n + 2.5);
    sign(group, 'LEGO F1 SETS', '#ffffff', '#d01012', 7, 0.5, sx, y + 2.2, sz, YAW, { lit: true });
  }

  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  return { group };
}
