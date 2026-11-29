// alaska.js — Alaska Railroad region for TCNM Railway.
// Placed in a free northern area of the world. Compressed scale (~1:40 of real 470 mi mainline).
// Core: Anchorage hub with port/yard, south to Seward (coastal + Kenai mtns), east to Whittier (tunnel + port),
// north through Wasilla/Talkeetna/Denali to Fairbanks. Heavy snow, mountains, dense trees, flat bits, off-grid spots.
// Only ARR trains run on the dispatcher-controlled strips; ships handle car exchanges off-map.

import * as THREE from 'three';

export const ALASKA_ORIGIN = [16000, 0, -8000]; // world offset for the region

// Mainline points (compressed). Anchorage = 0, Seward south negative, Fairbanks north positive.
// Format: [relX, height, relZ] relative to origin; will be offset in route.js integration.
export const ALASKA_MAIN_POINTS = [
  // Seward (south terminus + port)
  [0, 2.0, -4200],   // Seward port/station
  [120, 8.0, -3800], // Resurrection Bay climb
  [280, 25.0, -3200], // Kenai Mountains / Grandview area
  [180, 18.0, -2600], // Portage / Turnagain Arm
  [40, 6.0, -1800],  // Girdwood
  [0, 4.0, -900],    // approaching Anchorage
  // Anchorage hub
  [0, 3.5, 0],       // Anchorage station / yard throat
  [80, 4.0, 400],    // Wasilla direction
  [220, 8.0, 1200],  // Matanuska / Palmer area
  [150, 15.0, 2200], // Talkeetna
  [80, 35.0, 3400],  // Hurricane / Broad Pass (high mountains)
  [40, 48.0, 4600],  // Denali Park area (views of Denali)
  [20, 28.0, 5800],  // Healy
  [0, 12.0, 7200],   // Nenana
  [0, 6.0, 8600],    // Fairbanks (north terminus)
];

// Whittier branch (east from Portage)
export const WHITTIER_POINTS = [
  [180, 18.0, -2600], // Portage junction
  [450, 22.0, -2750], // Anton Anderson tunnel approach
  [720, 8.0, -2900],  // Whittier (port + town in one building style)
];

// Sidings and yards (simplified for dispatcher)
export const ALASKA_YARDS = {
  anchorage: { main: 0, pass: 1, yard: 2, lead: 3 },
  seward: { port: 0, siding: 1 },
  fairbanks: { main: 0, yard: 1 },
  whittier: { port: 0, siding: 1 },
  denali: { pass: 0 },
};

// Terrain shaping rules for snowy mountains, forests, flats
export function alaskaHeight(x, z, base) {
  const [ox, , oz] = ALASKA_ORIGIN;
  const rx = x - ox, rz = z - oz;
  // High peaks around Broad Pass / Denali
  const denali = Math.max(0, 1 - Math.hypot(rx - 40, rz - 4600) / 1800) * 55;
  const kenai = Math.max(0, 1 - Math.hypot(rx - 200, rz + 3200) / 1200) * 40;
  const chugach = Math.max(0, 1 - Math.hypot(rx - 100, rz + 2000) / 1500) * 30;
  // Flat coastal and interior valleys
  const flat = Math.max(0, 1 - Math.hypot(rx, rz) / 800) * -2;
  return base + denali + kenai + chugach + flat;
}

// Snow cover factor (higher in mountains)
export function alaskaSnow(x, z) {
  const [ox, , oz] = ALASKA_ORIGIN;
  const rx = x - ox, rz = z - oz;
  const elev = alaskaHeight(x, z, 0);
  return Math.min(1, Math.max(0, (elev - 15) / 40));
}

// Dense tree zones (avoid rails, peaks)
export const ALASKA_FOREST_ZONES = [
  { cx: 100, cz: 2000, r: 1500, density: 0.8 },
  { cx: -50, cz: 5000, r: 1200, density: 0.7 },
  { cx: 300, cz: -3000, r: 800, density: 0.6 },
];

// Off-grid places: remote cabins, glacier views, etc.
export const ALASKA_OFFGRID = [
  { name: 'Denali Overlook', pos: [40, 52, 4600], type: 'view' },
  { name: 'Remote Cabin', pos: [200, 12, 3000], type: 'cabin' },
  { name: 'Glacier Edge', pos: [500, 30, -2800], type: 'glacier' },
];

export function buildAlaskaScenery(scene, host) {
  const group = new THREE.Group();
  group.name = 'alaska-scenery';
  group.position.set(ALASKA_ORIGIN[0], 0, ALASKA_ORIGIN[2]);

  // Denali massif marker / viewpoint peak (stylized)
  const denali = new THREE.Mesh(
    new THREE.ConeGeometry(420, 90, 12),
    new THREE.MeshLambertMaterial({ color: 0xe8f0f8, flatShading: true })
  );
  denali.position.set(40, 45, 4600);
  denali.castShadow = true;
  group.add(denali);

  // Snow band on the peak
  const snowCap = new THREE.Mesh(
    new THREE.ConeGeometry(180, 28, 10),
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  snowCap.position.set(40, 78, 4600);
  group.add(snowCap);

  // Remote cabin (off-grid)
  const cabin = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 5), new THREE.MeshLambertMaterial({ color: 0x5a3a28 }));
  walls.position.y = 1.6;
  cabin.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), new THREE.MeshLambertMaterial({ color: 0x2a2018 }));
  roof.position.y = 4.1;
  roof.rotation.y = Math.PI / 4;
  cabin.add(roof);
  cabin.position.set(200, 12, 3000);
  group.add(cabin);

  // Glacier edge (simple ice plane)
  const glacier = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 160),
    new THREE.MeshLambertMaterial({ color: 0xc8e8f0, transparent: true, opacity: 0.85 })
  );
  glacier.rotation.x = -Math.PI / 2;
  glacier.position.set(500, 30.2, -2800);
  group.add(glacier);

  scene.add(group);
  return { group };
}
