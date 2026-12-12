// lamy.js — Lamy, New Mexico: a small adobe-coloured depot beside the main line in the high desert, with
// a platform, a water tank and lamps, and behind it an old passenger car on its own piece of track,
// fitted out as a place to stay: a deck with steps, chairs, a fire ring, lights on a string. Walk up to
// the car and press E to sleep in it. (The game's own design; no company names.)
// Built with the old-west kit (gfx/oldwest.js) in the depot's own frame: +z is toward the track.
import * as THREE from 'three';
import * as K from './gfx/oldwest.js';
import { Site } from './gfx/oldwest.js';
import { buildWoodCoach } from './woodcoach.js';
import { mergeParts, PART_MAT } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function buildLamy(scene, table, env) {
  const { heightAt, addBlocker, addWalkable } = env;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  const s = table.closestS(450, -257);
  table.posAt(s, _a); table.posAt(s + 2, _b);
  const dx = (_b.x - _a.x) / 2, dz = (_b.z - _a.z) / 2, railY = _a.y;
  const SIDE = 1, nx = dz * SIDE, nz = -dx * SIDE;               // out from the track, to the depot's side
  const W = (along, out) => [_a.x + dx * along + nx * out, _a.z + dz * along + nz * out];
  const yaw = Math.atan2(-nx, -nz);                              // the depot faces the track
  const [gx, gz] = W(0, 17), G = heightAt(gx, gz);   // (the siding runs 6 m out from the main; the platform stands beside the siding)
  const top = Math.max(0.35, railY - G + 0.28);                  // platform top: a step below the car floor, level with the rail head and a bit

  const S = new Site();
  const F = Site.frame(gx, G, gz, yaw);                          // depot centre, 12 m out
  K.depot(S, F, { len: 22, d: 7, centre: true, name: 'LAMY', pal: { body: 0xd8b98c, trim: 0x7a4a34, accent: 0x9c3f2a }, seed: 77 });
  K.platform(S, Site.sub(F, 0, 0, 6.4), 46, 4.6, { h: top });   // between the depot and the rails
  for (const x of [-18, -6, 6, 18]) K.lampPost(S, Site.sub(F, 0, top, 0), x, 7.9);
  K.waterTank(S, Site.sub(F, -24, 0, 2.5), {});
  K.fence(S, F, -30, -9, 30, -9);
  K.ground(S, F, -30, -8.8, 30, 4.1, 'dirt', 0xc9b594);
  const site = S.build(scene, addBlocker, addWalkable);
  site.group.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; } });

  // ---- the rail car you can stay in: on its own short track behind the depot ----
  const group = new THREE.Group(); scene.add(group);
  const parts = [], P = (geo, color, x, y, z, ry = 0, rx = 0) => parts.push({ geo, color, x, y, z, ry, rx });
  const [cx, cz] = W(4, 33), cg = heightAt(cx, cz), cyaw = Math.atan2(dx, dz);           // parallel to the main line
  const L = (along, out) => [cx + dx * along + nx * out, cz + dz * along + nz * out];
  const RAIL = cg + 0.42;
  P(B(3.6, 0.26, 20), 0x9a8f7c, cx, cg + 0.13, cz, cyaw);                                 // ballast
  for (let k = -9; k <= 9; k++) { const [x, z] = L(k, 0); P(B(2.6, 0.14, 0.24), 0x4a3a2a, x, cg + 0.3, z, cyaw); }   // ties
  for (const e of [-0.72, 0.72]) { const [x, z] = L(0, e); P(B(0.08, 0.14, 19.6), 0x5a5148, x, RAIL - 0.07, z, cyaw); }
  for (const a of [-9.9, 9.9]) { const [x, z] = L(a, 0); P(B(2.2, 0.9, 0.3), 0x5e452c, x, RAIL + 0.4, z, cyaw); }      // timber stops at both ends
  // a 1920s heavyweight sleeping car with open end platforms, deep blue, its name HAMILTON in gold on the side
  const car = buildWoodCoach({ length: 14, bogieSpacing: 9.6, color: 0x1c3a78, roof: 0x24262a, number: 'HAMILTON' });
  car.group.position.set(cx, RAIL, cz); car.group.rotation.y = cyaw; group.add(car.group);
  { // the name again, larger, on the letterboard above the windows, both sides
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#1c3a78'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#d9b23c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 50px Georgia, "Times New Roman", serif';
    g.fillText('H  A  M  I  L  T  O  N', 512, 34);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.35), new THREE.MeshLambertMaterial({ map: tex })); m.position.set(sd * 1.262, 2.93, 0); m.rotation.y = sd * Math.PI / 2; car.group.add(m); }
  }
  car.group.traverse((o) => { if (o.isMesh) o.__noCull = true; });
  addBlocker(cx, cz, cyaw, 1.7, car.length / 2 + 0.2, RAIL + car.topY);
  // the deck on the depot side of the car, with steps down, two chairs, a fire ring, a post with the sign, lights on a string
  const DECK = 1.25;
  { const [x, z] = L(0, -3.4); P(B(3.4, 0.14, 11), 0x8a6a48, x, RAIL + DECK - 0.07, z, cyaw); if (addWalkable) addWalkable(x, z, cyaw, 1.7, 5.5, RAIL + DECK);
    for (const a of [-5, 0, 5]) for (const o of [-2.0, -4.8]) { const [px, pz] = L(a, o); P(B(0.16, DECK + 0.4, 0.16), 0x5e452c, px, cg + (DECK + 0.4) / 2 + 0.1, pz); }
    for (let k = 0; k < 5; k++) { const [px, pz] = L(0, -5.35 - k * 0.32); P(B(0.34, 0.1, 2.2), 0x8a6a48, px, RAIL + DECK - 0.2 - k * 0.25, pz, cyaw); if (addWalkable) addWalkable(px, pz, cyaw, 0.17, 1.1, RAIL + DECK - 0.15 - k * 0.25); }
    for (const a of [-3.2, -1.9]) { const [px, pz] = L(a, -3.6); P(B(0.6, 0.08, 0.6), 0xb33927, px, RAIL + DECK + 0.45, pz, cyaw); P(B(0.6, 0.7, 0.08), 0xb33927, px - nx * 0.28, RAIL + DECK + 0.8, pz - nz * 0.28, cyaw + Math.PI / 2); for (const q of [-0.25, 0.25]) P(B(0.06, 0.45, 0.06), 0x3a3d42, px + dx * q, RAIL + DECK + 0.22, pz + dz * q); }
    const [fx, fz] = L(7.5, -6.5), fy = heightAt(fx, fz); P(new THREE.CylinderGeometry(0.75, 0.85, 0.36, 14), 0x6e6a64, fx, fy + 0.18, fz); P(new THREE.ConeGeometry(0.42, 0.7, 7), 0xff8a2a, fx, fy + 0.6, fz); for (const a of [0, 2.1, 4.2]) P(B(0.5, 0.42, 1.5), 0x6b4a2c, fx + Math.cos(a) * 1.9, fy + 0.21, fz + Math.sin(a) * 1.9, -a);
    const poles = [[-6.5, -5.0], [0, -5.2], [6.5, -5.0]].map(([a, o]) => L(a, o)); for (const [px, pz] of poles) P(B(0.1, 3.4, 0.1), 0x3a3d42, px, RAIL + DECK + 1.6, pz);
    for (let i = 0; i < poles.length - 1; i++) for (let k = 0; k <= 8; k++) { const t = k / 8, x = poles[i][0] + (poles[i + 1][0] - poles[i][0]) * t, z = poles[i][1] + (poles[i + 1][1] - poles[i][1]) * t; P(new THREE.SphereGeometry(0.07, 8, 6), 0xffe2a0, x, RAIL + DECK + 3.2 - Math.sin(t * Math.PI) * 0.45, z); }
  }
  // its own little park: a line of trees round the car
  for (const [al, o] of [[-13, 3.5], [-9.5, 5.2], [9.5, 5.2], [13, 3.5], [-14, -4], [14, -5], [-13.5, -9.5], [12.5, -11]]) { const [tx, tz] = L(al, o), ty = heightAt(tx, tz); P(new THREE.CylinderGeometry(0.16, 0.22, 3.0, 8), 0x6b4a2c, tx, ty + 1.5, tz); P(new THREE.IcosahedronGeometry(2.1, 1), 0x4f7f3a, tx, ty + 4.4, tz); P(new THREE.IcosahedronGeometry(1.5, 1), 0x5c8f44, tx + 0.8, ty + 5.4, tz + 0.5); }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  { // the sign by the steps
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#1c3a78'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#c9a23f'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#f1e6c8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 54px Georgia, serif'; g.fillText('THE HAMILTON', 256, 62); g.font = '34px Georgia, serif'; g.fillText('Lamy, New Mexico', 256, 116);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const [sx, sz] = L(3.2, -7.2), sy = heightAt(sx, sz);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); sign.position.set(sx, sy + 1.7, sz); sign.rotation.y = cyaw + Math.PI / 2; group.add(sign);
    for (const q of [-1.0, 1.0]) { const p = new THREE.Mesh(B(0.1, 2.1, 0.1), new THREE.MeshLambertMaterial({ color: 0x5e452c })); p.position.set(sx + dx * q, sy + 1.05, sz + dz * q); group.add(p); }
  }
  const bed = new THREE.Group(); car.group.add(bed);
  const [bx, bz] = L(0, -5.9);
  const ride = { name: 'Driver Two', emoji: '🛏', board: { x: bx, z: bz - 2 }, mounts: [bed], seat: { x: 0, y: (car.seat ? car.seat.y : 1.7) + 0.35, z: -0.9 }, pose: 'lie', camDist: 9 };
  return {
    site, group, ride, car,
    door: { x: L(0, -3.4)[0], z: L(0, -3.4)[1] },
    depot: { x: gx, z: gz },
    places: [{ name: 'Lamy', x: W(0, 10.6)[0], z: W(0, 10.6)[1], kind: 'town' }],
  };
}
