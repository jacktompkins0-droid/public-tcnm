// controllers.js — airport controllers who help airplanes, modeled like train dispatchers.
// Stand near terminals/towers, offer flight help, idle animation.
import * as THREE from 'three';
import { meshHeightAt } from './world.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';

const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b], HAIR = [0x1a1a1e, 0x6b3a1e, 0x3a2a1c];

// A controller is the shared person (gfx/human.js) at real size, in a high-visibility top and a dark cap.
// It was a 3 m figure of ten boxes; AGENTS.md: never build a person from boxes.
function controllerFigure(i) {
  const rig = makeRig();
  dressRig(rig, { shirt: 0xd8e021, pants: 0x232a3a, skin: SKIN[i % 4], hair: HAIR[i % 3], shoes: 0x1c1c20, hatStyle: 'cap', hatColor: 0x1d2433, shortSleeve: false });
  rig.root.scale.setScalar(0.63 + (i % 3) * 0.015);
  const g = new THREE.Group();
  g.add(rig.root);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  animateHuman(rig, { speed: 0 }, 0);
  return { group: g, rig };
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
    const gy = meshHeightAt(wx, wz);

    const fig = controllerFigure(i);
    fig.group.position.set(wx, gy, wz);
    fig.group.rotation.y = yaw + Math.PI;
    scene.add(fig.group);
    controllers.push({
      name: ap.name || ap.city || 'Airport',
      x: wx, z: wz, mesh: fig.group, rig: fig.rig, baseYaw: yaw + Math.PI, phase: i * 1.3,
      airport: ap,
    });
  });

  function offerHelp(fromName) {
    const live = window.__tcnm_liveFlights || [];
    let gate = 1 + Math.floor(Math.random() * 20);
    let dest = 'Galveston';
    if (live.length) {
      const f = live[Math.floor(Math.random() * live.length)];
      gate = f.gate || gate;
      dest = f.to || dest;
    } else {
      const dests = ['Galveston', 'Austin', 'San Antonio', 'Telluride', 'Aspen'];   // (the big airports' cities; 'Houston' became Galveston Island International)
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
      if (!c.mesh.visible) continue;
      animateHuman(c.rig, { speed: 0 }, dt);                               // stands and breathes
      c.mesh.rotation.y = c.baseYaw + Math.sin(t * 0.4 + c.phase) * 0.35;  // looks about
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
