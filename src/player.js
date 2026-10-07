// player.js — blocky avatar: walking, jumping, riding trains
import * as THREE from 'three';
import { clamp, lerp, mergeParts, PART_MAT } from './util.js';
import { groundHeightAt, resolveBlockers, containMineTube } from './world.js';
import { clampPlayableXZ } from './route.js';

const GRAVITY = 22;
// You can resize yourself in-game (press [ and ] — wired up in main.js). PLAYER_SCALE is
// just the STARTING size; the world is always full-size, so a smaller you makes it feel
// giant. 1.0 ≈ a normal-height grown-up. Movement scales with your size (a tiny you takes
// little steps); jump uses sqrt() so it always clears the same fraction of your body.
export const PLAYER_SCALE = 0.8;            // start at "double the tiny size" (was 0.4)
export const MIN_SCALE = 0.15, MAX_SCALE = 2.0;
const WALK = 6, RUN = 20, JUMP = 8.2; // base (full-size) speeds — multiplied by your size at use

function limb(w, h, d, color, pivotX, pivotY, pivotZ) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(mergeParts([{ geo: new THREE.BoxGeometry(w, h, d), color, y: -h / 2 }]), PART_MAT);
  mesh.castShadow = true;
  g.add(mesh);
  g.position.set(pivotX, pivotY, pivotZ);
  return g;
}

