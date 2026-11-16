// train.js — train consists that follow the track, simple physics, smoke
import * as THREE from 'three';
import { showNow } from './gfx/cull.js';
import { clamp, wrap } from './util.js';

const COUPLER_GAP = 1.0;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();
const _tan = new THREE.Vector3();

export class Train {
  // cars: array of stock builder results (index 0 = front)
  constructor(name, track, cars, sFront, opts = {}) {
    this.name = name;
    this._track = track;
    this.link = null;            // see pointAt()
    this.cars = cars;
    this.sFront = sFront;
    this.v = 0;                  // signed speed along +s
    this.throttleNotch = 0;      // 0..8
    this.brake = 0;              // 0..1
    this.reverse = false;
    this.maxAccel = opts.maxAccel ?? 0.55;
    this.maxBrake = opts.maxBrake ?? 1.4;
    this.maxSpeed = opts.maxSpeed ?? 18;
    this.isPlayerTrain = !!opts.isPlayerTrain;
    const gap = opts.couplerGap ?? COUPLER_GAP;

    // distance from train front to each car's center
    this.carOffsets = [];
    let off = 0;
    let total = 0;
    for (const car of cars) {
      this.carOffsets.push(off + car.length / 2);
      off += car.length + gap;
      total += car.length + gap;
    }
    this.length = total - gap;
    this.driverAngle = 0;
    this.place();
  }

  get loco() { return this.cars[0]; }

  // which main track this train runs on (alias — most code says "table")
  get table() { return this._track; }
  get track() { return this._track; }
  // putting a train on another track by hand forgets any switch it was straddling
  set track(t) { this._track = t; this.link = null; }

  // Where on the railway is the point `s` metres along this train's track?
  // Usually that is just this.track at s. But a train changes track nose first:
  // for a while after a switch, the cars behind are still on the track it came
  // from (and a train backing out of a spur still has its nose in the spur).
  // `link` remembers that other track until the whole train is clear, so the
  // tail follows the rails it is really on instead of snapping across:
  //   { table, sHere, sThere, side, prev }
  //   sHere / sThere  the switch, measured along this track / along the other one
  //   side            -1: everything behind sHere is on the other track; +1: everything ahead
  //   prev            the link that was still open on the other track (a train over two switches)
  pointAt(s, out) {
    let table = this._track, link = this.link;
    while (link) {
      let d = s - link.sHere;
      if (!table.open) { const L = table.L; d = ((d % L) + L * 1.5) % L - L / 2; }
      if (d * link.side <= 0) break;
      table = link.table; s = link.sThere + d; link = link.prev || null;
    }
    return table.posAt(s, out);
  }

  // couple another car onto the rear of this train
  addCar(car) {
    this.cars.push(car);
    this.carOffsets = [];
    let off = 0, total = 0;
    for (const c of this.cars) {
      this.carOffsets.push(off + c.length / 2);
      off += c.length + COUPLER_GAP;
      total += c.length + COUPLER_GAP;
    }
    this.length = total - COUPLER_GAP;
    this.place();
  }

  // couple a whole cut of cars onto the FRONT (shoving them ahead of the engine)
  prependCars(newCars) {
    let add = 0;
    for (const c of newCars) add += c.length + COUPLER_GAP;
    this.sFront = this.track.open
      ? Math.min(this.track.L - 0.1, this.sFront + add)
      : wrap(this.sFront + add, this.track.L);
    this.cars = [...newCars, ...this.cars];
    this.carOffsets = [];
    let off = 0, total = 0;
    for (const c of this.cars) {
      this.carOffsets.push(off + c.length / 2);
      off += c.length + COUPLER_GAP;
      total += c.length + COUPLER_GAP;
    }
    this.length = total - COUPLER_GAP;
    this.place();
  }

  // uncouple and return the last car (not the locomotive)
  removeLastCar() {
    if (this.cars.length <= 1) return null;
    const car = this.cars.pop();
    this.carOffsets.pop();
    this.length -= car.length + COUPLER_GAP;
    return car;
  }

  // physics for the player-driven train
  drive(dt) {
    // emergency stop: from any speed to zero in about 5 seconds
    if (this.emergency) {
      const dec = Math.max(this.emDecel || 1.5, 1.5);
      const dv = Math.min(Math.abs(this.v), dec * dt);
      this.v -= Math.sign(this.v) * dv;
      if (Math.abs(this.v) < 0.05) { this.v = 0; this.emergency = false; }
      this.advance(dt);
      return;
    }
    const F = this.reverse ? -1 : 1;
    let a = F * (this.throttleNotch / 8) * this.maxAccel;
    // grade: gravity component along +s
    this.track.tanAt(this.sFront, _tan);
    a -= 9.81 * _tan.y * 0.55;
    // rolling + aero drag
    a -= Math.sign(this.v) * (0.018 + 0.0008 * Math.abs(this.v)) * Math.abs(this.v) * 2.2;
    // brakes
    if (this.brake > 0 && Math.abs(this.v) > 0.01) {
      const dec = this.brake * this.maxBrake;
      a -= Math.sign(this.v) * Math.min(dec, Math.abs(this.v) / dt);
    }
    // Forward reverser: gravity may stop you on a hill, but it must not
    // roll the train backward. Backward only happens with the reverser set
    // and the throttle open.
    const minV = (this.reverse && this.throttleNotch > 0) ? -this.maxSpeed * 0.6 : 0;
    this.v = clamp(this.v + a * dt, minV, this.maxSpeed);
    if (this.throttleNotch === 0 && Math.abs(this.v) < 0.06 && Math.abs(_tan.y) < 0.005) this.v = 0;
    this.advance(dt);
  }

