// gfx/towtruck.js — the flatbed (rollback) tow truck that brings a bought grand prix car home (src/f1delivery.js).
// The cab and chassis are the road-car builder's 'flatbed' type (an Isuzu NRR cab on the long chassis); this file adds
// the moving part: a 6.4 m polished aluminium deck with a headboard, rails, tie-down slots, lamps and a winch, which
// slides back and tips until its tail is on the road (setDeck), and a mount on it that carries the race car.
//   buildTowTruck({ color, accent, name, deckSign }) -> { group, truck, deck, mount, wheels, setDeck(t), seat, deckLen }
//     group  front toward +z, y = 0 at the road;  mount  child of the deck: put the car in it, its front toward +z
//     setDeck(t)  0 = stowed flat on the chassis, 1 = slid back and tipped down onto the road
//     seat   where a rider sits in the cab (the passenger seat), in the group's frame
import * as THREE from 'three';
import { buildRoadCar } from './roadcar.js';
import { mergeParts } from '../util.js';
import { sign } from '../terminal.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const DECK_LEN = 6.4, DECK_W = 2.44;
const DECK_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 });
const LAMP_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// where the deck's rear edge sits (in the truck's frame) and how far it is tipped, for t from 0 to 1
const REST = { z: -4.2, y: 1.1, a: 0 }, DOWN = { z: -6.85, y: 0.04, a: Math.atan2(1.12, 4.9) };

function deckParts(accent) {
  const p = [], lamps = [], AL = 0xd6d9dd, AL_D = 0x9fa4aa, BLK = 0x16171a, L = DECK_LEN, W = DECK_W, zc = L / 2;
  // the bed: a ribbed aluminium floor between two deep side channels
  p.push({ geo: B(W - 0.2, 0.06, L), color: AL, y: 0.11, z: zc });
  for (let k = 0; k < 13; k++) p.push({ geo: B(W - 0.24, 0.012, 0.06), color: AL_D, y: 0.146, z: 0.3 + k * (L - 0.6) / 12 });
  for (const s of [1, -1]) {
    p.push({ geo: B(0.12, 0.2, L), color: AL, x: s * (W / 2 - 0.06), y: 0.1, z: zc });                   // side channel
    p.push({ geo: B(0.02, 0.1, L - 0.2), color: accent, x: s * (W / 2 + 0.002), y: 0.1, z: zc });          // painted stripe
    for (let k = 0; k < 7; k++) p.push({ geo: B(0.07, 0.025, 0.16), color: BLK, x: s * (W / 2 - 0.2), y: 0.145, z: 0.5 + k * (L - 1) / 6 });   // tie-down slots
    p.push({ geo: B(0.1, 0.16, 0.14), color: AL_D, x: s * 0.7, y: 0.0, z: 0.12 });                         // the rear rollers' blocks
  }
  p.push({ geo: B(W, 0.18, 0.12), color: AL_D, y: 0.06, z: 0.06 });                                       // the tail plate, bevelled to the road
  { const g = new THREE.CylinderGeometry(0.07, 0.07, W - 0.4, 16); g.rotateZ(Math.PI / 2); p.push({ geo: g, color: 0x55595f, y: 0.02, z: 0.08 }); }
  // the headboard: a frame of square tube with a mesh panel, lamps across the top
  const zh = L - 0.08;
  for (const s of [1, -1]) p.push({ geo: B(0.1, 1.05, 0.1), color: BLK, x: s * (W / 2 - 0.05), y: 0.66, z: zh });
  p.push({ geo: B(W, 0.1, 0.1), color: BLK, y: 1.2, z: zh }, { geo: B(W - 0.1, 0.92, 0.03), color: 0x2a2c30, y: 0.66, z: zh + 0.02 });
  for (let k = 1; k < 6; k++) p.push({ geo: B(0.04, 0.9, 0.05), color: BLK, x: -W / 2 + k * W / 6, y: 0.66, z: zh - 0.01 });
  for (let k = 0; k < 5; k++) lamps.push({ geo: B(0.16, 0.08, 0.04), color: 0xffb21a, x: -0.8 + k * 0.4, y: 1.27, z: zh - 0.02 });
  // the winch under the headboard and its cable, run back along the floor
  { const g = new THREE.CylinderGeometry(0.14, 0.14, 0.5, 18); g.rotateZ(Math.PI / 2); p.push({ geo: g, color: 0x2a2c30, y: 0.36, z: zh - 0.35 }); }
  p.push({ geo: B(0.7, 0.3, 0.3), color: 0x3a3d42, y: 0.32, z: zh - 0.38 }, { geo: B(0.02, 0.02, 1.2), color: 0x8a8d92, y: 0.16, z: zh - 1.1 });
  // tail lamps and markers on the back corners, amber markers along the sides
  for (const s of [1, -1]) {
    lamps.push({ geo: B(0.24, 0.1, 0.03), color: 0xff2a18, x: s * (W / 2 - 0.25), y: 0.1, z: -0.005 });
    lamps.push({ geo: B(0.1, 0.1, 0.03), color: 0xffa21a, x: s * (W / 2 - 0.5), y: 0.1, z: -0.005 });
    for (const z of [1.4, 3.2, 5.0]) lamps.push({ geo: B(0.02, 0.05, 0.1), color: 0xffa21a, x: s * (W / 2 + 0.012), y: 0.12, z });
  }
  return { p, lamps };
}

export function buildTowTruck({ color = 0xb3121b, accent = 0xf2c64b, name = 'GRAND PRIX DELIVERY', deckSign = 'TCNM GRAND PRIX COLLECTION' } = {}) {
  const group = new THREE.Group();
  const truck = buildRoadCar({ type: 'flatbed', color, accent });
  group.add(truck);
  // the cab doors' lettering
  for (const s of [1, -1]) sign(group, name, '#00000000', '#f6f2e6', 1.3, 0.22, s * 1.17, 1.32, 3.6, s * Math.PI / 2, { px: 512 });
  const deck = new THREE.Group();
  const { p, lamps } = deckParts(accent);
  const m = new THREE.Mesh(mergeParts(p), DECK_MAT); m.castShadow = true; m.receiveShadow = true; deck.add(m);
  deck.add(new THREE.Mesh(mergeParts(lamps), LAMP_MAT));
  sign(deck, deckSign, '#16171a', '#f2c64b', 2.2, 0.26, 0, 0.98, DECK_LEN - 0.12, Math.PI, { px: 1024 });
  group.add(deck);
  // the race car rides in the middle of the deck, its wheels on the floor
  const mount = new THREE.Group();
  mount.position.set(0, 0.15, DECK_LEN / 2 - 0.15);
  deck.add(mount);
  let tNow = -1;
  function setDeck(t) {
    t = Math.max(0, Math.min(1, t));
    if (t === tNow) return;
    tNow = t;
    // first it slides straight back (to 40 %), then the rams tip it down as it goes on back
    const k1 = Math.min(1, t / 0.4), k2 = Math.max(0, (t - 0.4) / 0.6);
    const z = REST.z + (DOWN.z - REST.z) * (0.45 * k1 + 0.55 * k2), y = REST.y + (DOWN.y - REST.y) * k2, a = DOWN.a * k2;
    deck.position.set(0, y, z);
    deck.rotation.set(-a, 0, 0);
  }
  setDeck(0);
  const S = truck.userData.spec;
  return { group, truck, deck, mount, wheels: truck.userData.wheels, setDeck, deckLen: DECK_LEN, seat: { x: -S.seat.x, y: S.seat.y, z: S.seat.z } };
}
