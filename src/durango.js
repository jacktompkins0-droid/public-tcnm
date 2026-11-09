// durango.js — Durango & Silverton: one mountain line, steam, diesel, and the night repair train.
import * as THREE from 'three';
import { DS_POINTS } from './route.js';
import { OpenTrack, buildTrackMeshes } from './track.js';
import { Train } from './train.js';
import { heightAt, addBlocker, resolveBlockers } from './world.js';

const CRUISE = 9;
const MAINT = 18;
const DWELL = 300;
const BUFFER = 300;

function sideOffset(ax, az, bx, bz, dist) {
  const dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1;
  return { x: (-dz / L) * dist, z: (dx / L) * dist };
}

export function buildDsTracks() {
  const table = new OpenTrack(DS_POINTS, 4096);
  const n = DS_POINTS.length;
  const a = DS_POINTS[n - 3], b = DS_POINTS[n - 2];
  const off = sideOffset(a[0], a[2], b[0], b[2], 9);
  const siding = new OpenTrack([
    [a[0] + off.x, a[1], a[2] + off.z],
    [b[0] + off.x, b[1], b[2] + off.z],
  ], 128, true);
  const tail = DS_POINTS[n - 1];
  const prev = DS_POINTS[n - 2];
  const dx = tail[0] - prev[0], dz = tail[2] - prev[2];
  const L = Math.hypot(dx, dz) || 1;
  const tx = dx / L, tz = dz / L;
  const wye = new OpenTrack([
    [tail[0], tail[1], tail[2]],
    [tail[0] + tx * 40 + (-tz) * 80, tail[1], tail[2] + tz * 40 + tx * 80],
    [prev[0] + (-tz) * 14, prev[1], prev[2] + tx * 14],
  ], 96, true);
  const p0 = DS_POINTS[0], p1 = DS_POINTS[1];
  const yards = [18, 32, 46, 60, 74].map((dist) => {
    const o = sideOffset(p0[0], p0[2], p1[0], p1[2], dist);
    return new OpenTrack([
      [p0[0] + o.x, p0[1], p0[2] + o.z],
      [p1[0] + o.x, p1[1], p1[2] + o.z],
    ], 64, true);
  });
  return { table, siding, wye, yards };
}

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function falls(scene, x, z, h, big) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const cliff = box(big ? 16 : 7, h, 3, 0x6a6e72, 0, h / 2, -2);
  const water = box(big ? 4 : 1.6, h * 0.92, 0.4, 0xf4fbff, 0, h * 0.45, 0.2);
  water.material.emissive = new THREE.Color(0x9ecfff);
  water.material.emissiveIntensity = 0.35;
  const pool = box(big ? 14 : 6, 0.3, big ? 8 : 4, 0x7eb6d6, 0, 0.2, 3);
  g.add(cliff, water, pool);
  scene.add(g);
  return g;
}

function people(scene, x, z, yaw) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Group();
    p.add(box(0.45, 0.7, 0.3, i % 2 ? 0x2a4a7a : 0x8a3030, 0, 1.15, 0));
    p.add(box(0.32, 0.32, 0.32, 0xf0c49a, 0, 1.65, 0));
    p.position.set((i - 1.5) * 1.1, 0, 0);
    g.add(p);
  }
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scene.add(g);
}

function trail(scene, pts) {
  const trees = [];
  const geo = new THREE.ConeGeometry(1.1, 4.2, 6);
  const mat = new THREE.MeshLambertMaterial({ color: 0x1d4a28 });
  const trunk = new THREE.CylinderGeometry(0.18, 0.22, 1.4, 5);
  const tmat = new THREE.MeshLambertMaterial({ color: 0x5a3a22 });
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const L = Math.hypot(dx, dz) || 1;
    const px = -dz / L, pz = dx / L;
    const y = heightAt(p[0], p[1]);
    for (const s of [-1, 1]) {
      const tree = new THREE.Mesh(geo, mat);
      tree.position.set(p[0] + px * 1.7 * s, y + 2.4, p[1] + pz * 1.7 * s);
      scene.add(tree);
      const tr = new THREE.Mesh(trunk, tmat);
      tr.position.set(tree.position.x, y + 0.7, tree.position.z);
      scene.add(tr);
      addBlocker(tree.position.x, tree.position.z, 0, 0.7, 0.7, y + 4);
    }
    trees.push(p);
  }
  return pts;
}

function vehicleMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'atv') {
    g.add(box(1.15, 0.45, 1.9, 0xd2a31a, 0, 0.7, 0));
    g.add(box(0.7, 0.35, 0.5, 0x222, 0, 1.05, 0.3));
    g.add(box(0.35, 0.35, 0.2, 0x111, 0.62, 0.4, 0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, -0.62, 0.4, 0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, 0.62, 0.4, -0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, -0.62, 0.4, -0.7));
  } else if (kind === 'crane') {
    g.add(box(2.2, 0.8, 4.2, 0xf2c12e, 0, 0.9, 0));
    g.add(box(0.3, 3.2, 0.3, 0x333, 0, 2.6, -1.2));
    g.add(box(0.25, 0.25, 3.4, 0x555, 0, 4.1, 0.2));
  } else {
    g.add(box(2.4, 0.9, 3.4, 0xe07a12, 0, 0.9, 0));
    g.add(box(2.5, 0.7, 0.5, 0x333, 0, 0.7, 1.8));
  }
  return g;
}

function flatcar(load) {
  const group = new THREE.Group();
  group.add(box(2.6, 0.35, 11, 0x333, 0, 1.0, 0));
  if (load) {
    load.position.set(0, 1.5, 0);
    group.add(load);
  }
  return { group, wheels: [], length: 12, bogieSpacing: 8, topY: 2.2, load };
}