// the head & arms always stay this skin tone (only shirt / pants / hat change)
const SKIN = 0xf0c49a;
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// hat styles — each returns merged-mesh parts sitting on top of the head
// (head centre y≈2.4, head top ≈2.73). `c` is the chosen hat / hair colour.
export const HAT_BUILDERS = {
  cap: (c) => [
    { geo: BX(0.74, 0.3, 0.7), color: c, y: 2.62 },
    { geo: BX(0.74, 0.12, 0.34), color: c, y: 2.5, z: 0.5 },          // brim
  ],
  cowboy: (c) => [
    { geo: BX(1.36, 0.08, 1.28), color: c, y: 2.64 },                 // wide brim
    { geo: BX(0.64, 0.44, 0.6), color: c, y: 2.9 },                   // crown
    { geo: BX(0.68, 0.12, 0.64), color: 0x2a221a, y: 2.73 },          // band
  ],
  hardhat: (c) => [
    { geo: BX(0.78, 0.34, 0.82), color: c, y: 2.68 },                 // dome
    { geo: BX(0.16, 0.42, 0.86), color: c, y: 2.72 },                 // top ridge
    { geo: BX(0.84, 0.08, 0.34), color: c, y: 2.62, z: 0.46 },        // front brim
  ],
  pilot: (c) => [
    { geo: BX(0.74, 0.26, 0.66), color: c, y: 2.6 },                  // crown
    { geo: BX(0.8, 0.1, 0.42), color: 0x14161a, y: 2.5, z: 0.46 },    // black peak
    { geo: BX(0.2, 0.16, 0.06), color: 0xf2c12e, y: 2.62, z: 0.34 },  // gold badge
  ],
  astronaut: (c) => [
    { geo: new THREE.SphereGeometry(0.52, 14, 12), color: c, y: 2.42 },     // helmet
    { geo: BX(0.58, 0.34, 0.12), color: 0x1c2a3c, y: 2.42, z: 0.42 },       // dark visor
    { geo: BX(0.66, 0.2, 0.66), color: 0xc9cdd4, y: 2.06 },                 // neck ring
  ],
  tophat: (c) => [
    { geo: BX(1.0, 0.08, 1.0), color: c, y: 2.66 },                   // brim
    { geo: BX(0.6, 0.74, 0.6), color: c, y: 3.07 },                   // tall crown
    { geo: BX(0.64, 0.12, 0.64), color: 0x8a1a1a, y: 2.78 },          // band
  ],
  none: (c) => [
    { geo: BX(0.74, 0.2, 0.72), color: c, y: 2.69 },                  // hair on top
    { geo: BX(0.74, 0.34, 0.16), color: c, y: 2.5, z: -0.33 },        // hair at the back
  ],
  // long flowing hair — top + back cascade + side locks (great with a dress)
  longhair: (c) => [
    { geo: BX(0.78, 0.28, 0.74), color: c, y: 2.74 },                 // top of head
    { geo: BX(0.82, 0.55, 0.24), color: c, y: 2.42, z: -0.36 },       // back mid
    { geo: BX(0.80, 0.70, 0.22), color: c, y: 1.95, z: -0.34 },       // long cascade
    { geo: BX(0.78, 0.45, 0.20), color: c, y: 1.50, z: -0.30 },       // tips past shoulders
    { geo: BX(0.18, 0.62, 0.30), color: c, x: -0.44, y: 2.18 },       // side L
    { geo: BX(0.18, 0.62, 0.30), color: c, x: 0.44, y: 2.18 },        // side R
    { geo: BX(0.20, 0.75, 0.24), color: c, x: -0.42, y: 1.72, z: -0.12 }, // longer side L
    { geo: BX(0.20, 0.75, 0.24), color: c, x: 0.42, y: 1.72, z: -0.12 },  // longer side R
  ],
  // --- event-unlock accessories (also usable once unlocked) ---
  neonvisor: (c) => [
    { geo: BX(0.78, 0.22, 0.7), color: 0x1a2230, y: 2.58 },
    { geo: BX(0.82, 0.16, 0.18), color: c, y: 2.55, z: 0.42 },         // glowing visor strip
    { geo: BX(0.18, 0.18, 0.18), color: c, x: -0.4, y: 2.7, z: 0.2 },
    { geo: BX(0.18, 0.18, 0.18), color: c, x: 0.4, y: 2.7, z: 0.2 },
  ],
  cyberheadset: (c) => [
    { geo: BX(0.9, 0.14, 0.14), color: 0x2a2e38, y: 2.55 },            // band
    { geo: BX(0.28, 0.4, 0.28), color: c, x: -0.48, y: 2.45 },         // ear L
    { geo: BX(0.28, 0.4, 0.28), color: c, x: 0.48, y: 2.45 },          // ear R
    { geo: BX(0.12, 0.12, 0.3), color: 0x3de0ff, x: 0.55, y: 2.45, z: 0.15 },
  ],
  sunhat: (c) => [
    { geo: BX(1.4, 0.08, 1.4), color: c, y: 2.62 },                    // wide brim
    { geo: BX(0.7, 0.4, 0.7), color: c, y: 2.88 },
    { geo: BX(0.2, 0.12, 0.2), color: 0xf2c12e, y: 3.12 },             // button
  ],
  shades: (c) => [
    { geo: BX(0.74, 0.2, 0.72), color: c, y: 2.69 },                   // short hair
    { geo: BX(0.7, 0.16, 0.14), color: 0x111318, y: 2.48, z: 0.38 },   // shades
    { geo: BX(0.08, 0.08, 0.08), color: 0x3de0ff, y: 2.48, z: 0.46 },
  ],
  flowercrown: (c) => [
    { geo: BX(0.78, 0.22, 0.74), color: c, y: 2.7 },
    { geo: BX(0.22, 0.22, 0.22), color: 0xff6fb5, x: -0.3, y: 2.9, z: 0.1 },
    { geo: BX(0.2, 0.2, 0.2), color: 0xf2c12e, x: 0.28, y: 2.92, z: 0.05 },
    { geo: BX(0.18, 0.18, 0.18), color: 0xa855f7, x: 0, y: 2.95, z: -0.2 },
    { geo: BX(0.16, 0.16, 0.16), color: 0x5eead4, x: -0.15, y: 2.88, z: 0.25 },
  ],
  libertyhat: (c) => [
    { geo: BX(0.9, 0.1, 0.9), color: 0xb22234, y: 2.64 },
    { geo: BX(0.62, 0.55, 0.62), color: 0x3c3b6e, y: 2.95 },
    { geo: BX(0.66, 0.12, 0.66), color: 0xf4f4f6, y: 2.72 },
    { geo: BX(0.14, 0.14, 0.14), color: 0xf2c12e, y: 3.28 },           // star tip
  ],
  starcap: (c) => [
    { geo: BX(0.74, 0.3, 0.7), color: c, y: 2.62 },
    { geo: BX(0.74, 0.12, 0.34), color: 0xb22234, y: 2.5, z: 0.5 },
    { geo: BX(0.2, 0.2, 0.08), color: 0xf2c12e, y: 2.72, z: 0.2 },     // star
  ],
  partyhat: (c) => [
    { geo: new THREE.ConeGeometry(0.38, 0.7, 8), color: c, y: 3.05 },
    { geo: BX(0.12, 0.12, 0.12), color: 0xf2c12e, y: 3.42 },
    { geo: BX(0.1, 0.1, 0.1), color: 0xff6fb5, x: 0.15, y: 2.95 },
    { geo: BX(0.1, 0.1, 0.1), color: 0x3de0ff, x: -0.15, y: 3.05 },
  ],
};

