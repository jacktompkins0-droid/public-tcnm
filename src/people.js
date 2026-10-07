// people.js — little low-poly people who wait at stations and ride trains.
// Blocky minifigs (~1.5m, 60% of player scale) idle on platforms, wave at
// passing trains, and board stopped ones. One merged body mesh + one small
// pivoting arm mesh per person — both share PART_MAT.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt } from './world.js';

const MAX_PEOPLE = 24;
const THINK_RADIUS_SQ = 250 * 250; // beyond this from player: skip think logic
const WAVE_RADIUS_SQ = 25 * 25;
const BOARD_RADIUS_SQ = 18 * 18;

// cheerful palette
const SHIRTS = [0xe05a4e, 0xf2b034, 0x4e9fdd, 0x67bb4d, 0xe78ac3, 0xf2ede0, 0xff8c42, 0x9b6fc3];
const DRESSES = [0xff6fb5, 0xe78ac3, 0x9b6fc3, 0xf2b034, 0x4e9fdd, 0xff8c42, 0xf5a0c8];
const PANTS = [0x3a4a6b, 0x5b4632, 0x4d4d4d, 0x7a8a99, 0x2e5d3e];
const SHOES = [0xf5f5f5, 0x2a2a30, 0xe78ac3, 0xd94f3d, 0x5b4632];
const SKINS = [0xf0c8a0, 0xe0b184, 0xd9a066, 0xa9744f, 0x8a5a3b];
const CAPS = [0xd94f3d, 0x2e5d3e, 0x3e5d8a, 0xf2b034, 0xf5f5f5, 0x444444, 0xe78ac3];
const HAIR = [0x2a1a10, 0x6b3a1e, 0xc48a3a, 0x1a1a1e, 0x8b4513, 0xd4a574, 0xe05a4e];

// states
const IDLE = 0, SHUFFLE = 1, BOARDING = 2, SHRINK = 3, ABOARD = 4, SPAWNING = 5;

// reusable temps — no per-frame allocations
const _a = new THREE.Vector3();
const _tan = new THREE.Vector3();

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// merged body: legs + torso + left arm + head + cap/hair (front is +z)
// c.outfit: 'pants' | 'dress' · c.hair: 'cap' | 'long'
function personGeo(c) {
  const parts = [];
  if (c.outfit === 'dress') {
    // short shoes under a flared dress
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.22, 0.18), color: c.pants, x: -0.09, y: 0.11 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.22, 0.18), color: c.pants, x: 0.09, y: 0.11 });
    parts.push({ geo: new THREE.BoxGeometry(0.46, 0.40, 0.26), color: c.shirt, y: 0.90 }); // bodice
    parts.push({ geo: new THREE.BoxGeometry(0.58, 0.38, 0.34), color: c.shirt, y: 0.58 }); // mid skirt
    parts.push({ geo: new THREE.BoxGeometry(0.68, 0.28, 0.40), color: c.shirt, y: 0.32 }); // hem
  } else {
    parts.push({ geo: new THREE.BoxGeometry(0.17, 0.55, 0.20), color: c.pants, x: -0.105, y: 0.275 });
    parts.push({ geo: new THREE.BoxGeometry(0.17, 0.55, 0.20), color: c.pants, x: 0.105, y: 0.275 });
    parts.push({ geo: new THREE.BoxGeometry(0.46, 0.55, 0.26), color: c.shirt, y: 0.825 });
  }
  parts.push({ geo: new THREE.BoxGeometry(0.12, 0.34, 0.14), color: c.shirt, x: -0.30, y: 0.90 }); // left sleeve
  parts.push({ geo: new THREE.BoxGeometry(0.11, 0.16, 0.12), color: c.skin, x: -0.30, y: 0.66 });  // left hand
  parts.push({ geo: new THREE.BoxGeometry(0.30, 0.30, 0.28), color: c.skin, y: 1.27 });            // head
  if (c.hair === 'long') {
    // long hair: top + back cascade + side locks
    parts.push({ geo: new THREE.BoxGeometry(0.34, 0.12, 0.32), color: c.cap, y: 1.46 });
    parts.push({ geo: new THREE.BoxGeometry(0.34, 0.32, 0.12), color: c.cap, y: 1.28, z: -0.16 });
    parts.push({ geo: new THREE.BoxGeometry(0.32, 0.38, 0.11), color: c.cap, y: 1.05, z: -0.15 });
    parts.push({ geo: new THREE.BoxGeometry(0.10, 0.36, 0.16), color: c.cap, x: -0.20, y: 1.12 });
    parts.push({ geo: new THREE.BoxGeometry(0.10, 0.36, 0.16), color: c.cap, x: 0.20, y: 1.12 });
  } else {
    parts.push({ geo: new THREE.BoxGeometry(0.34, 0.09, 0.32), color: c.cap, y: 1.45 });             // cap
    parts.push({ geo: new THREE.BoxGeometry(0.30, 0.045, 0.18), color: c.cap, y: 1.43, z: 0.23 });   // brim
  }
  if (c.prop === 'suitcase') {
    parts.push({ geo: new THREE.BoxGeometry(0.36, 0.28, 0.12), color: 0x8a5a3b, x: -0.30, y: 0.36 });
    parts.push({ geo: new THREE.BoxGeometry(0.37, 0.05, 0.13), color: 0xd8c9a8, x: -0.30, y: 0.36 });
  }
  return mergeParts(parts);
}

