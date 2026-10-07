// museum.js — the TCNM Railway Museum at Bandera Junction.
//
// The existing 3-stall roundhouse beside the turntable is "converted" into a
// heritage museum: a star steam locomotive is parked over the inspection pit in
// the centre stall, a classic Mogul and the streamlined "Comet" Hudson fill the
// side stalls, and a short rake of vintage varnish (a walk-in wooden coach, an
// old-west coach and a caboose) sits on a display siding out front. Every
// exhibit is a real — but permanently parked — train, so the engine's existing
// boarding code lets you climb into the cabs and step inside the coach for free.
//
// This module owns all the MUSEUM DRESSING (signs, plaques, ropes, the walk-in
// coach) plus the placement maths. It returns `exhibits` (track point-lists +
// car lists) that main.js turns into parked Train objects, because Train/
// OpenTrack live there.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { heightAt, addBlocker } from './world.js';
import { buildJupiter, buildJupiterTender, buildSteamLoco, buildTender,
         buildOldCoach, buildCaboose } from './stock.js';
import { buildHudson, buildHudsonTender } from './stock5.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg) => new THREE.CylinderGeometry(r, r, h, seg);

// palette
const GREEN = 0x2f5d3a, GREEN_DK = 0x234a2e, CREAM = 0xe8dcc0, WOOD = 0x6e4a30;
const WOOD_DK = 0x4a3526, BLACK = 0x2c2c30, BRASS = 0xd4af37, MAROON = 0x6a2230;
const WHEEL = 0x202024, GLASS = 0x9fd8f0;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// --- canvas-texture lettering (matches the H-E-B badge approach in stock5) ----
function signMaterial(lines, { bg = '#3a2a1c', fg = '#e8dcc0', accent = '#d4af37', size = 56 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = accent; g.lineWidth = 12; g.strokeRect(12, 12, 488, 232);
  g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(26, 26, 460, 204);
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    g.font = `bold ${i === 0 ? size : Math.round(size * 0.62)}px Georgia, "Times New Roman", serif`;
    g.fillStyle = i === 0 ? accent : fg;
    g.fillText(lines[i], 256, 128 + (i - (n - 1) / 2) * (size * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

// a slanted lectern-style info board on a post, with a lettered face. Returns
// the group so the caller can position/rotate it.
function buildPlacard(titleLines) {
  const grp = new THREE.Group();
  grp.add(staticMesh([
    { geo: B(0.16, 1.15, 0.16), color: WOOD_DK, y: 0.575 },               // post
    { geo: B(0.95, 0.12, 0.5), color: WOOD, y: 1.12, rx: -0.5 },          // board backing
  ]));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), signMaterial(titleLines, { size: 50 }));
  face.position.set(0, 1.19, 0.16);
  face.rotation.x = -1.0; // tilt the reading face up toward a standing visitor
  grp.add(face);
  return grp;
}

// a free-standing rope barrier: two brass stanchions joined by a maroon swag
function buildRope(len) {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push({ geo: CYL(0.05, 1.0, 8), color: BRASS, x: s * len / 2, y: 0.5 });
    parts.push({ geo: new THREE.SphereGeometry(0.09, 10, 8), color: BRASS, x: s * len / 2, y: 1.02 });
  }
  // a shallow catenary swag, faked with a few short segments
  const seg = 6;
  for (let i = 0; i < seg; i++) {
    const t = (i + 0.5) / seg, x = (t - 0.5) * len;
    const dip = 0.78 - Math.sin(t * Math.PI) * 0.16;
    parts.push({ geo: B(len / seg + 0.02, 0.05, 0.05), color: MAROON, x, y: dip });
  }
  return staticMesh(parts);
}

// a simple display truck (cosmetic — these exhibits never roll, so the wheels
// aren't registered for spin)
function addTruck(group, z) {
  const t = new THREE.Group();
  t.position.set(0, 0, z);
  t.add(staticMesh([{ geo: B(1.9, 0.42, 2.7), color: 0x33343a, y: 0.55 }]));
  const wm = new THREE.MeshLambertMaterial({ color: WHEEL, flatShading: true });
  for (const s of [-1, 1]) for (const dz of [-0.95, 0.95]) {
    const w = new THREE.Mesh(CYL(0.42, 0.2, 14), wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(s * 0.96, 0.42, dz);
    w.castShadow = true;
    t.add(w);
  }
  group.add(t);
}

// --- the walk-in wooden coach -------------------------------------------------
// A hollow heritage coach you can step inside. Built like the Superliner shell:
// only the perimeter is walled (thin walls so the body reads solid from outside
// yet you stand in open floor inside), with a clerestory roof, bench seats and
// a clear aisle. `interior` makes the engine offer "step inside".
function buildMuseumCoach() {
  const group = new THREE.Group();
  const HALF = 1.3;       // exterior wall plane
  const ZB = 6.0;         // body half-length
  const FLOORY = 1.12;    // interior walk surface
  const parts = [
    { geo: B(2.5, 0.32, 12.6), color: BLACK, y: 0.9 },                 // underframe
    { geo: B(2.42, 0.12, 12.2), color: WOOD, y: FLOORY - 0.05 },       // interior floor (top ≈1.12)
    { geo: B(2.0, 0.5, 1.4), color: BLACK, y: 0.62, z: 1.4 },          // battery box
    { geo: CYL(0.28, 2.4, 8), color: 0x1c1c1e, y: 0.6, z: -1.6, rx: Math.PI / 2 }, // air tank
  ];
  // side walls: lower wall + letterboard, with cream window posts. Single thin
  // boxes — front faces read from BOTH sides, so it's enclosed yet light.
  for (const s of [-1, 1]) {
    const x = s * HALF;
    parts.push({ geo: B(0.14, 0.95, 12.2), color: GREEN, x, y: 1.62 });   // lower wall 1.14..2.10
    parts.push({ geo: B(0.14, 0.55, 12.2), color: GREEN, x, y: 3.08 });   // letterboard 2.80..3.35
    parts.push({ geo: B(0.16, 0.10, 12.2), color: CREAM, x, y: 2.13 });   // belt rail
    for (let i = -4; i <= 4; i++)
      parts.push({ geo: B(0.16, 0.72, 0.2), color: CREAM, x, y: 2.46, z: i * 1.25 }); // window posts
    for (const e of [-1, 1])
      parts.push({ geo: B(0.16, 0.72, 0.34), color: CREAM, x, y: 2.46, z: e * 5.95 }); // corner posts
  }
  // end walls with a centre doorway gap (so it looks like you can walk in)
  for (const e of [-1, 1]) {
    const z = e * ZB;
    for (const sx of [-1, 1])
      parts.push({ geo: B(0.92, 2.3, 0.16), color: GREEN, x: sx * 0.79, y: 2.25, z });
    parts.push({ geo: B(2.62, 0.5, 0.16), color: GREEN, y: 3.1, z });        // door header
    parts.push({ geo: B(2.62, 0.42, 0.16), color: CREAM, y: 2.13, z });      // end belt rail
    parts.push({ geo: B(2.3, 0.24, 0.7), color: BLACK, y: 1.0, z: e * (ZB + 0.4) }); // end platform
    for (const sx of [-1, 1]) {                                              // platform railings
      parts.push({ geo: B(0.05, 0.55, 0.05), color: BLACK, x: sx, y: 1.45, z: e * (ZB + 0.7) });
      parts.push({ geo: B(0.05, 0.05, 0.7), color: BLACK, x: sx, y: 1.72, z: e * (ZB + 0.45) });
    }
  }
  // clerestory roof (interior underside ≈3.45 — headroom for a full-size player)
  parts.push({ geo: B(2.66, 0.16, 12.8), color: WOOD_DK, y: 3.42 });
  parts.push({ geo: B(2.74, 0.10, 12.8), color: WOOD_DK, y: 3.34, sx: 1, sz: 1 });
  parts.push({ geo: B(1.6, 0.5, 12.9), color: 0x5b4332, y: 3.66 });          // raised clerestory
  parts.push({ geo: B(1.66, 0.14, 12.9), color: WOOD_DK, y: 3.93 });
  // interior: bench-seat pairs flanking a clear aisle (|x|<0.55), + ceiling lamps
  const seats = [];
  for (let r = 0; r < 7; r++) {
    const z = -4.5 + r * 1.5;
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.66, 0.16, 0.7), color: 0x7c4a28, x: s * 0.8, y: FLOORY + 0.32, z });          // cushion
      parts.push({ geo: B(0.66, 0.62, 0.14), color: 0x683f22, x: s * 0.98, y: FLOORY + 0.66, z });        // seat back at the wall
      seats.push({ x: s * 0.8, z });
    }
  }
  for (let i = -2; i <= 2; i++)
    parts.push({ geo: B(0.42, 0.1, 0.42), color: 0xfff2c8, y: 3.36, z: i * 2.4 });   // ceiling lamps
  group.add(staticMesh(parts));
  // tinted window glazing both sides (see-through from within)
  const glassMat = new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.4, flatShading: true });
  group.add(new THREE.Mesh(mergeParts([
    { geo: B(0.06, 0.7, 11.6), color: 0xffffff, x: HALF, y: 2.46 },
    { geo: B(0.06, 0.7, 11.6), color: 0xffffff, x: -HALF, y: 2.46 },
  ]), glassMat));
  addTruck(group, 4.3);
  addTruck(group, -4.3);
  return {
    group, wheels: [], length: 13, bogieSpacing: 8.6, topY: 4.0,
    seat: { x: 1.15, y: 1.25, z: 6.2 },
    interior: { floorY: FLOORY, halfW: 0.95, zMin: -5.4, zMax: 5.4, seats, gangway: false },
  };
}

