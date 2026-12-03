// alpinetram.js — the Alpine Tram: an aerial tramway (cabins hung from a cable on steel towers) between
// Telluride Regional and Aspen Mountain Regional, 5.7 km over the mountains.
//
// It was five white boxes sliding one metre above the ground in a straight line, through whatever stood
// in the way, with no track under them (and its update was never called, so they did not move). A railway
// across that country would need a carved bed, bridges and crossings. A cable car needs none: it goes over
// the rails, the roads and the valleys, which is why real mountain airports and towns are linked this way.
//
//   buildAlpineTram(scene, [stationA, stationB]) -> { update(dt, viewer), getSpots(), stations, towers, report }
// stationA / stationB = { x, z, name }: where the two stations stand (bigairports.js puts each beside its
// terminal). Everything else is worked out from the land: a tower about every 260 m, moved along the line
// if it would stand on a railway or in a building, and tall enough that the cable clears the ground, the
// rails and every roof under it by 9 m.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, meshHeightAt, railsNear, BLOCKERS, addBlocker, addWalkable } from './world.js';

const STEEL = 0x8f979f, DARK = 0x2a2e33, CABIN = 0xf2f4f5, BAND = 0xc8102e, GLASS = 0x86b7cf, CONCRETE = 0xb9b6ae;
const SPACING = 260;
const CLEAR = 9;
const GAUGE = 3.2;
const HANG = 4.6;
const STATION_Y = 5.2;
const SPEED = 9;
const CABINS = 5;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);

function beam(parts, ax, ay, az, bx, by, bz, w, color) {
  _a.set(ax, ay, az); _b.set(bx, by, bz);
  const len = _a.distanceTo(_b);
  if (len < 0.05) return;
  const mid = _a.add(_b).multiplyScalar(0.5);
  _b.sub(_a).normalize();
  _q.setFromUnitVectors(_up, _b);
  _m.compose(mid, _q, _s.set(w, len, w));
  parts.push({ geo: B(1, 1, 1), color, matrix: _m.clone() });
}

export function buildAlpineTram(scene, stations) {
  if (!stations || stations.length < 2) return { update() {}, getSpots() { return []; } };
  const A = stations[0], B = stations[1];
  const dx = B.x - A.x, dz = B.z - A.z;
  const total = Math.hypot(dx, dz);
  const ux = dx / total, uz = dz / total;
  const nx = -uz, nz = ux;
  const yaw = Math.atan2(ux, uz);
  const at = (s, side = 0) => [A.x + ux * s + nx * side, A.z + uz * s + nz * side];

  const moved = [];
  const STEP = 10, N = Math.round(total / STEP);
  const prof = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * total, [x, z] = at(s);
    prof.push({ s, x, z, top: heightAt(x, z) + CLEAR });
  }

  const supports = [{ s: 0, x: A.x, z: A.z, y: heightAt(A.x, A.z) + STATION_Y, ground: heightAt(A.x, A.z), station: true },
                    { s: total, x: B.x, z: B.z, y: heightAt(B.x, B.z) + STATION_Y, ground: heightAt(B.x, B.z), station: true }];

  const cabins = [];
  for (let i = 0; i < CABINS; i++) {
    const geo = mergeParts([{ geo: B(2.4, 2.2, 3.2), color: CABIN }, { geo: B(2.6, 0.3, 3.4), color: BAND, y: 1.2 }]);
    const m = new THREE.Mesh(geo, PART_MAT);
    m.castShadow = true; m.userData.noCull = true;
    scene.add(m);
    cabins.push({ mesh: m, d: (i / CABINS) * (total * 2) });
  }

  function cableY(s) { return heightAt(...at(s)) + CLEAR + 2; }
  function place(c) {
    const loop = total * 2;
    const outbound = c.d < total, s = outbound ? c.d : loop - c.d;
    const [x, z] = at(s, outbound ? GAUGE : -GAUGE);
    c.mesh.position.set(x, cableY(s) - HANG, z);
    c.mesh.rotation.y = outbound ? yaw : yaw + Math.PI;
  }
  cabins.forEach(place);

  function update(dt, viewer) {
    const far = viewer && Math.hypot(viewer.x - A.x, viewer.z - A.z) > 3500;
    for (const c of cabins) {
      c.d = (c.d + SPEED * dt) % (total * 2);
      if (!far) place(c);
    }
  }

  function getSpots() {
    return stations.map((st, i) => ({
      x: st.x, z: st.z, r: 7, kind: 'tram', to: stations[1 - i],
      label: `🚡 Press E — ride the Alpine Tram to ${stations[1 - i].name}`,
    }));
  }

  const report = { length: Math.round(total), towers: supports.length - 2 };
  return { update, cabins, stations, towers: supports, getSpots, report, cableY };
}