  advance(dt) {
    if (this.track.open) {
      // dead-end track: clamp at the ends instead of wrapping around
      this.sFront = Math.min(this.track.L - 0.1, Math.max(0.1, this.sFront + this.v * dt));
    } else {
      this.sFront = wrap(this.sFront + this.v * dt, this.track.L);
    }
    this.place();
  }

  place() {
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const center = this.sFront - this.carOffsets[i];
      const bs = car.bogieSpacing / 2;
      this.pointAt(center + bs, _a);
      this.pointAt(center - bs, _b);
      car.group.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
      _dir.subVectors(_a, _b).normalize();
      car.group.rotation.order = 'YXZ';
      // flipped = the consist was spun on a turntable: same track spot, facing back
      car.group.rotation.y = Math.atan2(_dir.x, _dir.z) + (this.flipped ? Math.PI : 0);
      car.group.rotation.x = (this.flipped ? 1 : -1) * Math.asin(clamp(_dir.y, -1, 1));
      car.group.rotation.z = 0;
    }
    this.spinWheels(0);
  }

  spinWheels(dt) {
    if (dt > 0) this.driverAngle += (this.v * dt) / 0.62;
    for (const car of this.cars) {
      for (const w of car.wheels) w.mesh.rotation.x += (this.v * (dt || 0)) / w.r;
      if (car.rods) {
        for (const rod of car.rods) {
          if (rod.sync) {
            // new engines (steamer.js): the rod follows the crank pin that is really on the wheel,
            // and a main rod runs from that pin to a crosshead sliding in its guides
            const a = this.driverAngle * 0.62 / rod.r + rod.phase;
            const py = rod.baseY - Math.sin(a) * rod.crank, pz = rod.baseZ + Math.cos(a) * rod.crank;
            if (rod.main) {
              const m = rod.main, dz = Math.sqrt(Math.max(0.01, m.len * m.len - (py - m.y) * (py - m.y)));
              rod.mesh.position.y = (py + m.y) / 2;
              rod.mesh.position.z = pz + dz / 2;
              rod.mesh.rotation.x = Math.atan2(py - m.y, dz);
              m.cross.position.z = pz + dz;
            } else { rod.mesh.position.y = py; rod.mesh.position.z = pz; }
            continue;
          }
          const a = this.driverAngle + rod.phase;
          rod.mesh.position.y = rod.baseY + Math.sin(a) * rod.crank;
          rod.mesh.position.z = rod.baseZ + Math.cos(a) * rod.crank;
        }
      }
    }
  }

  update(dt) {
    this.advance(dt);
    this.spinWheels(dt);
  }

  addToScene(scene) {
    for (const car of this.cars) {
      scene.add(car.group);
      // A train is big, it moves, and it is the point of the game: it is never dropped for being far away,
      // and a car that has just been put into a different train is drawn again at once (it may have been
      // standing a long way off a moment ago, and its place in the world is worked out only when it is drawn).
      car.group.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
      showNow(car.group);
    }
  }

  // world position of the rear of the train (for following-train gaps)
  get sRear() {
    const s = this.sFront - this.length;
    return this.track.open ? s : wrap(s, this.track.L);
  }

  speedMph() { return Math.abs(this.v) * 2.237; }
}

// --- smoke ------------------------------------------------------------------
const MAX_PUFFS = 320;

export class SmokePool {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.MeshLambertMaterial({ color: 0xeeeeee, flatShading: true, transparent: true, opacity: 0.85 });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, MAX_PUFFS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.puffs = [];
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1, gray: 1 });
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._cursor = 0;
    this._color = new THREE.Color();
  }

  spawn(pos, vel, size, life, gray) {
    const p = this.puffs[this._cursor];
    this._cursor = (this._cursor + 1) % MAX_PUFFS;
    p.alive = true;
    p.pos.copy(pos); p.vel.copy(vel);
    p.life = 0; p.maxLife = life; p.size = size; p.gray = gray;
  }

  update(dt) {
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (p.alive) {
        p.life += dt;
        if (p.life >= p.maxLife) p.alive = false;
        p.pos.addScaledVector(p.vel, dt);
        p.vel.y += 0.6 * dt;       // buoyancy
        p.vel.x += 0.5 * dt;       // light wind
      }
      const t = p.alive ? p.life / p.maxLife : 1;
      const s = p.alive ? p.size * (0.5 + 1.9 * t) * (1 - t * t * 0.55) : 0.0001;
      this._s.set(s, s, s);
      this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.life * 0.7);
      this._m.compose(p.pos, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// emit smoke for a train's lead loco based on how hard it's working
const _stackWorld = new THREE.Vector3();
const _vel = new THREE.Vector3();

export function emitSmoke(pool, train, dt, working) {
  if (pool.emitTrain) return pool.emitTrain(train, dt, working);   // gfx/smoke.js: the lit plume, steam, dust
  const loco = train.loco;
  if (!loco.stack) return;
  loco._smokeT = (loco._smokeT || 0) - dt;
  const speed = Math.abs(train.v);
  if (speed < 0.1 && !working) return;
  const steam = loco.smokeType === 'steam';
  const interval = steam ? 0.07 : 0.16;
  if (loco._smokeT > 0) return;
  loco._smokeT = interval;
  _stackWorld.copy(loco.stack);
  loco.group.localToWorld(_stackWorld);
  _vel.set((Math.random() - 0.5) * 0.6, steam ? 3.2 : 2.2, (Math.random() - 0.5) * 0.6);
  const size = (steam ? 0.85 : 0.55) * (loco.mini ? 0.2 : 1);
  // white steam for steamers, sooty grey exhaust for diesels
  pool.spawn(_stackWorld, _vel, size * (0.8 + Math.random() * 0.5), steam ? 2.4 : 1.7, steam ? 1 : 0.3 + Math.random() * 0.12);
}
