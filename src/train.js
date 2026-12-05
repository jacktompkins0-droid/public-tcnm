// train.js — train consists that follow the track, simple physics, smoke
import * as THREE from 'three';
import { showNow, registerFarCar } from './gfx/cull.js';
import { clamp, wrap } from './util.js';
import { PHYS, consistSpec, Consist, bodyLean, curveSpeeds, roughness, ride } from './trainphysics.js';

const COUPLER_GAP = 1.0;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();
const _tan = new THREE.Vector3(), _t2 = new THREE.Vector3();
const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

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
    // --- the physics (trainphysics.js). main.js sets physOn for the train you drive or ride and the ones near you;
    // every other train stays on the plain model, which costs nothing.
    this.physOn = false;
    this.cruise = opts.cruise ?? null;
    this.consist = null;          // each car's speed, each coupler's stretch, each brake (made when first needed)
    this.fx = null;               // per car: slack offset, lean, pitch, bounce (what place() adds to the pose)
    this.engBrake = 0;            // the engine's own brake, 0..1
    this.sand = false;
    this.brakeCmd = 0;            // the train brake handle, eased toward `brake`
    this.derailed = null;
    this.knock = 0;               // the hardest coupler knock this frame (m/s) and which coupler: for sound and the jolt
    this.knockAt = -1;
    this.slipping = false;
    this.rough = 0;               // 0..1: how far over a curve's comfortable speed
    this.odo = 0;                 // metres run
    this.clock = 0;
    this.place();
  }

  // ---------------------------------------------------------------- physics
  physics() {
    if (!this.consist || !this.fx || this.consist.spec.n !== this.cars.length || this.fx.back.length !== this.cars.length) {
      const opts = { maxAccel: this.maxAccel, maxBrake: this.maxBrake, maxSpeed: this.maxSpeed };
      const spec = consistSpec(this.cars, opts, this.cruise, this._cal || null);
      this._cal = spec.cal;                              // the engine keeps its pull and power when cars are added
      if (this.consist) this.consist.setSpec(spec); else this.consist = new Consist(spec, this.v);
      const n = this.cars.length;
      this.fx = { back: new Float32Array(n), lean: new Float32Array(n), pitch: new Float32Array(n), bounce: new Float32Array(n), grade: new Array(n).fill(0), kappa: new Array(n).fill(0), over: 0 };
    }
    return this.consist;
  }
  // the slope and the curve under every car (grade: + = uphill toward the front; kappa: 1 / radius, + = turning left)
  sampleTrack() {
    const fx = this.fx, T = this._track, L = T.L;
    for (let i = 0; i < this.cars.length; i++) {
      let s = this.sFront - this.carOffsets[i];
      if (!T.open) s = wrap(s, L); else s = clamp(s, 0.5, L - 0.5);
      T.tanAt(s, _tan);
      fx.grade[i] = _tan.y;
      const a = T.open ? Math.max(0.2, s - 5) : wrap(s - 5, L), b = T.open ? Math.min(L - 0.2, s + 5) : wrap(s + 5, L);
      T.tanAt(a, _t2); const ya = Math.atan2(_t2.x, _t2.z);
      T.tanAt(b, _t2); let d = Math.atan2(_t2.x, _t2.z) - ya;
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      fx.kappa[i] = d / 10;
    }
  }
  // lean on curves, sway and bounce on the springs, the nose dipping under the brakes: small, and eased so nothing snaps
  poseFx(dt, slackGain) {
    const c = this.consist, fx = this.fx, n = this.cars.length, k = Math.min(1, dt * 5);
    this.clock += dt; this.odo += Math.abs(this.v) * dt;
    let rough = 0;
    for (let i = 0; i < n; i++) {
      const vi = c.v[i], kap = fx.kappa[i];
      const r = ride(this.clock, this.odo - this.carOffsets[i], vi, i * 1.7);
      const rg = roughness(vi, kap); if (rg > rough) rough = rg;
      const shake = rg * rg;
      const lean = -Math.sign(kap) * bodyLean(vi, kap) + r.roll + shake * 0.012 * Math.sin(this.clock * 11 + i * 2.3);
      fx.lean[i] += (lean - fx.lean[i]) * k;
      const acc = i === 0 ? c.acc : c.acc * 0.5;
      fx.pitch[i] += (clamp(-acc * 0.004, -0.012, 0.012) + r.pitch - fx.pitch[i]) * k;
      fx.bounce[i] = r.bounce + shake * 0.012 * Math.sin(this.clock * 13 + i);
      fx.back[i] = c.back[i] * slackGain;
    }
    this.rough = rough;
    this.knock = c.impact * slackGain; this.knockAt = c.impactAt;
    // a hard knock is a jolt you can see: the car behind the coupler nods
    if (this.knock > 0.2 && c.impactAt + 1 < n) fx.pitch[c.impactAt + 1] += Math.min(0.02, this.knock * 0.012);
    this.slipping = c.slip;
  }
  // a train the game drives, near you: the head keeps the speed it was given; the cars follow through their couplers
  follow(dt) {
    const c = this.physics();
    if (Math.abs(this.v) < 0.01 && Math.abs(c.v[c.v.length - 1]) < 0.01 && !this._fxLive) return;
    this.sampleTrack();
    c.step(dt, { lead: this.v, dir: 1, grade: this.fx.grade, kappa: this.fx.kappa });
    // (no slack at yard speeds: the dispatcher couples and parks by the cars' places)
    this.poseFx(dt, smooth01(1, 4, Math.abs(this.v)));
    this._fxLive = Math.abs(this.v) > 0.01;
  }
  // back to the plain pose (the train is far away again, or physics was switched to Simple)
  dropFx() {
    if (!this.fx) return;
    this.fx.back.fill(0); this.fx.lean.fill(0); this.fx.pitch.fill(0); this.fx.bounce.fill(0);
    this.knock = 0; this.slipping = false; this.rough = 0; this._fxLive = false;
    if (this.consist) this.consist.setSpeed(this.v);
  }
  // off the rails: the cars tip over and the train stops. rerail() puts it back.
  derail(side) {
    this.derailed = { t: 0, side: side || 1 };
    this.throttleNotch = 0; this.emergency = false;
    if (Train.onDerail) Train.onDerail(this);
  }
  rerail() {
    this.derailed = null; this.v = 0;
    if (this.consist) { this.consist.setSpeed(0); this.consist.e.fill(0); }
    this.dropFx(); this.place();
  }

  // a derailed train's cars going over, one after another (also used for a friend's train in multiplayer)
  tipPose(dt) {
    this.physics();
    const d = this.derailed, fx = this.fx; d.t += dt;
    for (let i = 0; i < this.cars.length; i++) {
      const go = smooth01(i * 0.12, i * 0.12 + 1.1, d.t), tip = d.side * (0.55 + 0.3 * ((i * 37) % 10) / 10);
      fx.lean[i] = tip * go; fx.pitch[i] = 0; fx.bounce[i] = -0.18 * go; fx.back[i] = 0;
    }
  }
  // the driven train, Realistic: weight, traction and slip, brakes that take time, slack, curve speed
  driveReal(dt) {
    const c = this.physics(), fx = this.fx;
    if (this.derailed) {
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 7 * dt);
      c.setSpeed(this.v);
      this.tipPose(dt);
      this.advance(dt);
      return;
    }
    this.sampleTrack();
    // the brake handle: Space eases it on and off rather than snapping it
    this.brakeCmd += clamp((this.brake || 0) - this.brakeCmd, -dt * 2.5, dt * 1.6);
    const dir = this.reverse ? -1 : 1;
    c.step(dt, {
      notch: this.throttleNotch, dir, brake: this.brakeCmd, engBrake: this.engBrake, emergency: !!this.emergency,
      grade: fx.grade, kappa: fx.kappa, wet: Train.wet, sand: this.sand,
      noRollback: true,
    });
    // the line's speed limit for this train, as before
    const top = dir > 0 ? this.maxSpeed : this.maxSpeed * 0.6;
    if (Math.abs(c.v[0]) > top) { const f = top / Math.abs(c.v[0]); for (let i = 0; i < c.v.length; i++) c.v[i] *= f; }
    this.v = c.v[0];
    if (this.emergency && Math.abs(this.v) < 0.05) { this.v = 0; c.setSpeed(0); this.emergency = false; }
    this.poseFx(dt, 1);
    // too fast round a curve: rough first, and well beyond that it comes off (if the player has derailing switched on)
    if (PHYS.derail) {
      let over = 0, side = 1;
      for (let i = 0; i < this.cars.length; i++) {
        const sp = curveSpeeds(fx.kappa[i]).derail;
        if (Math.abs(c.v[i]) > sp) { over = 1; side = -Math.sign(fx.kappa[i]) || 1; break; }      // it goes over toward the outside of the curve
      }
      fx.over = over ? fx.over + dt : 0;
      if (fx.over > 0.35) { fx.over = 0; this.derail(side); }
    }
    this.advance(dt);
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
    if (PHYS.mode === 'realistic') return this.driveReal(dt);
    if (this.fx && (this._fxLive || this.derailed)) { this.derailed = null; this.dropFx(); }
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
    // The physics keeps one number per car (slack, lean, pitch, bounce). When cars are coupled on or cut off, the
    // lists made for the old consist no longer fit: reading past their end gave every added car a position that
    // is not a number, so it was not drawn at all, until the train next ran near the player. The Durango &
    // Silverton couples and uncouples all day, which is how its coaches came to vanish. Make the lists again first.
    if (this.fx && this.fx.back.length !== this.cars.length) this.physics();
    const fx = this.fx;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const center = this.sFront - this.carOffsets[i] - (fx ? fx.back[i] : 0);
      const bs = car.bogieSpacing / 2;
      this.pointAt(center + bs, _a);
      this.pointAt(center - bs, _b);
      car.group.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
      _dir.subVectors(_a, _b).normalize();
      car.group.rotation.order = 'YXZ';
      // flipped = the consist was spun on a turntable: same track spot, facing back
      car.group.rotation.y = Math.atan2(_dir.x, _dir.z) + (this.flipped ? Math.PI : 0);
      car.group.rotation.x = (this.flipped ? 1 : -1) * Math.asin(clamp(_dir.y, -1, 1));
      if (fx) {
        // the physics' small motions: lean (roll about the car's own length), pitch, bounce
        car.group.rotation.z = fx.lean[i] * (this.flipped ? -1 : 1);
        car.group.rotation.x += fx.pitch[i];
        car.group.position.y += fx.bounce[i];
      } else car.group.rotation.z = 0;
      // a car with no position is a car nobody can see: say so once, so the next report of a vanished train can be traced
      if (!this._lostTold && !Number.isFinite(car.group.position.x + car.group.position.y + car.group.position.z)) {
        this._lostTold = true;
        console.warn(`[train] ${this.name}: car ${i + 1} of ${this.cars.length} has no position (track ${this._track && this._track.name}, s ${this.sFront}, v ${this.v})`);
      }
    }
    this.spinWheels(0);
  }

  spinWheels(dt) {
    const slip = this.consist && this.slipping ? this.consist.slipV * (this.reverse ? -1 : 1) : 0;
    if (dt > 0) this.driverAngle += ((this.v + slip) * dt) / 0.62;
    for (const car of this.cars) {
      const vw = car.isLoco ? this.v + slip : this.v;
      for (const w of car.wheels) w.mesh.rotation.x += (vw * (dt || 0)) / w.r;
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
    if (this.physOn && PHYS.mode === 'realistic' && !this.derailed) this.follow(dt);
    else if (this._fxLive) this.dropFx();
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
      registerFarCar(car.group);          // …except more than 2 km off, where a car is a pixel or two (gfx/cull.js)
    }
  }

  // world position of the rear of the train (for following-train gaps)
  get sRear() {
    const s = this.sFront - this.length;
    return this.track.open ? s : wrap(s, this.track.L);
  }

  speedMph() { return Math.abs(this.v) * 2.237; }
}
Train.wet = 0;            // how wet the rail is, 0..1 (main.js reads the weather)
Train.onDerail = null;    // main.js: tell the player, offer to put it back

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