export function startDurango(ctx) {
  const { scene, tracks, trains, makeSteam, makeDiesel, toast, nightness, setMode, player } = ctx;
  const { table, siding, wye, yards } = tracks;
  scene.add(buildTrackMeshes(table, { closed: false }));
  scene.add(buildTrackMeshes(siding, { closed: false }));
  scene.add(buildTrackMeshes(wye, { closed: false }));
  for (const y of yards) scene.add(buildTrackMeshes(y, { closed: false }));

  const sSilver = table.closestS(-13400, -4100);
  const sRock = table.closestS(-7300, -2350);
  const sCasc = table.closestS(-9700, -2300);
  const sNeed = table.closestS(-11800, -3200);
  const stops = [
    { name: 'Durango', s: 80 },
    { name: 'Rockwood', s: sRock },
    { name: 'Cascade', s: sCasc },
    { name: 'Needleton', s: sNeed },
    { name: 'Silverton', s: sSilver },
  ];

  falls(scene, -8100, -2520, 16, false);
  falls(scene, -9680, -2260, 34, true);
  falls(scene, -11120, -2900, 14, false);

  const pRock = new THREE.Vector3();
  const pNeed = new THREE.Vector3();
  table.posAt(sRock, pRock);
  table.posAt(sNeed, pNeed);
  people(scene, pRock.x + 8, pRock.z, 0.4);
  people(scene, pNeed.x + 8, pNeed.z, 1.2);
  const trailA = trailPath(pRock.x, pRock.z, 0.8);
  const trailB = trailPath(pNeed.x, pNeed.z, 2.1);
  const trails = [trail(scene, trailA), trail(scene, trailB)];

  function spawn(name, cars, track, s, def) {
    const train = new Train(name, track, cars, s, { maxSpeed: 16 });
    train.addToScene(scene);
    const entry = {
      train, controller: null, permanent: true,
      def: { id: def.id, name, desc: def.desc, color: def.color, cruise: CRUISE },
      dsAi: true,
    };
    trains.push(entry);
    return entry;
  }

  const steam = spawn('Durango & Silverton', makeSteam(), yards[3], yards[3].L * 0.55, {
    id: 'durango', desc: 'Steam to Silverton', color: '#2b2b2e',
  });
  const diesel = spawn('Rio Grande Diesel', makeDiesel(), siding, siding.L * 0.55, {
    id: 'dsdiesel', desc: 'Yellow and silver', color: '#f6c211',
  });
  const atv = vehicleMesh('atv');
  const crane = vehicleMesh('crane');
  const dozer = vehicleMesh('dozer');
  const maintCars = makeDiesel();
  const flats = [flatcar(atv), flatcar(crane), flatcar(dozer)];
  const maint = spawn('Durango Repair', [...maintCars, ...flats], yards[2], yards[2].L * 0.55, {
    id: 'dsmaint', desc: 'Clears the line at night', color: '#f2c12e',
  });
  spawn('Yard Steam', makeSteam(), yards[0], yards[0].L * 0.55, {
    id: 'dsyard1', desc: 'Waiting in the Durango yard', color: '#2b2b2e',
  });
  spawn('Yard Diesel', makeDiesel(), yards[1], yards[1].L * 0.55, {
    id: 'dsyard2', desc: 'Waiting in the Durango yard', color: '#f6c211',
  });

  const gear = [
    { id: 'atv', mesh: atv, home: flats[0], loose: false, yaw: 0 },
    { id: 'crane', mesh: crane, home: flats[1], loose: false, yaw: 0 },
    { id: 'dozer', mesh: dozer, home: flats[2], loose: false, yaw: 0 },
  ];

  let step = 0;
  let timer = 0;
  let hold = 0;
  let nextUp = 0;
  let nextDown = 0;
  let leftSilver = 0;
  let summonS = 0;
  let wantSummon = false;
  let driving = null;
  let trailToast = 0;
  const plan = [
    'maintClear', 'steamUp', 'steamDwell', 'steamWye', 'runDown',
    'dieselUp', 'maintClear', 'steamUp', 'steamDwell', 'steamWye', 'runDown',
    'rest',
  ];

  function put(entry, track, s, v) {
    entry.train.track = track;
    entry.train.sFront = Math.max(entry.train.length + 8, Math.min(track.L - 12, s));
    entry.train.v = v;
    entry.train.throttleNotch = 0;
    entry.train.place();
  }
  function leadsUp(train) {
    return train.cars.findIndex((c) => c.isLoco) === 0 && !train.flipped;
  }
  function turnAround(train) {
    train.cars.reverse();
    train.carOffsets = [];
    let off = 0;
    let total = 0;
    for (const c of train.cars) {
      train.carOffsets.push(off + c.length / 2);
      off += c.length + 1;
      total += c.length + 1;
    }
    train.length = total - 1;
    train.flipped = !train.flipped;
    if (!train._locoBound) {
      Object.defineProperty(train, 'loco', {
        configurable: true,
        get() { return this.cars.find((c) => c.isLoco) || this.cars[0]; },
      });
      train._locoBound = true;
    }
    train.place();
  }
  function face(entry, dir) {
    const up = leadsUp(entry.train);
    if (dir > 0 && !up) turnAround(entry.train);
    if (dir < 0 && up) turnAround(entry.train);
  }
  function move(entry, target, speed, dt) {
    const tr = entry.train;
    const d = target - tr.sFront;
    if (Math.abs(d) < 3) { tr.v = 0; tr.update(dt); return true; }
    const dir = Math.sign(d);
    face(entry, dir);
    let gap = 1e9;
    for (const e of trains) {
      if (e === entry || e.train.track !== tr.track) continue;
      const g = dir > 0 ? e.train.sRear - tr.sFront : tr.sRear - e.train.sFront;
      if (g > 0 && g < gap) gap = g;
    }
    if (gap < 48) { tr.v = 0; tr.update(dt); return false; }
    tr.throttleNotch = 0;
    tr.v = dir * Math.min(speed, Math.max(2, Math.abs(d) * 0.12));
    tr.update(dt);
    return false;
  }
  function park(entry, yard) {
    put(entry, yard, yard.L * 0.55, 0);
  }
  function mainClear(except) {
    for (const e of [steam, diesel, maint]) {
      if (e === except) continue;
      if (e.train.track === table) return false;
    }
    return true;
  }
  function where(entry) {
    const tr = entry.train;
    if (tr.track === siding) return 'parked at Silverton';
    if (tr.track === table) {
      if (Math.abs(tr.v) < 0.4) return 'stopped on the line';
      return tr.v >= 0 ? 'going up to Silverton' : 'coming down to Durango';
    }
    return 'in the Durango yard';
  }

  function tick(dt) {
    const phase = plan[step] || 'rest';
    const st = steam.train;
    const di = diesel.train;
    const mt = maint.train;
    if (phase === 'rest' && wantSummon) {
      // one extra clear after the day's trips, then sit again
      if (mt.track !== table) {
        if (!mainClear(maint)) return;
        put(maint, table, mt.length + 60, 0);
        return;
      }
      if (summonS > 80 && Math.abs(mt.sFront - summonS) > 30) {
        move(maint, summonS, MAINT, dt);
        return;
      }
      if (summonS > 80) {
        summonS = 0;
        toast('Repair train is here. Tree trimming, not for real. Press E to unload.');
      }
      if (!mt._back) {
        if (move(maint, sSilver - 40, MAINT, dt)) mt._back = true;
      } else if (move(maint, mt.length + 60, MAINT, dt)) {
        mt._back = false;
        wantSummon = false;
        park(maint, yards[2]);
      }
      return;
    }
    if (phase === 'maintClear') {
      if (mt.track !== table) {
        if (!mainClear(maint)) return;
        put(maint, table, mt.length + 60, 0);
        return;
      }
      if (wantSummon && summonS > 80 && Math.abs(mt.sFront - summonS) > 30) {
        move(maint, summonS, MAINT, dt);
        return;
      }
      if (wantSummon && summonS > 80) {
        summonS = 0;
        wantSummon = false;
        toast('Repair train is here. Tree trimming, not for real. Press E to unload.');
      }
      if (!mt._back) {
        if (move(maint, sSilver - 40, MAINT, dt)) mt._back = true;
      } else if (move(maint, mt.length + 60, MAINT, dt)) {
        mt._back = false;
        park(maint, yards[2]);
        step++;
      }
    } else if (phase === 'steamUp') {
      if (hold > 0) { st.v = 0; st.update(dt); hold -= dt; return; }
      if (!mainClear(steam)) return;
      if (st.track !== table) { put(steam, table, st.length + 80, 0); return; }
      const ups = [sRock, sCasc, sNeed, sSilver];
      const target = ups[Math.min(nextUp, ups.length - 1)];
      if (move(steam, target, CRUISE, dt)) {
        if (nextUp >= ups.length - 1) { nextUp = 0; step++; timer = DWELL; }
        else { nextUp++; hold = 25; }
      }
    } else if (phase === 'steamDwell') {
      st.v = 0; st.update(dt);
      timer -= dt;
      if (timer <= 0) step++;
    } else if (phase === 'steamWye') {
      if (st.sFront < table.L - 50) move(steam, table.L - 40, 5, dt);
      else {
        st.v = 0;
        face(steam, -1);
        leftSilver = 0;
        nextDown = 0;
        hold = 0;
        step++;
        toast('Steam is turned on the wye. It backs down to Durango.');
      }
    } else if (phase === 'runDown') {
      leftSilver += dt;
      if (hold > 0 && st.track === table) { st.v = 0; st.update(dt); hold -= dt; return; }
      const downs = [sNeed, sCasc, sRock];
      if (st.track === table) {
        const stop = downs[nextDown];
        if (stop && st.sFront > stop + 8) {
          if (move(steam, stop, CRUISE, dt)) { nextDown++; hold = 25; }
        } else if (move(steam, st.length + 70, CRUISE, dt)) park(steam, yards[3]);
      }
      if (leftSilver >= BUFFER && di.track === siding) {
        put(diesel, table, Math.max(di.length + 40, sSilver - 25), 0);
        face(diesel, -1);
      }
      if (di.track === table) {
        if (move(diesel, di.length + 70, CRUISE, dt)) park(diesel, yards[4]);
      }
      if (st.track === yards[3] && di.track === yards[4]) step++;
    } else if (phase === 'dieselUp') {
      if (!mainClear(diesel)) return;
      if (di.track !== table) { put(diesel, table, di.length + 70, 0); return; }
      if (move(diesel, sSilver - 16, CRUISE, dt)) {
        put(diesel, siding, siding.L * 0.55, 0);
        step++;
      }
    }
  }

  function onTrail(x, z, id) {
    for (const pts of trails) {
      for (const p of pts) {
        if (Math.hypot(p[0] - x, p[1] - z) < 3.2) return id === 'atv';
      }
    }
    return true;
  }

  return {
    table,
    stops,
    get driving() { return driving; },
    update(dt) { tick(dt); },
    rows() {
      const phase = plan[step] || 'rest';
      const note = phase === 'rest'
        ? 'Both trains are done for today. Two trips each. Tap D to close.'
        : 'They take turns so they never meet head-on. Tap D to close.';
      return {
        phase,
        steam: where(steam),
        diesel: where(diesel),
        note,
      };
    },
    summon() {
      if (nightness() < 0.45) {
        toast('The repair train only comes at night. It is for tree trimming, not for real.');
        return;
      }
      const pos = new THREE.Vector3();
      player.worldPos(pos);
      summonS = table.closestS(pos.x, pos.z);
      wantSummon = true;
      const phase = plan[step] || 'rest';
      if (phase === 'rest') {
        toast('Repair train is coming. Tree trimming, not for real.');
      } else if (phase === 'maintClear') {
        toast('Repair train is already out. It will stop by you.');
      } else {
        toast('The line has a train on it. The repair train comes after the diesel and before the steam.');
      }
    },
    scan(x, z) {
      if (Math.abs(maint.train.v) < 0.4) {
        const p = maint.train.loco.group.position;
        if (Math.hypot(p.x - x, p.z - z) < 14) {
          return {
            label: 'Press E — unload the repair truck, crane, and bulldozer',
            go: () => {
              for (const g of gear) {
                if (g.loose) continue;
                g.home.group.remove(g.mesh);
                scene.add(g.mesh);
                const lp = maint.train.loco.group.position;
                g.mesh.position.set(lp.x + 8 + gear.indexOf(g) * 4, heightAt(lp.x, lp.z), lp.z + 6);
                g.loose = true;
              }
              toast('Unloaded. The 4-wheeler can use the hiking trails. The crane and bulldozer stay off them.');
            },
          };
        }
      }
      const at = gear[0];
      if (at.loose && Math.hypot(at.mesh.position.x - x, at.mesh.position.z - z) < 4) {
        return {
          label: 'Press E — drive the repair truck',
          go: () => { driving = 'atv'; setMode('atv'); player.group.visible = false; },
        };
      }
      return null;
    },
    drive(dt, keys, camFwd) {
      const at = gear[0];
      if (!at.loose) { driving = null; return; }
      let turn = 0, gas = 0;
      if (keys.has('KeyA')) turn += 1;
      if (keys.has('KeyD')) turn -= 1;
      if (keys.has('KeyW')) gas += 1;
      if (keys.has('KeyS')) gas -= 1;
      at.yaw += turn * dt * 1.6;
      const sp = gas * 12 * dt;
      const nx = at.mesh.position.x + Math.sin(at.yaw) * sp;
      const nz = at.mesh.position.z + Math.cos(at.yaw) * sp;
      if (!onTrail(nx, nz, 'atv') && onTrail(at.mesh.position.x, at.mesh.position.z, 'atv')) {
        toast('Only the repair truck can use the trail.');
        return at.yaw;
      }
      at.mesh.position.x = nx;
      at.mesh.position.z = nz;
      at.mesh.position.y = heightAt(nx, nz);
      at.mesh.rotation.y = at.yaw;
      const pos = at.mesh.position;
      resolveBlockers(pos, 0.45);
      return at.yaw;
    },
    hopOff() {
      driving = null;
      const at = gear[0];
      player.group.visible = true;
      player.spawn(at.mesh.position.x + 2, at.mesh.position.z + 2);
      setMode('walk');
    },
    focus(out) {
      const at = gear[0];
      return out.set(at.mesh.position.x, at.mesh.position.y + 1.2, at.mesh.position.z);
    },
    blockIfNeeded(id, x, z, back) {
      if (!onTrail(x, z, id)) {
        back();
        const now = performance.now();
        if (now - trailToast > 4000) {
          trailToast = now;
          toast('That trail is for walking, or the Durango repair truck.');
        }
      }
    },
  };
}

function trailPath(x, z, seed) {
  const pts = [];
  let px = x + 10, pz = z + 6;
  let ang = seed;
  for (let i = 0; i < 70; i++) {
    ang += Math.sin(i * 0.35 + seed) * 0.35;
    px += Math.cos(ang) * 8;
    pz += Math.sin(ang) * 8;
    pts.push([px, pz]);
  }
  return pts;
}
