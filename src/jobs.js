// jobs.js — freight DISPATCHERS: hi-vis workers who stand at stations and hand
// out hauling jobs ("take cargo to such-and-such town for coins"). One merged
// minifig per dispatcher with a gentle idle bob, modeled like the airport pilot.
// The job ECONOMY (accepting, tracking, paying) lives in main.js; this module
// just places the people and generates job offers.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// cargoes are pure flavor — you complete a job by driving ANY train to the town
const CARGOES = [
  'lumber', 'coal', 'fresh groceries', 'brand-new cars', 'gold ore', 'the mail',
  'cattle', 'grain', 'fuel oil', 'ski gear', 'beach chairs', 'candy', 'steel pipe',
  'lignite', 'containers', 'cold milk',
];

// a friendly dispatcher: orange hi-vis vest, hard hat, holding a clipboard
function dispatcherMesh() {
  const m = new THREE.Mesh(mergeParts([
    { geo: B(0.32, 0.8, 0.36), color: 0x33405c, y: 0.78 },                 // legs
    { geo: B(0.84, 1.0, 0.46), color: 0x2b6fb0, y: 1.78 },                 // blue shirt
    { geo: B(0.9, 0.62, 0.5), color: 0xff8c1a, y: 1.66 },                  // hi-vis vest
    { geo: B(0.92, 0.14, 0.52), color: 0xf2e23a, y: 1.92 },                // reflective band
    { geo: B(0.26, 0.85, 0.3), color: 0x2b6fb0, x: -0.55, y: 1.7 },        // arms
    { geo: B(0.26, 0.85, 0.3), color: 0x2b6fb0, x: 0.55, y: 1.7 },
    { geo: B(0.62, 0.58, 0.58), color: 0xf0c49a, y: 2.6 },                 // head
    { geo: B(0.7, 0.26, 0.7), color: 0xf2c12e, y: 2.96 },                  // hard hat
    { geo: B(0.5, 0.4, 0.07), color: 0xead9b0, y: 1.86, z: 0.32, rx: -0.4 }, // clipboard
    { geo: B(0.46, 0.04, 0.05), color: 0x2b2b2e, y: 1.94, z: 0.5, rx: -0.4 }, // clip
  ]), PART_MAT);
  m.castShadow = true;
  return m;
}

export function buildJobs(scene, stations) {
  const dispatchers = [];
  // spread dispatchers across the map: up to 8 stations, evenly sampled
  const want = Math.min(8, stations.length);
  const step = Math.max(1, Math.floor(stations.length / want));
  const chosen = [];
  for (let i = 0; i < stations.length && chosen.length < want; i += step) chosen.push(stations[i]);

  chosen.forEach((st, i) => {
    // a platform frame, like people.js: along the track + across the deck
    const tan = new THREE.Vector3();
    st.table.tanAt(st.s, tan);
    const tl = Math.hypot(tan.x, tan.z) || 1;
    const ax = tan.x / tl, az = tan.z / tl;
    const px = az, pz = -ax;                       // across the platform
    const pos = new THREE.Vector3();
    st.table.posAt(st.s, pos);
    const topY = pos.y + 0.5;                       // platform deck height
    // stand near one end of the platform, on the deck, off to the side
    const along = -9, lat = 1.3;
    const wx = st.x + ax * along + px * lat;
    const wz = st.z + az * along + pz * lat;
    const gy = Math.max(heightAt(wx, wz), topY);

    const mesh = dispatcherMesh();
    mesh.position.set(wx, gy, wz);
    mesh.rotation.y = Math.atan2(px, pz);          // face out across the platform
    scene.add(mesh);
    dispatchers.push({ name: st.name, x: wx, z: wz, mesh, baseY: gy, phase: i * 1.7 });
  });

  // pick a random destination station (not the one you're standing at), a cargo,
  // and a coin reward scaled by how far the haul is
  function offerJob(fromName) {
    const dests = stations.filter(s => s.name !== fromName);
    if (!dests.length) return null;
    const from = stations.find(s => s.name === fromName) || stations[0];
    const to = dests[Math.floor(Math.random() * dests.length)];
    const cargo = CARGOES[Math.floor(Math.random() * CARGOES.length)];
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    const reward = Math.min(85, Math.max(15, Math.round(dist / 40))) + 10;
    return { fromName, toName: to.name, toX: to.x, toZ: to.z, cargo, reward };
  }

  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < dispatchers.length; i++) {
      const d = dispatchers[i];
      d.mesh.position.y = d.baseY + Math.abs(Math.sin(t * 1.1 + d.phase)) * 0.05;
      d.mesh.rotation.y += Math.sin(t * 0.5 + d.phase) * 0.0012;
    }
  }

  return { update, dispatchers, offerJob };
}