// free hat styles (always in the Character menu)
export const FREE_HAT_STYLES = ['cap', 'cowboy', 'hardhat', 'pilot', 'astronaut', 'tophat', 'longhair', 'none'];
// event-unlock styles (shown after you earn them)
export const EVENT_HAT_STYLES = [
  'neonvisor', 'cyberheadset', 'sunhat', 'shades', 'flowercrown',
  'libertyhat', 'starcap', 'partyhat',
];

// outfit: 'pants' (default) or 'dress' — shirt color becomes the dress color
export const DEFAULT_LOOK = { shirt: 0x2563c9, pants: 0x35415c, hatStyle: 'cap', hatColor: 0xb33927, outfit: 'pants' };

export class Player {
  constructor() {
    this.group = new THREE.Group();          // moves through the world
    this.scale = PLAYER_SCALE;               // your current size (resizable in-game via setScale)
    this.group.scale.setScalar(this.scale);
    this.body = new THREE.Group();           // rotates to face travel direction
    this.group.add(this.body);

    // arms stay skin-coloured and never change
    this.armL = limb(0.28, 1.0, 0.34, SKIN, -0.64, 2.0, 0);
    this.armR = limb(0.28, 1.0, 0.34, SKIN, 0.64, 2.0, 0);
    this.body.add(this.armL, this.armR);

    // the customizable look: shirt + pants + hat (style & colour); skin/head fixed
    this.look = { ...DEFAULT_LOOK };
    this._buildLook();

    this.vel = new THREE.Vector3();
    this.onGround = true;
    this.walkPhase = 0;
    this.facing = 0;
    this.riding = null;   // car the player is sitting on (E-ride / drive)
    this.onTrainCar = null; // car whose ROOF you're freely standing on (walk mode)
    this._carRef = null;    // same car, remembered across frames for the carry
    this._carPose = null;   // that car's pose last frame, to apply its motion to you
    this._tmp = new THREE.Vector3();
    this.heldItemId = null; // inventory item currently in hand
    this.heldMesh = null;   // THREE mesh parented to right arm
  }

  /** Equip / clear a hand-held item mesh (items.js makeHeldItem). */
  setHeldItem(itemId, meshFactory) {
    if (this.heldMesh) {
      this.armR.remove(this.heldMesh);
      this.heldMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.heldMesh = null;
    }
    this.heldItemId = itemId || null;
    if (!itemId || !meshFactory) return;
    const m = meshFactory(itemId);
    if (!m) return;
    // sit in the right hand — armR pivot is at shoulder; hand is ~ −1.0 local y
    m.position.set(0.05, -0.95, 0.15);
    m.rotation.set(-0.35, 0.4, 0.15);
    this.armR.add(m);
    this.heldMesh = m;
  }