// =============================================================================
export function buildMuseum(scene, { roundhouse, turntable }) {
  const tt = turntable;
  const baseY = roundhouse.baseY;
  const railY = baseY + 0.16;          // railhead just above the stall floor pad
  const dressing = new THREE.Group();
  scene.add(dressing);

  const plaques = [];   // { x, z, title, text } — walk up + E to read
  const exhibits = [];  // { name, def, cars, points, sFront } — main.js parks these

  const PLAQUE_TEXT = {
    jupiter: ['No. 60 “Jupiter” · 4-4-0 American (1881)',
      'The pride of the collection. This balloon-stacked wood-burner opened the ' +
      'TCNM narrow gauge, hauling silver down from the Colorado high country. ' +
      'Restored to her Golden-Spike-era colours and parked over the inspection pit.'],
    mogul: ['No. 24 · 2-6-0 “Mogul” (1908)',
      'A hard-working freight Mogul that spent forty years shoving ore and ' +
      'lumber over the Great Horseshoe. Coal-fired, with the classic steel cab ' +
      'and brass sand dome. Climb up into the cab!'],
    comet: ['No. 9 “Comet” · Streamlined 4-6-4 Hudson (1939)',
      'Art-Deco speed in gunmetal grey: a Dreyfuss-style shrouded Hudson with a ' +
      'bullet nose and side skirts, built to fly the Texas Limited. The fastest ' +
      'steam the TCNM ever ran.'],
    coach: ['Coach No. 112 · Wooden Day Coach (1889)',
      'Step inside this gas-lit clerestory coach and take a seat on the varnished ' +
      'walkover benches — exactly as passengers rode the narrow gauge a century ago. ' +
      'Press E to step aboard, C to sit down.'],
    caboose: ['Caboose No. 7 · Bobber Waycar',
      'Home and office for the conductor at the tail of every freight. Note the ' +
      'cupola for watching the train ahead and the coal stove pipe. Hop on and ride!'],
    pit: ['The Locomotive Inspection Pit',
      'This walled trench let the hostlers walk beneath an engine to oil the running ' +
      'gear, drop ash and inspect the firebox. The turntable out front spun each ' +
      'locomotive to line it up with any stall in the fan.'],
    welcome: ['TCNM Railway Museum',
      'Welcome to the old Bandera Junction engine terminal, preserved as a living ' +
      'museum of the Texas–Colorado–New Mexico narrow gauge. Wander the roundhouse, ' +
      'climb aboard the engines, and ride the turntable.'],
  };

  // --- helper: lay a static exhibit down a stall, poking out the door ---------
  function stallExhibit(stall, cars, name, key, color) {
    const dirx = Math.sin(stall.heading), dirz = Math.cos(stall.heading);   // doorward unit
    const rear = stall.rear;
    const frontEnd = { x: stall.door.x + dirx * 6.5, z: stall.door.z + dirz * 6.5 };
    const points = [[rear.x, railY, rear.z], [frontEnd.x, railY, frontEnd.z]];
    const L = Math.hypot(frontEnd.x - rear.x, frontEnd.z - rear.z);
    exhibits.push({ name, def: { id: 'museum-' + key, name, desc: 'Museum exhibit', color }, cars, points, sFront: L - 4.5 });
    // placard + a name plate, set just outside the door, off to the engineer's side
    const px = stall.door.x + dirx * 2.2 - dirz * 2.6;
    const pz = stall.door.z + dirz * 2.2 + dirx * 2.6;
    const card = buildPlacard([name]);
    card.position.set(px, heightAt(px, pz), pz);
    card.rotation.y = stall.heading + Math.PI; // face back toward the visitor/loco
    dressing.add(card);
    plaques.push({ x: px, z: pz, title: PLAQUE_TEXT[key][0], text: PLAQUE_TEXT[key][1] });
  }

  // Stalls come back as [-FAN, 0, +FAN]. The two SIDE stalls are angled clear of
  // the turntable, so their engines pose half-out the doors over the approach
  // aprons. The CENTRE stall sits directly behind the turntable — no room for a
  // consist — so it shows off its inspection pit instead.
  const [left, centre, right] = roundhouse.stalls;
  stallExhibit(left, [buildJupiter(), buildJupiterTender()], 'Jupiter No. 60', 'jupiter', '#d4af37');
  stallExhibit(right, [buildHudson(), buildHudsonTender()], 'The Comet No. 9', 'comet', '#7c8694');
  {
    const dirx = Math.sin(centre.heading), dirz = Math.cos(centre.heading);
    const px = centre.door.x + dirx * 2.6, pz = centre.door.z + dirz * 2.6;
    const card = buildPlacard(['Inspection Pit']);
    card.position.set(px, heightAt(px, pz), pz);
    card.rotation.y = centre.heading + Math.PI;
    dressing.add(card);
    plaques.push({ x: px, z: pz, title: PLAQUE_TEXT.pit[0], text: PLAQUE_TEXT.pit[1] });
    const rope = buildRope(5.2);
    rope.position.set(centre.door.x, heightAt(centre.door.x, centre.door.z), centre.door.z);
    rope.rotation.y = centre.heading + Math.PI / 2;
    dressing.add(rope);
  }

  // --- the outdoor display siding: a complete heritage train, "ready to depart" ---
  // the third engine (the Mogul) leads a rake of vintage varnish you can board.
  const sidingZ = tt.z + tt.radius + 14;
  const x0 = tt.x - 30, x1 = tt.x + 32;
  // sit the siding rails on the local terrain, sampled along its length so the
  // train hugs the gently sloping yard (deckY would leave it floating ~0.6 m)
  const sidingPoints = [];
  for (let i = 0; i <= 5; i++) {
    const x = x0 + (x1 - x0) * (i / 5);
    sidingPoints.push([x, heightAt(x, sidingZ) + 0.16, sidingZ]);
  }
  exhibits.push({
    name: 'Heritage Excursion',
    def: { id: 'museum-excursion', name: 'Heritage Excursion', desc: 'Vintage train', color: '#3f6b46' },
    cars: [buildSteamLoco(), buildTender(), buildMuseumCoach(), buildOldCoach(), buildCaboose()],
    points: sidingPoints, sFront: (x1 - x0) - 5,
  });
  // placards along the platform side (toward the turntable) for the engine + the
  // two boardable cars (consist trails west from the east end)
  for (const [frac, key] of [[0.86, 'mogul'], [0.46, 'coach'], [0.16, 'caboose']]) {
    const cx = x0 + (x1 - x0) * frac, cz = sidingZ - 3.6;
    const card = buildPlacard([PLAQUE_TEXT[key][0].split(' · ')[0]]);
    card.position.set(cx, heightAt(cx, cz), cz);
    card.rotation.y = Math.PI; // face -Z, toward the turntable where visitors walk
    dressing.add(card);
    plaques.push({ x: cx, z: cz, title: PLAQUE_TEXT[key][0], text: PLAQUE_TEXT[key][1] });
  }

  // --- the entrance sign + welcome plaque, between the turntable and siding ----
  const entX = tt.x, entZ = tt.z + tt.radius + 5;
  const entY = heightAt(entX, entZ);
  const arch = new THREE.Group();
  arch.position.set(entX, entY, entZ);
  arch.add(staticMesh([
    { geo: B(0.3, 4.0, 0.3), color: WOOD_DK, x: -3.0, y: 2.0 },
    { geo: B(0.3, 4.0, 0.3), color: WOOD_DK, x: 3.0, y: 2.0 },
    { geo: B(6.8, 0.35, 0.35), color: WOOD_DK, y: 4.0 },
    { geo: B(6.4, 1.5, 0.22), color: GREEN_DK, y: 3.0 },           // sign board backing
    { geo: B(6.6, 0.16, 0.3), color: BRASS, y: 3.82 },
  ]));
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.3),
      signMaterial(['TCNM RAILWAY MUSEUM', 'Bandera Junction · est. 1881'], { size: 50 }));
    face.position.set(0, 3.0, s * 0.13);
    face.rotation.y = s > 0 ? 0 : Math.PI;
    arch.add(face);
  }
  dressing.add(arch);
  addBlocker(entX - 3.0, entZ, 0, 0.3, 0.3, entY + 4);
  addBlocker(entX + 3.0, entZ, 0, 0.3, 0.3, entY + 4);
  plaques.push({ x: entX, z: entZ + 1.4, title: PLAQUE_TEXT.welcome[0], text: PLAQUE_TEXT.welcome[1] });

  // a velvet rope in front of the star exhibit (Jupiter, in the left stall)
  {
    const rope = buildRope(5.5);
    const dirx = Math.sin(left.heading), dirz = Math.cos(left.heading);
    const rx = left.door.x + dirx * 3.6, rz = left.door.z + dirz * 3.6;
    rope.position.set(rx, heightAt(rx, rz), rz);
    rope.rotation.y = left.heading + Math.PI / 2;
    dressing.add(rope);
  }

  // discovery anchor (35 m unlock radius covers the whole terminal) + map marker
  const places = [{ name: 'TCNM Railway Museum', x: tt.x - 6, z: tt.z + 4, kind: 'museum' }];
  const marker = { name: '🚂 Railway Museum', x: tt.x, z: tt.z + 6 };

  return { places, marker, plaques, exhibits, update() { /* static display */ } };
}
