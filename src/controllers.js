// controllers.js — airport controllers who help airplanes, modeled like train dispatchers.
// Stand near terminals/towers, offer flight help, idle animation.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function controllerMesh() {
  const m = new THREE.Mesh(mergeParts([
    { geo: B(0.32, 0.8, 0.36), color: 0x2a3a5a, y: 0.78 },                 // legs
    { geo: B(0.84, 1.0, 0.46), color: 0x1a3a6a, y: 1.78 },                 // shirt
    { geo: B(0.9, 0.55, 0.48), color: 0xf2c12e, y: 1.7 },                  // high-vis vest
    { geo: B(0.7, 0.12, 0.5), color: 0xffffff, y: 1.95 },                  // reflective
    { geo: B(0.26, 0.85, 0.3), color: 0x1a3a6a, x: -0.55, y: 1.7 },
    { geo: B(0.26, 0.85, 0.3), color: 0x1a3a6a, x: 0.55, y: 1.7 },
    { geo: B(0.58, 0.55, 0.55), color: 0xf0c49a, y: 2.55 },                // head
    { geo: B(0.65, 0.18, 0.65), color: 0x2a2a30, y: 2.85 },                // cap
    { geo: B(0.4, 0.3, 0.06), color: 0xead9b0, y: 1.9, z: 0.3, rx: -0.3 }, // clipboard
    { geo: B(0.08, 0.5, 0.08), color: 0x5a5a62, y: 2.2, z: 0.15 },         // radio mic
  ]), PART_MAT);
  m.castShadow = true;
  return m;
}

export function buildControllers(scene, airports, sideX = 48) {
  const controllers = [];
  airports.forEach((ap, i) => {
    // place near the terminal or tower side
    const yaw = ap.yaw || 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = sideX, lz = 8 + (i % 4) * 6;
    const wx = ap.x + lx * c + lz * s;
    const wz = ap.z - lx * s + lz * c;
    const gy = heightAt(wx, wz);

    const mesh = controllerMesh();
    mesh.position.set(wx, gy, wz);
    mesh.rotation.y = yaw + Math.PI;
    scene.add(mesh);
    controllers.push({
      name: ap.name || ap.city || 'Airport',
      x: wx, z: wz, mesh, baseY: gy, phase: i * 1.3,
      airport: ap,
    });
  });

  function offerHelp(fromName) {
    const live = window.__tcnm_liveFlights || [];
    let gate = 1 + Math.floor(Math.random() * 20);
    let dest = 'Houston';
    if (live.length) {
      const f = live[Math.floor(Math.random() * live.length)];
      gate = f.gate || gate;
      dest = f.to || dest;
    } else {
      const dests = ['Houston', 'Austin', 'San Antonio', 'Telluride', 'Aspen'];
      dest = dests[Math.floor(Math.random() * dests.length)];
    }
    return {
      from: fromName,
      help: 'clearance',
      gate,
      dest,
      message: `Controller: Cleared to Gate ${gate} for ${dest}. Contact tower when ready.`,
    };
  }

  let t = 0;
  function update(dt) {
    t += dt;
    for (const c of controllers) {
      c.mesh.position.y = c.baseY + Math.abs(Math.sin(t * 1.05 + c.phase)) * 0.04;
      c.mesh.rotation.y += Math.sin(t * 0.4 + c.phase) * 0.001;
    }
  }

  function getSpots() {
    return controllers.map(c => ({
      x: c.x, z: c.z, r: 4.5,
      kind: 'controller',
      label: '🎧 Press E — talk to airport controller',
      airport: c.name,
    }));
  }

  return { update, controllers, offerHelp, getSpots };
}
