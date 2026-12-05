// modelkits.js — model aeroplane kits you build step by step at the Hangar Below's workbenches (underairport.js).
// Each kit is a real light aeroplane from gfx/lightplane.js made small; you press E once a step, and the model on
// the bench grows from the nose back. Small kits have 5 to 8 steps, the big display kit 16. A finished model goes
// into your backpack (MODEL_KIT_ITEMS, added to the item catalogue through loungeitems.js).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildLightPlane } from './gfx/lightplane.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// scale: model size / real size. steps: what you do at each press of E
export const MODEL_KITS = [
  { id: 'kit_biplane', name: 'Red Stunt Biplane', emoji: '🛩️', scale: 1 / 12, spec: { type: 'biplane', color: 0xd4141e, accent: 0xf2f2f2 },
    steps: ['Lay out the parts and read the plan', 'Glue the two halves of the body together', 'Fit the lower wing and the upper wing with its struts', 'Add the tail and the wheels', 'Paint the stripes and put on the propeller'] },
  { id: 'kit_high', name: 'Bush Plane', emoji: '🛩️', scale: 1 / 14, spec: { type: 'high', color: 0xf2f2f2, accent: 0x1f4d7a },
    steps: ['Lay out the parts and read the plan', 'Glue the cabin and the seats into the body', 'Close the body and fit the windows', 'Fit the high wing and its struts', 'Add the tail and the landing gear', 'Paint the blue stripe and fit the propeller'] },
  { id: 'kit_twin', name: 'Island Twin Commuter', emoji: '✈️', scale: 1 / 24, spec: { type: 'twin', color: 0xf2f2f2, accent: 0xd4141e },
    steps: ['Lay out the parts and read the plan', 'Build the cockpit and the panel', 'Glue in the row of seats', 'Close the body and fit the windows', 'Fit the wing', 'Build the two engines and fit them', 'Add the tail and the wheels', 'Paint the red stripe and fit both propellers'] },
  { id: 'kit_delta', name: 'Supersonic Delta (big display kit)', emoji: '✈️', scale: 1 / 16, big: true, spec: { type: 'delta', color: 0xf4f4f4, accent: 0x1f4d7a },
    steps: ['Lay out the 214 parts and read the plan (a big one!)', 'Build the cockpit and the crew seats', 'Build the front cabin and its seats', 'Build the rear cabin and its seats', 'Join the front body halves', 'Join the rear body halves', 'Fit the droop nose and its hinge',
      'Build the left half of the delta wing', 'Build the right half of the delta wing', 'Fit the wing to the body', 'Build the four engines in two pods', 'Fit the engine pods under the wing', 'Fit the tall tail fin', 'Add the landing gear, all of it', 'Put on the decals and the blue cheat line', 'Fit the display stand and polish it'] },
];
export const kitById = (id) => MODEL_KITS.find((k) => k.id === id);

// the built model on a little black stand with a name plate, front +z, standing on y = 0
export function modelOf(kit) {
  const g = new THREE.Group();
  const p = buildLightPlane(kit.spec).group; p.scale.setScalar(kit.scale);
  const box = new THREE.Box3().setFromObject(p), len = box.max.z - box.min.z;
  p.position.y = 0.02; g.add(p);
  g.add(new THREE.Mesh(mergeParts([{ geo: B(0.14, 0.02, Math.min(0.5, len * 0.6)), color: 0x17181b, y: 0.01 }, { geo: B(0.02, 0.05, 0.02), color: 0x8a8f96, y: 0.035 }]), PART_MAT));
  return g;
}

export const MODEL_KIT_ITEMS = Object.fromEntries(MODEL_KITS.map((k) => [k.id, {
  name: `${k.name} (you built it)`, emoji: k.emoji, toy: true,
  desc: `A ${k.name.toLowerCase()} model you built yourself, step by step, at the Hangar Below's workbench (${k.steps.length} steps).`,
  make: () => modelOf(k),
}]));