// right arm, modeled hanging down from a shoulder pivot at the origin
function armGeo(c) {
  const parts = [
    { geo: new THREE.BoxGeometry(0.12, 0.34, 0.14), color: c.shirt, y: -0.15 },
    { geo: new THREE.BoxGeometry(0.11, 0.14, 0.12), color: c.skin, y: -0.37 },
  ];
  if (c.prop === 'camera') {
    parts.push({ geo: new THREE.BoxGeometry(0.20, 0.13, 0.12), color: 0x3b3b3b, y: -0.50 });
    parts.push({ geo: new THREE.BoxGeometry(0.07, 0.07, 0.05), color: 0x9fd8f0, y: -0.50, z: 0.08 });
  }
  return mergeParts(parts);
}

function rollColors(rng, prop) {
  // about 40% of platform people wear a dress + long hair (girl-mode variety)
  const dressy = rng() < 0.40;
  const longHair = dressy || rng() < 0.15;
  return {
    shirt: pick(rng, dressy ? DRESSES : SHIRTS),
    pants: pick(rng, dressy ? SHOES : PANTS),
    skin: pick(rng, SKINS),
    cap: pick(rng, longHair ? HAIR : CAPS),
    prop,
    outfit: dressy ? 'dress' : 'pants',
    hair: longHair ? 'long' : 'cap',
  };
}