  // (re)build the customizable meshes — torso+head, hat, and legs — from this.look
  _buildLook() {
    const L = this.look;
    const isDress = L.outfit === 'dress';
    if (this.torsoHead) { this.body.remove(this.torsoHead); this.torsoHead.geometry.dispose(); }
    // pants look: simple shirt box. dress look: bodice + flared skirt (shirt color = dress color)
    const bodyParts = isDress
      ? [
          { geo: new THREE.BoxGeometry(0.95, 0.85, 0.5), color: L.shirt, y: 1.70 },   // bodice
          { geo: new THREE.BoxGeometry(1.15, 0.55, 0.62), color: L.shirt, y: 1.15 },  // mid skirt
          { geo: new THREE.BoxGeometry(1.35, 0.55, 0.72), color: L.shirt, y: 0.72 },  // flared hem
          { geo: new THREE.BoxGeometry(0.7, 0.66, 0.66), color: SKIN, y: 2.4 },       // head
        ]
      : [
          { geo: new THREE.BoxGeometry(0.95, 1.15, 0.5), color: L.shirt, y: 1.45 },  // shirt
          { geo: new THREE.BoxGeometry(0.7, 0.66, 0.66), color: SKIN, y: 2.4 },      // head
        ];
    this.torsoHead = new THREE.Mesh(mergeParts(bodyParts), PART_MAT);
    this.torsoHead.castShadow = true;
    this.body.add(this.torsoHead);
    // hat (or hair) — its own mesh so styles swap freely
    if (this.hat) { this.body.remove(this.hat); this.hat.geometry.dispose(); this.hat = null; }
    const hatParts = (HAT_BUILDERS[L.hatStyle] || HAT_BUILDERS.cap)(L.hatColor);
    if (hatParts.length) {
      this.hat = new THREE.Mesh(mergeParts(hatParts), PART_MAT);
      this.hat.castShadow = true;
      this.body.add(this.hat);
    }
    // legs — full pants, or short shoes peeking under a dress (pants color = shoes)
    const lr = this.legL ? this.legL.rotation.x : 0, rr = this.legR ? this.legR.rotation.x : 0;
    if (this.legL) { this.body.remove(this.legL); this.legL.children[0].geometry.dispose(); }
    if (this.legR) { this.body.remove(this.legR); this.legR.children[0].geometry.dispose(); }
    if (isDress) {
      this.legL = limb(0.32, 0.42, 0.36, L.pants, -0.22, 0.42, 0);
      this.legR = limb(0.32, 0.42, 0.36, L.pants, 0.22, 0.42, 0);
    } else {
      this.legL = limb(0.36, 0.9, 0.4, L.pants, -0.26, 0.9, 0);
      this.legR = limb(0.36, 0.9, 0.4, L.pants, 0.26, 0.9, 0);
    }
    this.legL.rotation.x = lr; this.legR.rotation.x = rr;
    this.body.add(this.legL, this.legR);
  }

  applyLook(look) {
    Object.assign(this.look, look);
    this._buildLook();
  }

  spawn(x, z) {
    this.group.position.set(x, groundHeightAt(x, z), z);
  }

  // resize yourself; clamps to a sane range and returns the size actually applied.
  // Movement (walk/run/jump) reads this.scale live, so it rescales with you.
  setScale(s) {
    this.scale = clamp(s, MIN_SCALE, MAX_SCALE);
    this.group.scale.setScalar(this.scale);
    return this.scale;
  }

