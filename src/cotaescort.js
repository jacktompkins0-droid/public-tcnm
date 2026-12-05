// cotaescort.js — the F1 drivers' police escort between the Four Seasons in downtown Austin and COTA.
// On race weekend mornings the drivers are driven up the COTA road to the circuit's drop-off, and back in the evening:
// two Austin police cars in front with their lights going, three black SUVs with the drivers, one police car behind.
// When it runs: cotaweekend.js says (cotaFx.weekend.drivers is 'toCircuit' or 'toHotel'); the convoy is placed by how
// far through that trip the game clock is, so it is always where the clock says, even after a time jump. Without the
// weekend module it runs every day at 7:30 AM and 5:00 PM.
// The way is the Cybercabs' street graph (taxi.js path()), so it keeps to the right-hand lane like they do; it waits
// with everyone else when a level crossing's gates are down only in the sense that the trip's time allows for it
// (the gates are not checked: the drive is on the clock).
import * as THREE from 'three';
import { buildRoadCar } from './gfx/roadcar.js';

const HOTEL = { x: 1955, z: 720 };          // the Four Seasons' front, on the street along the lake (taxi.js TAXI_PLACES)
const CITY_V = 12, ROAD_V = 25;             // m/s: through downtown, out on the road
const GAP = 16;                             // metres between the cars

export function buildCotaEscort(scene, { heightAt, roadY = () => null, path, end }) {
  const kinds = [['police', 0xf4f5f6], ['police', 0xf4f5f6], ['suv', 0x111214], ['suv', 0x111214], ['suv', 0x111214], ['police', 0xf4f5f6]];
  const lampRed = new THREE.MeshBasicMaterial({ color: 0xff2a1e, toneMapped: false }), lampBlue = new THREE.MeshBasicMaterial({ color: 0x2a6bff, toneMapped: false }), lampOff = new THREE.MeshBasicMaterial({ color: 0x1c1d22 });
  const lampGeo = new THREE.BoxGeometry(0.3, 0.09, 0.16);
  const cars = kinds.map(([type, color]) => {
    const g = buildRoadCar({ type, color });
    g.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
    const lamps = [];
    if (type === 'police') for (const s of [-1, 1]) { const m = new THREE.Mesh(lampGeo, lampOff); m.position.set(s * 0.32, 1.585, -0.12); g.add(m); lamps.push({ m, side: s }); }   // over the light bar's two ends
    g.visible = false; scene.add(g);
    return { g, lamps, type };
  });

  // a trip: the lane points, with the time it takes to reach each (slow downtown, quick on the road)
  function plan(x0, z0, x1, z1) {
    const { pts, hw } = path(x0, z0, x1, z1);
    // round the corners a little (Chaikin), so the cars turn on an arc instead of a point
    let P = pts.map((p, i) => [p[0], p[1], hw[i] || hw[i + 1] ? 1 : 0]);
    for (let it = 0; it < 2; it++) {
      const Q = [P[0]];
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2]], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, b[2]]); }
      Q.push(P[P.length - 1]); P = Q;
    }
    const s = [0], t = [0];
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); s.push(s[i - 1] + d); t.push(t[i - 1] + d / (P[i][2] && P[i - 1][2] ? ROAD_V : CITY_V)); }
    return { P, s, t, L: s[s.length - 1], T: t[t.length - 1] };
  }
  const there = plan(HOTEL.x, HOTEL.z, end.x, end.z), back = plan(end.x, end.z, HOTEL.x, HOTEL.z);
  const at = (tr, sv, out) => {                                   // the point and heading at distance sv along a trip
    const s = tr.s; let lo = 0, hi = s.length - 1;
    sv = Math.max(0, Math.min(tr.L, sv));
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= sv) lo = m; else hi = m; }
    const a = tr.P[lo], b = tr.P[hi], u = (sv - s[lo]) / Math.max(1e-6, s[hi] - s[lo]);
    out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  };
  const sAtTime = (tr, tv) => {                                   // distance gone after tv seconds of driving
    const t = tr.t; let lo = 0, hi = t.length - 1;
    if (tv <= 0) return 0; if (tv >= tr.T) return tr.L;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= tv) lo = m; else hi = m; }
    return tr.s[lo] + (tr.s[hi] - tr.s[lo]) * (tv - t[lo]) / Math.max(1e-6, t[hi] - t[lo]);
  };

  const _p = { x: 0, z: 0, yaw: 0 };
  let flash = 0, shown = false, last = null;
  // which: 'toCircuit' | 'toHotel' | null; k: 0..1 how far through the trip's time window
  function update(dt, which, k, camX, camZ) {
    const tr = which === 'toCircuit' ? there : which === 'toHotel' ? back : null;
    if (!tr) { if (shown) { for (const c of cars) c.g.visible = false; shown = false; } return; }
    // the whole convoy leaves the start and is all in at the end within the window: the lead car drives the trip
    // plus the length of the convoy, at the trip's own pace
    const span = GAP * (cars.length - 1), lead = sAtTime(tr, k * (tr.T + span / CITY_V)) + (k * (tr.T + span / CITY_V) > tr.T ? (k * (tr.T + span / CITY_V) - tr.T) * CITY_V : 0);
    flash += dt;
    const on = Math.floor(flash * 4) % 2;
    let near = false;
    cars.forEach((c, i) => {
      const s = Math.min(tr.L, lead - i * GAP);
      at(tr, Math.max(0, s), _p);
      c.g.position.set(_p.x, (roadY(_p.x, _p.z) ?? heightAt(_p.x, _p.z)) + 0.02, _p.z);
      c.g.rotation.y = _p.yaw;
      // still at the start before it sets off, parked at the end once in: only the moving part of the convoy shows
      c.g.visible = s > 0 && s < tr.L - 0.5;
      if (Math.hypot(_p.x - camX, _p.z - camZ) < 1600) near = true;
      for (const l of c.lamps) l.m.material = (on ^ (l.side > 0 ? 1 : 0)) ? (l.side > 0 ? lampBlue : lampRed) : lampOff;
    });
    if (!near) for (const c of cars) c.g.visible = false;
    shown = true; last = { which, lead: +lead.toFixed(1), L: +tr.L.toFixed(1) };
  }
  return {
    update, cars,
    get info() { return { last, there: { L: Math.round(there.L), T: Math.round(there.T) }, back: { L: Math.round(back.L), T: Math.round(back.T) } }; },
    // positions of the moving cars, so the Cybercabs keep back from them
    get obstacles() { return cars.filter((c) => c.g.visible).map((c, i) => ({ x: c.g.position.x, z: c.g.position.z, yaw: c.g.rotation.y, v: 10 })); },
  };
}
