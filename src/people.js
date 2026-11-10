// people.js — the people who wait at stations and ride trains.
// They idle on platforms, glance around, wave at passing trains, and walk over
// to board stopped ones. Each is the same animated skeleton the player uses
// (gfx/human.js), a little smaller, in a random outfit.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt } from './world.js';
import { makeRig, dressRig, animateHuman, CHAR_MAT } from './gfx/human.js';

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
// what a rolled outfit looks like on the shared human skeleton (gfx/human.js)
function lookOf(c) {
  const dress = c.outfit === 'dress';
  const long = c.hair === 'long';
  return {
    shirt: c.shirt, pants: c.pants, skin: c.skin, dress,
    shoes: dress ? c.pants : 0x2b2b30,
    hair: long ? c.cap : c.hairColor,
    hatStyle: long ? 'longhair' : c.hat, hatColor: c.cap,
  };
}

// things people carry: a suitcase in the left hand, a camera in the right
function propMesh(prop) {
  const parts = prop === 'suitcase' ? [
    { geo: new THREE.BoxGeometry(0.2, 0.46, 0.6), color: 0x8a5a3b, y: -0.83 },
    { geo: new THREE.BoxGeometry(0.21, 0.08, 0.61), color: 0xd8c9a8, y: -0.83 },
    { geo: new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI), color: 0x2a2018, y: -0.6, ry: Math.PI / 2 },
  ] : [
    { geo: new THREE.BoxGeometry(0.3, 0.2, 0.16), color: 0x2b2b2e, y: -0.5, z: 0.06 },
    { geo: new THREE.CylinderGeometry(0.07, 0.075, 0.12, 14), color: 0x1c1c1f, y: -0.5, z: 0.2, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), color: 0x9fd8f0, y: -0.5, z: 0.265, rx: Math.PI / 2 },
  ];
  const m = new THREE.Mesh(mergeParts(parts), CHAR_MAT);
  m.castShadow = true;
  return m;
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
    hat: pick(rng, ['cap', 'cap', 'none', 'none', 'none', 'cowboy', 'sunhat']),
    hairColor: pick(rng, HAIR),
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
    // a full skeleton, so station people really walk (and wave) like the player does
    const rig = makeRig();
    dressRig(rig, lookOf(c));
    const size = 0.63 + rng() * 0.08;       // a touch smaller than a default-size player
    rig.root.scale.setScalar(size);
    group.add(rig.root);
    let propM = null;
    if (prop) {
      propM = propMesh(prop);
      (prop === 'suitcase' ? rig.armL : rig.armR).userData.elbow.add(propM);
    }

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
      group, rig, size, frame, prop, lastX: _a.x, lastZ: _a.z,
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
    dressRig(p.rig, lookOf(c));
    p.along = -12 + rng() * 24;
    p.lat = -1.1 + rng() * 2.2;
    localToWorld(p.frame, p.along, p.lat, _a);
    p.groundY = Math.max(heightAt(_a.x, _a.z), p.frame.topY);
    p.group.position.set(_a.x, p.groundY, _a.z);
    p.lastX = _a.x; p.lastZ = _a.z;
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
      p.targetYaw = p.yaw + (rng() - 0.5) * 1.2;    // glance up or down the platform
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

    g.position.y = p.groundY;

    // walk cycle from how far they really moved this frame
    const moved = Math.hypot(g.position.x - p.lastX, g.position.z - p.lastZ);
    p.lastX = g.position.x; p.lastZ = g.position.z;
    animateHuman(p.rig, { speed: dt > 0 ? Math.min(6, moved / dt / p.size) : 0, held: p.prop === 'camera' }, dt);

    // arm: raise to wave (or lift the camera to the eye)
    if (p.waveT > 0) p.waveT -= dt;
    const want = p.waveT > 0 ? 1 : 0;
    p.armRaise += clamp(want - p.armRaise, -5 * dt, 5 * dt);
    const r = p.armRaise, armR = p.rig.armR, elbow = armR.userData.elbow;
    if (p.prop === 'camera') {
      armR.rotation.x += (-1.35 - armR.rotation.x) * r;
      elbow.rotation.x += (-1.45 - elbow.rotation.x) * r;
    } else if (r > 0.001) {
      armR.rotation.x *= 1 - r;
      armR.rotation.z += (2.55 + Math.sin((time + p.phase) * 9) * 0.28 - armR.rotation.z) * r;
      elbow.rotation.x += (-0.35 - elbow.rotation.x) * r;
    }
    if (p.prop === 'suitcase') {                 // the loaded arm hangs straight and barely swings
      p.rig.armL.rotation.x *= 0.25;
      p.rig.armL.userData.elbow.rotation.x = -0.05;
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