export function buildPeople(scene, stations) {
  const people = [];
  const rng = mulberry32(0x7CC0);
  const trainCache = []; // { pos: Vector3, v } per entry, grown lazily
  let time = 0;

  // precompute platform frames: origin = platform center, axis = along track
  for (const st of stations) {
    if (people.length >= MAX_PEOPLE) break;
    st.table.tanAt(st.s, _tan);
    const tl = Math.hypot(_tan.x, _tan.z) || 1;
    const ax = _tan.x / tl, az = _tan.z / tl;
    st.table.posAt(st.s, _a);
    const frame = {
      x: st.x, z: st.z,
      ax, az,            // along the platform
      px: az, pz: -ax,   // across the platform
      topY: _a.y + 0.5,  // platform deck height (matches structures.js)
    };
    const count = 2 + Math.floor(rng() * 3); // 2-4 per station
    for (let i = 0; i < count && people.length < MAX_PEOPLE; i++) {
      let prop = null;
      if (i === 0 && st.name.indexOf('Bandera') >= 0) prop = 'suitcase';
      if (i === 0 && st.name.indexOf('Eagle') >= 0) prop = 'camera';
      people.push(makePerson(frame, prop));
    }
  }

  function localToWorld(frame, along, lat, out) {
    out.x = frame.x + frame.ax * along + frame.px * lat;
    out.z = frame.z + frame.az * along + frame.pz * lat;
    return out;
  }

  function makePerson(frame, prop) {
    const c = rollColors(rng, prop);
    const group = new THREE.Group();
    const body = new THREE.Mesh(personGeo(c), PART_MAT);
    body.castShadow = true;
    body.receiveShadow = true;
    const armPivot = new THREE.Group();
    armPivot.position.set(0.30, 1.02, 0);
    const arm = new THREE.Mesh(armGeo(c), PART_MAT);
    arm.castShadow = true;
    armPivot.add(arm);
    group.add(body);
    group.add(armPivot);

    const along = -12 + rng() * 24;       // scatter ±12m along the platform
    const lat = -1.1 + rng() * 2.2;       // stay on the 4.2m-wide deck
    localToWorld(frame, along, lat, _a);
    // platform deck floats above terrain — stand on whichever is higher
    const gy = Math.max(heightAt(_a.x, _a.z), frame.topY);
    group.position.set(_a.x, gy, _a.z);
    const yaw = rng() * Math.PI * 2;
    group.rotation.y = yaw;
    scene.add(group);

    return {
      group, body, arm, armPivot, frame, prop,
      along, lat,
      tx: _a.x, tz: _a.z,          // walk target (world)
      groundY: gy,
      yaw, targetYaw: yaw,
      state: IDLE,
      thinkT: 1 + rng() * 4,
      hopT: -1,
      waveT: 0, waveCool: rng() * 4, armRaise: 0,
      stopT: 0,
      boardEntry: null, boardCar: null,
      respawnT: -1,
      scaleV: 1,
      moving: false,
      phase: rng() * 10,
    };
  }

  function respawn(p) {
    const c = rollColors(rng, p.prop); // fresh outfit, same prop
    p.body.geometry.dispose();
    p.body.geometry = personGeo(c);
    p.arm.geometry.dispose();
    p.arm.geometry = armGeo(c);
    p.along = -12 + rng() * 24;
    p.lat = -1.1 + rng() * 2.2;
    localToWorld(p.frame, p.along, p.lat, _a);
    p.groundY = Math.max(heightAt(_a.x, _a.z), p.frame.topY);
    p.group.position.set(_a.x, p.groundY, _a.z);
    p.tx = _a.x; p.tz = _a.z;
    p.yaw = p.targetYaw = rng() * Math.PI * 2;
    p.group.rotation.y = p.yaw;
    p.state = SPAWNING;
    p.scaleV = 0;
    p.group.scale.setScalar(0.001);
    p.group.visible = true;
    p.boardEntry = null; p.boardCar = null;
    p.stopT = 0; p.waveT = 0; p.armRaise = 0; p.hopT = -1;
    p.thinkT = 1 + rng() * 3;
  }

  // returns true when arrived
  function walkStep(p, dt, speed, arriveDist) {
    const g = p.group.position;
    const dx = p.tx - g.x, dz = p.tz - g.z;
    const d = Math.hypot(dx, dz);
    if (d < arriveDist) return true;
    const step = Math.min(speed * dt, d);
    g.x += (dx / d) * step;
    g.z += (dz / d) * step;
    p.targetYaw = Math.atan2(dx, dz);
    p.moving = true;
    return false;
  }

  function idleThink(p, dt) {
    if (p.waveT > 0) return; // stand still while waving
    p.thinkT -= dt;
    if (p.thinkT > 0) return;
    const r = rng();
    if (r < 0.5) {
      p.targetYaw = rng() * Math.PI * 2;            // look around
      p.thinkT = 2 + rng() * 4;
    } else if (r < 0.75) {
      p.hopT = 0.0001;                              // tiny hop
      p.thinkT = 1.5 + rng() * 3;
    } else {
      const dir = rng() < 0.5 ? -1 : 1;             // shuffle 1-2m
      p.along = clamp(p.along + dir * (1 + rng()), -13, 13);
      p.lat = clamp(p.lat + (rng() - 0.5) * 0.8, -1.4, 1.4);
      localToWorld(p.frame, p.along, p.lat, _a);
      p.tx = _a.x; p.tz = _a.z;
      p.state = SHUFFLE;
      p.thinkT = 2 + rng() * 4;
    }
  }

  function checkWave(p, dt, n) {
    if (p.waveCool > 0) p.waveCool -= dt;
    if (p.waveT > 0 || p.waveCool > 0) return;
    const g = p.group.position;
    for (let i = 0; i < n; i++) {
      const tc = trainCache[i];
      if (Math.abs(tc.v) <= 8) continue; // only moving trains
      const dx = tc.pos.x - g.x, dz = tc.pos.z - g.z;
      if (dx * dx + dz * dz < WAVE_RADIUS_SQ) {
        p.waveT = 2;
        p.waveCool = 8;
        p.targetYaw = Math.atan2(dx, dz); // turn toward the train
        return;
      }
    }
  }

  function checkBoard(p, dt, trainEntries, n) {
    const g = p.group.position;
    let bestEntry = null, bestCar = null, bestD = BOARD_RADIUS_SQ;
    for (let i = 0; i < n; i++) {
      if (Math.abs(trainCache[i].v) >= 0.3) continue; // only stopped trains
      const cars = trainEntries[i].train.cars;
      for (let j = 0; j < cars.length; j++) {
        const cp = cars[j].group.position; // car groups live at scene root
        const dx = cp.x - g.x, dz = cp.z - g.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; bestEntry = trainEntries[i]; bestCar = cars[j]; }
      }
    }
    if (!bestEntry) { p.stopT = 0; return; }
    p.stopT += dt;
    if (p.stopT > 1.5) {
      p.state = BOARDING;
      p.boardEntry = bestEntry;
      p.boardCar = bestCar;
      p.stopT = 0;
      p.waveT = 0;
    }
  }

  // shared per-frame pose: turning, ground stick, hop/bob, arm animation
  function poseUpdate(p, dt) {
    const g = p.group;
    // turn toward targetYaw
    const rate = p.moving ? 6 : 1.4;
    const d = shortestAngle(p.yaw, p.targetYaw);
    p.yaw += clamp(d, -rate * dt, rate * dt);
    g.rotation.y = p.yaw;

    // stick to ground (platform deck while on it, terrain when stepping off)
    const dxl = g.position.x - p.frame.x, dzl = g.position.z - p.frame.z;
    const along = dxl * p.frame.ax + dzl * p.frame.az;
    const lat = dxl * p.frame.px + dzl * p.frame.pz;
    const onPlat = Math.abs(along) <= 22.5 && Math.abs(lat) <= 2.2;
    const h = heightAt(g.position.x, g.position.z);
    const target = onPlat ? Math.max(h, p.frame.topY) : h;
    p.groundY += clamp(target - p.groundY, -4 * dt, 4 * dt);

    // hop / walk bob
    let yOff = 0;
    if (p.hopT >= 0) {
      p.hopT += dt;
      const t = p.hopT / 0.45;
      if (t >= 1) { p.hopT = -1; } else { yOff = 4 * 0.3 * t * (1 - t); }
    } else if (p.moving) {
      yOff = Math.abs(Math.sin((time + p.phase) * 9)) * 0.045;
    }
    g.position.y = p.groundY + yOff;

    // arm: raise to wave (or hold the camera up)
    if (p.waveT > 0) p.waveT -= dt;
    const want = p.waveT > 0 ? 1 : 0;
    p.armRaise += clamp(want - p.armRaise, -5 * dt, 5 * dt);
    if (p.prop === 'camera') {
      p.armPivot.rotation.x = -2.1 * p.armRaise; // hold camera up, steady
      p.armPivot.rotation.z = 0;
    } else {
      p.armPivot.rotation.x = 0;
      p.armPivot.rotation.z = p.armRaise * (-2.8 + Math.sin((time + p.phase) * 11) * 0.35);
    }
  }

  function updatePerson(p, dt, trainEntries, n) {
    p.moving = false;
    switch (p.state) {
      case SPAWNING:
        p.scaleV = Math.min(1, p.scaleV + dt / 0.5);
        p.group.scale.setScalar(Math.max(p.scaleV, 0.001));
        if (p.scaleV >= 1) p.state = IDLE;
        break;
      case IDLE:
        idleThink(p, dt);
        checkWave(p, dt, n);
        checkBoard(p, dt, trainEntries, n);
        break;
      case SHUFFLE:
        if (walkStep(p, dt, 0.8, 0.15)) p.state = IDLE;
        checkWave(p, dt, n);
        checkBoard(p, dt, trainEntries, n);
        break;
      case BOARDING: {
        const e = p.boardEntry;
        if (!e || Math.abs(e.train.v) > 3) {
          // it left without them — amble back to the platform
          p.boardEntry = null; p.boardCar = null;
          localToWorld(p.frame, p.along, p.lat, _a);
          p.tx = _a.x; p.tz = _a.z;
          p.state = SHUFFLE;
          break;
        }
        const cp = p.boardCar.group.position;
        p.tx = cp.x; p.tz = cp.z;
        if (walkStep(p, dt, 2.0, 1.4)) { p.state = SHRINK; p.scaleV = 1; }
        break;
      }
      case SHRINK:
        p.scaleV -= dt / 0.4;
        if (p.scaleV <= 0) {
          p.scaleV = 0;
          p.state = ABOARD;
          p.group.visible = false;
          p.respawnT = -1;
        } else {
          p.group.scale.setScalar(p.scaleV);
        }
        break;
    }
    poseUpdate(p, dt);
  }

  function update(dt, trainEntries, playerPos) {
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    time += dt;
    const entries = trainEntries || [];
    const n = entries.length;
    while (trainCache.length < n) trainCache.push({ pos: new THREE.Vector3(), v: 0 });
    for (let i = 0; i < n; i++) {
      const tr = entries[i].train;
      tr.track.posAt(tr.sFront, trainCache[i].pos);
      trainCache[i].v = tr.v;
    }
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.state === ABOARD) {
        // cheap timers tick even when the player is far away
        if (p.respawnT < 0) {
          if (!p.boardEntry || Math.abs(p.boardEntry.train.v) > 3) p.respawnT = 5 + rng() * 7;
        } else {
          p.respawnT -= dt;
          if (p.respawnT <= 0) respawn(p);
        }
        continue;
      }
      if (playerPos) {
        const dx = p.group.position.x - playerPos.x;
        const dz = p.group.position.z - playerPos.z;
        if (dx * dx + dz * dz > THINK_RADIUS_SQ) continue; // far: visible but frozen
      }
      updatePerson(p, dt, entries, n);
    }
  }

  return { update };
}
