// collectmodels.js — what a bought model train or model jet looks like on a shelf at home (displayroom.js) and when
// you pick it up to look at it (X, storeplay.js's inspector): the real thing, small, not the little toy stand-in the
// store shelves and your hand use.
//
//   trainModel(cars, o)   the game's own train (main.js ROSTER make(): engine and cars) at HO scale, 1:87, on a length
//                         of track on a wooden plinth. o: { cars: how many after the engine (2), k: scale }
//   jetModel(item)        the game's own airliner (gfx/airliner.js) at 1:200 in the airline's colours, on a desk stand
//   jetLivery(item)       the paint for a shop's model jet (shop.js JETS: body colour c, tail and cheat line a)
//   jetTypeOf(name)       which airliner a model jet is (the same name is always the same type)
//
// Both are baked (storeextras.js bake): one mesh per material, so a shelf of thirty trains stays a few hundred draw calls.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { bake } from './storeextras.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const shade = (c, k) => ((Math.min(255, (c >> 16 & 255) * k) | 0) << 16) | ((Math.min(255, (c >> 8 & 255) * k) | 0) << 8) | (Math.min(255, (c & 255) * k) | 0);

// ------------------------------------------------------------------ trains
export function trainModel(cars, o = {}) {
  const K = o.k ?? 1 / 87, take = (cars || []).slice(0, 1 + (o.cars ?? 2));
  if (!take.length) return null;
  const train = new THREE.Group();
  let z = 0;
  for (const c of take) { c.group.position.set(0, 0, z - c.length / 2); z -= c.length + 1.2; train.add(c.group); }
  const len = -z - 1.2;
  train.position.z = len / 2;                                    // the middle of the train at the origin
  const g = new THREE.Group(); g.add(train); g.scale.setScalar(K);
  const out = new THREE.Group(); out.add(bake(g));
  // the plinth: a walnut base with a brass edge, ties and two rails (standard gauge at HO: 16.5 mm)
  const L = len * K + 0.06, parts = [];
  parts.push({ geo: B(0.07, 0.016, L + 0.02), color: 0x4a2e1c, y: -0.008 - 0.012 });
  parts.push({ geo: B(0.072, 0.003, L + 0.022), color: 0xc9a227, y: -0.0125 });
  const n = Math.floor(L / 0.0069);
  for (let i = 0; i < n; i++) parts.push({ geo: B(0.03, 0.002, 0.0026), color: 0x3a2a1e, y: -0.0105, z: -L / 2 + (i + 0.5) * (L / n) });
  for (const s of [-1, 1]) parts.push({ geo: B(0.0012, 0.0025, L), color: 0x9aa1aa, x: s * 0.00825, y: -0.008 });
  const base = new THREE.Mesh(mergeParts(parts), PART_MAT); base.castShadow = true;
  out.add(base);
  out.position.y = 0.0205;                                       // (so the model stands on whatever it is put on)
  const wrap = new THREE.Group(); wrap.add(out);
  return wrap;
}

// ------------------------------------------------------------------ jets
const TYPE_BY_NAME = { 'Ski Jet': 'Regional Jet', 'Peak Express': 'Turboprop Airliner', 'Rocky Mountain Jet': 'Regional Jet', 'Blue Pink Racing Air': 'Regional Jet', 'Candy Air': 'Airliner',
  'Jack Air': 'Airliner', 'TCNM Airways': 'Widebody', 'Lone Star Air': 'Jumbo', 'Gulf Streamer': 'Widebody', 'Silver Arrow': 'TriJet', 'Sunliner': 'Airliner', 'Bluebird Air': 'Airliner',
  'Capitol Air': 'Widebody', 'Hill Country Air': 'Regional Jet', 'Cactus Jet': 'Airliner', 'Rio Grande Air': 'TriJet', 'Mesa Wings': 'Turboprop Airliner', 'Alamo Air': 'Widebody',
  'Texas Star': 'Jumbo', 'Bayou Express': 'Regional Jet', 'Platinum Jumbo': 'Jumbo' };
export function jetTypeOf(name) {
  const t = TYPE_BY_NAME[name] || 'Airliner';
  return (JET_TYPES.find((j) => j.typeName === t) || JET_TYPES[0]).spec;
}
const airline = (item) => String(item.name || '').replace(/ Model Jet$/, '');
export function jetLivery(item) {
  const name = airline(item), words = name.split(' ').filter((w) => !/^(Air|Airways|Jet|Wings|Express)$/.test(w));
  const label = (words[0] || name).slice(0, 5).toUpperCase();
  const light = ((item.c >> 16 & 255) + (item.c >> 8 & 255) + (item.c & 255)) > 600;
  return { name, body: item.c, belly: shade(item.c, 0.84), cheat: item.a, tail: item.a, label, emblem: '', fg: light ? '#ffffff' : '#17181b' };
}
export function jetModel(item) {
  const K = 1 / 200, spec = jetTypeOf(airline(item)), jet = buildJetliner(spec, jetLivery(item));
  const lift = 0.07;                                             // in flight on a desk stand, nose a little up
  jet.scale.setScalar(K); jet.rotation.x = -0.08;
  const g = new THREE.Group(); g.add(jet); jet.position.y = lift;
  const out = new THREE.Group(); out.add(bake(g));
  const parts = [
    { geo: CY(0.035, 0.04, 0.008, 24), color: 0x17181b, y: 0.004 }, { geo: CY(0.036, 0.036, 0.002, 24), color: 0xc9a227, y: 0.008 },
    { geo: CY(0.0025, 0.0025, lift - 0.004, 10), color: 0x9aa1aa, y: 0.008 + (lift - 0.004) / 2 },
    { geo: B(0.04, 0.008, 0.002), color: jetLivery(item).tail, y: 0.006, z: 0.039 },   // the airline's colour on the front of the base
  ];
  const base = new THREE.Mesh(mergeParts(parts), PART_MAT); base.castShadow = true; out.add(base);
  return out;
}
