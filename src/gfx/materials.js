// gfx/materials.js — hero materials for the rolling stock.
// Trains are what you look at most, so they get a physically based car-paint
// look: a glossy clear-coat over the paint (and over the black iron, a little),
// real steel for wheels and rods, brass that shines, and reflective glass.
import * as THREE from 'three';
import { CHAR_MAT } from './human.js';

CHAR_MAT.userData.tcnmDetail = 0;          // people: no grit, grime or rust on skin and clothes (gfx/surface.js)

export const TRAIN_MAT = THREE.tcnmAutoSurface(new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 0.62, metalness: 0,
  clearcoat: 0.85, clearcoatRoughness: 0.12,
}), { paintRough: 0.38, key: 'tcnm-train', lamps: 4, dust: 1 });
TRAIN_MAT.envMapIntensity = 1.15;

export const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x1d1d20, metalness: 0.8, roughness: 0.42 });
export const ROD_MAT = new THREE.MeshStandardMaterial({ color: 0xb4b7bf, metalness: 1.0, roughness: 0.22 });
export const RED_WHEEL_MAT = new THREE.MeshPhysicalMaterial({ color: 0x9e2b25, metalness: 0.2, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2 });
export const GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x223040, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55,
  clearcoat: 1, clearcoatRoughness: 0.05,
});
GLASS_MAT.envMapIntensity = 1.6;

// The inside of a lit passenger car: seats, floor, ceiling and walls glow softly with
// their own colour, so a car is not a black cave by day and is lit up at night.
export const INTERIOR_MAT = THREE.tcnmAutoSurface(new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.85, metalness: 0,
}), { paintRough: 0.8, key: 'tcnm-interior', lamps: 3, selfLit: 0.42 });
INTERIOR_MAT.userData.tcnmDetail = 0;      // the inside of a car stays clean (gfx/surface.js)
INTERIOR_MAT.envMapIntensity = 0.35;
// lighter glass for cars you look out of from the inside
export const COACH_GLASS = new THREE.MeshPhysicalMaterial({
  color: 0x2c3c4c, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.34,
  clearcoat: 1, clearcoatRoughness: 0.05,
});
COACH_GLASS.envMapIntensity = 1.5;