  // dx, dz: input direction in world space (already camera-relative), len <= 1
  updateWalk(dt, dx, dz, jump, run) {
    const pos = this.group.position;
    const speed = (run ? RUN : WALK) * this.scale;   // little legs → little steps
    const moving = Math.hypot(dx, dz) > 0.01;

    // Allow the New York pocket (and future far destinations) — do NOT clamp
    // to the main WORLD box alone or teleports get yanked to the map edge.
    const nx = pos.x + dx * speed * dt;
    const nz = pos.z + dz * speed * dt;
    const play = clampPlayableXZ(nx, nz, 10);
    pos.x = play.x;
    pos.z = play.z;
    resolveBlockers(pos); // buildings are solid
    containMineTube(pos);

    const ground = groundHeightAt(pos.x, pos.z, pos.y);
    if (this.onGround && jump) {
      this.vel.y = JUMP * Math.sqrt(this.scale);
      this.onGround = false;
    }
    this.vel.y -= GRAVITY * dt;
    pos.y += this.vel.y * dt;
    if (pos.y <= ground) {
      // A gap beside the tunnel used to report the hillside as the floor and
      // fling you up to the surface. A real step is only about a metre.
      if (this.onGround && ground - pos.y > 2.4) {
        this.vel.y = 0;
      } else {
        pos.y = ground;
        this.vel.y = 0;
        this.onGround = true;
      }
    } else if (pos.y - ground > 0.05) {
      this.onGround = false;
    }

    // face the way we walk, swing the limbs
    if (moving) {
      const want = Math.atan2(dx, dz);
      let diff = want - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * 12);
      this.walkPhase += dt * (run ? 11 : 8);
    } else {
      this.walkPhase = lerp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, dt * 10);
    }
    this.body.rotation.y = this.facing;
    const sw = moving ? 0.7 : 0.0;
    const s = Math.sin(this.walkPhase) * sw;
    this.armL.rotation.x = s;
    // keep the held item arm a bit steadier (less swing) so the tool is readable
    this.armR.rotation.x = this.heldMesh ? -s * 0.35 - 0.4 : -s;
    this.legL.rotation.x = -s; this.legR.rotation.x = s;
    if (!this.onGround) {
      this.armL.rotation.x = -2.6;
      this.armR.rotation.x = this.heldMesh ? -1.2 : -2.6;
    }
  }

  // every passenger car gets two rows of window seats, built once per car
  seatsFor(car) {
    if (!car.seat) return null;
    if (!car._seats) {
      const seats = [];
      const half = Math.max(0.9, car.length / 2 - 2.4);
      for (let z = -half; z <= half + 0.01; z += 1.7) {
        seats.push({ x: -1.02, y: car.seat.y, z }, { x: 1.02, y: car.seat.y, z });
      }
      car._seats = seats;
    }
    return car._seats;
  }

  // --- walkable interiors (Superliner-style cars with a .interior field) -----
  // step aboard: stand inside at the near gangway end
  boardInside(car, fromEnd = 0) {
    const it = car.interior;
    this.riding = car;
    this.rideMode = 'inside';
    this.insideSeated = null;
    car.group.add(this.group);
    const z = fromEnd > 0 ? it.zMax - 0.8 : (fromEnd < 0 ? it.zMin + 0.8 : 0);
    this.group.position.set(0, it.floorY, z);
    this.body.rotation.y = this.facing = 0;
    this.vel.set(0, 0, 0);
    this.armL.rotation.x = 0; this.armR.rotation.x = 0;
    this.legL.rotation.x = 0; this.legR.rotation.x = 0;
  }

  // walk around inside a (possibly moving!) car. dx/dz are world-space input;
  // returns 'fwd'/'back' when the player pushes through a gangway end, else null.
  updateInside(dt, dx, dz) {
    const car = this.riding;
    const it = car && car.interior;
    if (!it || this.insideSeated) return null;
    // world input → car-local input
    const yaw = car.group.rotation.y;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const pos = this.group.position;
    pos.x = clamp(pos.x + lx * 3.2 * dt, -it.halfW, it.halfW);
    pos.z += lz * 3.2 * dt;
    pos.y = it.floorY;
    let through = null;
    if (it.gangway && Math.abs(pos.x) < 0.55) {
      if (pos.z > it.zMax + 0.05) through = 'fwd';
      if (pos.z < it.zMin - 0.05) through = 'back';
    }
    pos.z = clamp(pos.z, it.zMin - (it.gangway ? 0.4 : 0), it.zMax + (it.gangway ? 0.4 : 0));
    const moving = Math.hypot(lx, lz) > 0.01;
    if (moving) {
      const want = Math.atan2(lx, lz);
      let diff = want - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * 12);
      this.walkPhase += dt * 7;
    }
    this.body.rotation.y = this.facing;
    const s = Math.sin(this.walkPhase) * (moving ? 0.55 : 0);
    this.armL.rotation.x = s; this.armR.rotation.x = -s;
    this.legL.rotation.x = -s; this.legR.rotation.x = s;
    return through;
  }

  // cross the gangway into the next car (entering at the matching end)
  switchCar(newCar, enterAtEnd) {
    const x = this.group.position.x;
    newCar.group.add(this.group);
    const it = newCar.interior;
    this.riding = newCar;
    this.group.position.set(clamp(x, -it.halfW, it.halfW), it.floorY,
      enterAtEnd > 0 ? it.zMax - 0.3 : it.zMin + 0.3);
  }

  // sit in / stand up from an interior seat
  toggleInteriorSeat() {
    const it = this.riding && this.riding.interior;
    if (!it || !it.seats) return;
    if (this.insideSeated) {
      this.group.position.set(this.insideSeated.x > 0 ? it.halfW - 0.6 : -it.halfW + 0.6, it.floorY, this.insideSeated.z);
      this.insideSeated = null;
      this.legL.rotation.x = 0; this.legR.rotation.x = 0;
      return;
    }
    const pos = this.group.position;
    let best = null, bd = 2.6;
    for (const st of it.seats) {
      const d = Math.hypot(st.x - pos.x, st.z - pos.z);
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) return;
    this.insideSeated = best;
    this.group.position.set(best.x, it.floorY + 0.12, best.z);
    this.body.rotation.y = this.facing = best.x > 0 ? -Math.PI / 2 : Math.PI / 2; // face the window
    this.legL.rotation.x = -1.5; this.legR.rotation.x = -1.5;
    this.armL.rotation.x = -0.35; this.armR.rotation.x = -0.35;
  }

  // ride a train car: 'seat' = nearest window seat, 'roof' = on top.
  // Once seated you're locked in — only E (stand/jump) gets you out.
  board(car, where) {
    const seats = this.seatsFor(car);
    this.riding = car;
    this.rideMode = (where === 'roof' || !seats) ? 'roof' : 'seat';
    // pick the seat closest to where the player is standing
    if (seats) {
      this._tmp.copy(this.group.position);
      car.group.worldToLocal(this._tmp);
      let best = 0, bestD = Infinity;
      for (let i = 0; i < seats.length; i++) {
        const d = Math.hypot(seats[i].x - this._tmp.x, seats[i].z - this._tmp.z);
        if (d < bestD) { bestD = d; best = i; }
      }
      this.seatIndex = best;
    }
    car.group.add(this.group);
    this.applySeat();
    this.facing = 0;
    this.vel.set(0, 0, 0);
  }

  applySeat() {
    const car = this.riding;
    if (!car) return;
    const seats = this.seatsFor(car);
    if (this.rideMode === 'seat' && seats) {
      const seat = seats[Math.min(this.seatIndex || 0, seats.length - 1)];
      this.group.position.set(seat.x, seat.y + 0.08, seat.z);
      this.body.rotation.y = 0;          // face the way the train runs
      this.armL.rotation.x = -0.35; this.armR.rotation.x = -0.35; // hands on lap
      this.legL.rotation.x = -1.5; this.legR.rotation.x = -1.5;   // sitting
    } else {
      this.group.position.set(0, car.topY, (Math.random() - 0.5) * 2);
      this.body.rotation.y = 0;
      this.armL.rotation.x = 0; this.armR.rotation.x = 0;
      this.legL.rotation.x = -1.5; this.legR.rotation.x = -1.5;  // sitting on the roof
    }
  }

  // C: hop between your window seat and the roof (same seat saved for you)
  toggleSeat() {
    if (!this.riding) return;
    this.rideMode = this.rideMode === 'seat' ? 'roof' : (this.seatsFor(this.riding) ? 'seat' : 'roof');
    this.applySeat();
  }

  dismount(scene) {
    const car = this.riding;
    if (!car) return;
    // step off to the right of the car
    this._tmp.set(3.4, 0, 0);
    car.group.localToWorld(this._tmp);
    car.group.remove(this.group);
    scene.add(this.group);
    const gy = groundHeightAt(this._tmp.x, this._tmp.z, this._tmp.y);
    this.group.position.set(this._tmp.x, Math.max(gy, this._tmp.y - 6), this._tmp.z);
    this.group.position.y = gy + 0.1;
    this.legL.rotation.x = 0; this.legR.rotation.x = 0;
    this.body.rotation.y = this.facing;
    this.riding = null;
  }

  worldPos(out) {
    return this.group.getWorldPosition(out);
  }
}
