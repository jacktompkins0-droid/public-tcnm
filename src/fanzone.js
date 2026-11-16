// fanzone.js — a team fan zone that fits any paved rectangle in a city: the team's show car on a round
// stand, a gate with the team name on two sides, a big screen, the team shop (where the player gets the
// team's race helmet and suit), a team stand, winners' steps, flags, pennants and a few fans.
// The teams are the game's own (cotarace.js TEAMS). Used in downtown Austin; Houston's (houstoncity.js)
// was built first and is laid out the same way.
import * as THREE from 'three';
import { buildF1Car } from './gfx/f1car.js';
import { makeRig, dressRig } from './gfx/human.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, meshHeightAt, addBlocker, addWalkable } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function wordsSign(text, bg, fg, w, h, x, y, z, yaw, lit = false) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  let size = Math.round(c.height * 0.62); g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`;
  while (g.measureText(text).width > c.width * 0.9 && size > 10) { size -= 4; g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = yaw;
  return m;
}
const css = (c) => '#' + c.toString(16).padStart(6, '0');

// o: { x0, z0, x1, z1, name, team: { c: [base, accent], style, helmet }, number, city, suit, helmet, lift }
export function buildFanZone(scene, o) {
  const group = new THREE.Group(); scene.add(group);
  const { x0, z0, x1, z1 } = o, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const [BASE, ACC] = o.team.c;
  const gy = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z)) + (o.lift || 0);
  const fy = gy(cx, cz) + 0.1;
  const parts = [], P = (geo, color, x, y, z, ry = 0) => parts.push({ geo, color, x, y, z, ry });
  const light = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 150;
  // the show car
  const car = buildF1Car({ base: BASE, accent: ACC, style: o.team.style, helmet: o.team.helmet, number: o.number ?? 16, wheels: 0xe8322b });
  car.position.set(cx, fy + 0.55, cz); car.rotation.y = -0.7; group.add(car);
  P(new THREE.CylinderGeometry(4.3, 4.5, 0.55, 40), 0x24272b, cx, fy + 0.27, cz); P(new THREE.CylinderGeometry(4.34, 4.34, 0.08, 40), BASE, cx, fy + 0.5, cz);
  addBlocker(cx, cz, 0, 3.4, 3.4, fy + 1.6);
  // gates on the two long sides
  for (const [gz, yaw] of [[z0 + 1.2, Math.PI], [z1 - 1.2, 0]]) {
    for (const s of [-1, 1]) { P(B(1.0, 7, 1.0), BASE, cx + s * 8, fy + 3.5, gz); addBlocker(cx + s * 8, gz, 0, 0.7, 0.7, fy + 7); }
    P(B(17, 1.9, 0.8), ACC, cx, fy + 7.4, gz);
    group.add(wordsSign(o.name, css(BASE), light(BASE) ? '#111111' : '#ffffff', 13.5, 1.5, cx, fy + 7.4, gz + (yaw ? -0.42 : 0.42), yaw, false));
  }
  // big screen (west end), team shop (east end, north), team stand (east end, south), winners' steps
  P(B(0.5, 5.6, 11), 0x16181c, x0 + 3, fy + 4.3, cz); for (const dz of [-4.4, 4.4]) P(B(0.5, 3, 0.5), 0x2c2f33, x0 + 3, fy + 1.5, cz + dz);
  group.add(wordsSign(`${o.name} · ${o.city}`, '#101216', '#f2f2f2', 10.2, 4.8, x0 + 3.28, fy + 4.3, cz, Math.PI / 2, true));
  addBlocker(x0 + 3, cz, 0, 0.6, 5.6, fy + 7.2);
  const sx = x1 - 6.5, sz = cz - 8.5;
  P(B(8, 3, 6), BASE, sx, fy + 1.5, sz); P(new THREE.ConeGeometry(5.9, 2.4, 4), 0xf2f2f2, sx, fy + 4.2, sz, Math.PI / 4); P(B(7.2, 1.0, 0.5), 0xf4f4f4, sx, fy + 0.5, sz + 3.3);
  group.add(wordsSign('TEAM SHOP', '#f2f2f2', css(BASE), 5.4, 0.66, sx, fy + 2.6, sz + 3.06, 0, false));
  addBlocker(sx, sz, 0, 4.1, 3.1, fy + 3); addWalkable(sx, sz, 0, 4.1, 3.1, fy + 3);             // solid, with a roof you can stand on
  P(B(6.4, 2.8, 3.6), ACC, x1 - 6.5, fy + 1.4, cz + 9); P(B(6.8, 0.3, 4.2), BASE, x1 - 6.5, fy + 3.0, cz + 9); P(B(6, 1.0, 0.4), 0xf4f4f4, x1 - 6.5, fy + 0.5, cz + 6.9);
  addBlocker(x1 - 6.5, cz + 9, 0, 3.3, 2.0, fy + 3); addWalkable(x1 - 6.5, cz + 9, 0, 3.4, 2.1, fy + 3.15);
  for (const [dx, h, c] of [[0, 1.0, 0xf2c12e], [-2.2, 0.7, 0xc9cdd2], [2.2, 0.45, 0xb9773a]]) { P(B(2.1, h, 2.0), c, x0 + 13 + dx, fy + h / 2, z1 - 5.5); addWalkable(x0 + 13 + dx, z1 - 5.5, 0, 1.05, 1.0, fy + h); }
  for (let k = 0; k < 8; k++) { const x = x0 + 5 + k * (x1 - x0 - 10) / 7; for (const z of [z0 + 2.4, z1 - 2.4]) { if (Math.abs(x - cx) < 9.5) continue; P(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), 0xdddddd, x, fy + 3, z); P(B(1.4, 2.0, 0.05), k % 2 ? BASE : ACC, x + 0.75, fy + 4.9, z); } }
  for (let k = 0; k < 22; k++) { const t = k / 21, x = x0 + 7 + t * (x1 - x0 - 14); for (const s of [-1, 1]) P(B(0.5, 0.5, 0.03), (k + (s > 0 ? 1 : 0)) % 2 ? BASE : 0xf2f2f2, x, fy + 6.2 - Math.sin(t * Math.PI) * 1.3, cz + s * 3.2); }
  // fans
  const looks = [[BASE, 0x2b2b30], [0xf2f2f2, 0x35415c], [ACC, 0x1d1d1d], [BASE, 0x35415c], [0x2563c9, 0x2b2b30], [BASE, 0x5b4632]];
  const spots = [[cx + 6.5, cz + 1.5], [cx - 6, cz - 2.5], [cx + 1.5, cz + 6.6], [sx - 0.8, sz + 4.6], [sx + 1.4, sz + 4.7], [x0 + 9, cz + 2]];
  spots.forEach(([x, z], i) => {
    const rig = makeRig(); dressRig(rig, { shirt: looks[i][0], pants: looks[i][1], skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][i % 4], shoes: 0x2b2b30, hatStyle: i % 3 ? 'none' : 'cap', hatColor: BASE, hair: [0x1a1a1e, 0x6b3a1e, 0xd8b36a][i % 3] });
    const h = new THREE.Group(); rig.root.scale.setScalar(0.62 + (i % 4) * 0.02); h.add(rig.root);
    const tgt = i < 3 ? [cx, cz] : i < 5 ? [sx, sz] : [x0 + 3, cz];
    h.position.set(x, gy(x, z) + 0.1, z); h.rotation.y = Math.atan2(tgt[0] - x, tgt[1] - z);
    h.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    group.add(h);
  });
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  return {
    group, center: { x: cx, z: cz },
    shop: { x: sx, z: sz + 4.3, suit: o.suit ?? BASE, trim: o.helmet ?? ACC, team: o.name },
    showCar: { x: cx, z: cz },
    place: { name: `${o.name[0]}${o.name.slice(1).toLowerCase()} Fan Zone`, x: cx, z: z1 - 3, kind: 'town' },
  };
}
