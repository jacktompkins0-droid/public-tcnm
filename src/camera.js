// camera.js — pointer-lock orbit camera with walk / chase / cab modes
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { heightAt, groundHeightAt, interiorAt, boreAt, clearFraction, VESSELS, vesselFloorAt } from './world.js';
import { TUNNELS } from './route.js';
import { GFX_CUT, CUT_HIDE } from './gfx/settings.js';

// are we inside one of the mountain rail tunnels?
function inRailTunnel(x, z) {
  if (boreAt(x, z)) return true;
  for (const t of TUNNELS) {
    const dx = t.x2 - t.x1, dz = t.z2 - t.z1;
    const L2 = dx * dx + dz * dz || 1;
    const k = clamp(((x - t.x1) * dx + (z - t.z1) * dz) / L2, 0, 1);
    if (Math.hypot(x - (t.x1 + dx * k), z - (t.z1 + dz * k)) < t.r * 1.6 + 4) return true;
  }
  return false;
}

const _target = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();

export class CameraRig {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;
    this.yaw = Math.PI * 0.75;
    this.pitch = 0.32;
    this.dist = 8;
    this.wantDist = 8;
    this.mode = 'walk'; // walk | chase | cab
    this.smoothPos = new THREE.Vector3(0, 50, 100);
    this.locked = false;
    this.dragging = false;
    this.lookIdle = 99;     // seconds since the player last steered the camera
    this.hasLooked = false; // has the mouse ever steered the camera?

    // --- cinematic cameras (press V): drone orbit → trackside → low hero shot → off ---
    this.cine = 'off';
    this._cineT = 0;
    this._prevFocus = new THREE.Vector3();
    this._vel = new THREE.Vector3();
    this._spot = new THREE.Vector3();
    this._spotOk = false;
    this._baseFov = camera.fov;
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || e.repeat) return;
      const t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      const order = ['off', 'orbit', 'trackside', 'hero'];
      this.setCine(order[(order.indexOf(this.cine) + 1) % order.length]);
    });

    canvas.addEventListener('click', () => {
      if (!this.locked) {
        try {
          const p = canvas.requestPointerLock();
          if (p && p.catch) p.catch(() => {}); // some browsers deny it — drag still works
        } catch (e) { /* drag still works */ }
      }
    });
    canvas.addEventListener('mousedown', (e) => { if (e.button === 0) this.dragging = true; });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.hasLooked = true;
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked && !this.dragging) return;
      this.yaw -= e.movementX * 0.0024;
      this.pitch = clamp(this.pitch + e.movementY * 0.0024, -1.25, 1.35);
      if (e.movementX || e.movementY) { this.lookIdle = 0; this.hasLooked = true; }
    });
    window.addEventListener('wheel', (e) => {
      this.wantDist = clamp(this.wantDist + Math.sign(e.deltaY) * 1.6, 3.5, 30);
    }, { passive: true });

    // touch (iPad): one finger on the world steers the camera, two pinch-zoom
    let lookId = null, lastX = 0, lastY = 0, pinch = 0;
    const touchById = (touches, id) => {
      for (let i = 0; i < touches.length; i++) if (touches[i].identifier === id) return touches[i];
      return null;
    };
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        lookId = null;
      } else if (lookId === null && e.changedTouches.length) {
        const t = e.changedTouches[0];
        lookId = t.identifier; lastX = t.clientX; lastY = t.clientY;
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 2 && pinch > 0) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        this.wantDist = clamp(this.wantDist + (pinch - d) * 0.05, 3.5, 30);
        pinch = d;
        return;
      }
      const t = touchById(e.touches, lookId);
      if (!t) return;
      this.yaw -= (t.clientX - lastX) * 0.0045;
      this.pitch = clamp(this.pitch + (t.clientY - lastY) * 0.0045, -1.25, 1.35);
      lastX = t.clientX; lastY = t.clientY;
      this.lookIdle = 0; this.hasLooked = true;
    }, { passive: false });
    const endTouch = (e) => {
      if (lookId !== null && !touchById(e.touches, lookId)) lookId = null;
      if (e.touches.length < 2) pinch = 0;
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  setCine(mode) {
    this.cine = mode;
    this._spotOk = false;
    this._cineT = 0;
    if (mode === 'off') { this.camera.fov = this._baseFov; this.camera.updateProjectionMatrix(); }
    // film-style letterbox bars + a small label
    let bars = document.getElementById('cine-bars');
    if (!bars) {
      bars = document.createElement('div');
      bars.id = 'cine-bars';
      bars.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;transition:opacity .4s;opacity:0';
      bars.innerHTML = '<div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#000"></div>'
        + '<div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#000"></div>'
        + '<div id="cine-label" style="position:absolute;right:18px;bottom:calc(9vh + 12px);color:#fff;'
        + 'font:700 13px system-ui,sans-serif;letter-spacing:2px;text-shadow:0 1px 4px #000;opacity:.85"></div>';
      document.body.appendChild(bars);
    }
    bars.style.opacity = mode === 'off' ? '0' : '1';
    const names = { orbit: 'DRONE CAM', trackside: 'TRACKSIDE CAM', hero: 'HERO CAM', off: '' };
    document.getElementById('cine-label').textContent = names[mode] ? names[mode] + ' · V to change' : '';
  }

  // returns true when a cinematic camera took over this frame
  _cinematic(dt, focus) {
    if (this.cine === 'off') return false;
    const cam = this.camera;
    this._cineT += dt;
    if (dt > 0) {
      _look.copy(focus).sub(this._prevFocus).divideScalar(Math.max(dt, 1e-3));
      if (_look.lengthSq() < 250000) this._vel.lerp(_look, Math.min(1, dt * 4));   // ignore teleports
    }
    this._prevFocus.copy(focus);
    const speed = Math.hypot(this._vel.x, this._vel.z);
    _target.copy(focus); _target.y += 2.0;
    let fov = 50;
    if (this.cine === 'orbit') {
      const a = this._cineT * 0.16 + this.yaw;
      const r = 24 + Math.min(18, speed * 0.8);
      _desired.set(_target.x + Math.sin(a) * r, _target.y + 9 + Math.sin(this._cineT * 0.21) * 3, _target.z + Math.cos(a) * r);
      this.smoothPos.lerp(_desired, Math.min(1, dt * 2.5));
      fov = 46;
    } else if (this.cine === 'trackside') {
      // a fixed camera beside the path ahead; pans and zooms as you go by, then leapfrogs
      const d = this._spotOk ? this._spot.distanceTo(_target) : 1e9;
      const passed = this._spotOk && speed > 1
        && ((_target.x - this._spot.x) * this._vel.x + (_target.z - this._spot.z) * this._vel.z) > 0 && d > 45;
      if (!this._spotOk || d > 150 || passed) {
        const dx = speed > 1 ? this._vel.x / speed : -Math.sin(this.yaw);
        const dz = speed > 1 ? this._vel.z / speed : -Math.cos(this.yaw);
        const ahead = speed > 1 ? Math.min(95, 30 + speed * 3.5) : 16;
        const side = (Math.floor(this._cineT * 7) % 2 ? 1 : -1) * (9 + (this._cineT * 3.7) % 6);
        this._spot.set(_target.x + dx * ahead - dz * side, 0, _target.z + dz * ahead + dx * side);
        this._spot.y = Math.max(groundHeightAt(this._spot.x, this._spot.z) + 1.5, _target.y - 1.5);
        this._spotOk = true;
        this.smoothPos.copy(this._spot);
      }
      const dist = this._spot.distanceTo(_target);
      fov = clamp(2 * Math.atan(11 / Math.max(8, dist)) * 180 / Math.PI, 14, 58);   // long lens when far away
    } else {
      // hero: low and close behind, wide lens
      const dx = speed > 1 ? this._vel.x / speed : -Math.sin(this.yaw);
      const dz = speed > 1 ? this._vel.z / speed : -Math.cos(this.yaw);
      _desired.set(_target.x - dx * 7.5 - dz * 2.6, 0, _target.z - dz * 7.5 + dx * 2.6);
      _desired.y = Math.max(groundHeightAt(_desired.x, _desired.z) + 0.7, _target.y - 1.5);
      this.smoothPos.lerp(_desired, Math.min(1, dt * 3));
      fov = 72;
    }
    const gy = groundHeightAt(this.smoothPos.x, this.smoothPos.z) + 0.5;
    if (this.smoothPos.y < gy) this.smoothPos.y = gy;
    cam.position.copy(this.smoothPos);
    cam.lookAt(_target);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
    return true;
  }

  // forward direction on the ground plane (for player movement)
  moveBasis(out) {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    return out;
  }

  // gently swing the camera around behind whatever we're following,
  // but only when the player isn't steering it with the mouse
  follow(dt, targetYaw, targetPitch, rate) {
    if (this.lookIdle < 1.2) return;
    let d = targetYaw - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * rate);
    if (targetPitch != null) this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * rate * 0.5);
  }

  update(dt, focus, cabInfo) {
    this.lookIdle += dt;
    this.dist = lerp(this.dist, this.wantDist, Math.min(1, dt * 6));

    if (this.mode === 'cab' && cabInfo) {
      // first-person from the cab: position fixed to the loco, mouse free-look
      _desired.copy(cabInfo.offset);
      cabInfo.group.localToWorld(_desired);
      this.camera.position.copy(_desired);
      const cp0 = Math.cos(this.pitch);
      _look.set(
        _desired.x - Math.sin(this.yaw) * cp0,
        _desired.y - Math.sin(this.pitch),
        _desired.z - Math.cos(this.yaw) * cp0,
      );
      this.camera.lookAt(_look);
      return;
    }

    if (this._cinematic(dt, focus)) return;

    _target.copy(focus);
    if (this.mode === 'walk') {
      // The view rides on a soft spring vertically: kerbs, steps and bumpy ground
      // move the walker, not the whole picture. (A teleport or a big drop snaps.)
      if (this._fy === undefined || dt <= 0 || Math.abs(focus.y - this._fy) > 2.5) this._fy = focus.y;
      else this._fy += (focus.y - this._fy) * Math.min(1, dt * 9);
      _target.y = this._fy;
    } else this._fy = undefined;
    _target.y += this.mode === 'chase' ? 3.2 : 2.2;
    // on foot and close in: an over-the-shoulder view (the character sits left of centre)
    if (this.mode === 'walk' && this.dist < 12) {
      const k = clamp((12 - this.dist) / 6, 0, 1) * 0.6;
      _target.x += Math.cos(this.yaw) * k;
      _target.z -= Math.sin(this.yaw) * k;
    }

    const surf = heightAt(_target.x, _target.z);
    let underground = _target.y < surf - 3;
    // Tunnel cutaway: inside a mountain rail tunnel the hill above you turns
    // see-through and the camera lifts out over it, so you look down INTO the bore.
    const bore = underground && inRailTunnel(_target.x, _target.z);
    const cut = GFX_CUT.value;
    cut.w = lerp(cut.w, bore ? 38 : 0, Math.min(1, dt * 5));
    if (cut.w < 0.6 && !bore) cut.w = 0;
    if (bore) cut.set(_target.x, _target.y - 2.2, _target.z, cut.w);
    const open = cut.w > 1;
    for (const m of CUT_HIDE) m.visible = !open;
    if (bore) underground = false;
    const pitch = bore ? Math.max(this.pitch, 0.8) : this.pitch;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Underground the orbit has to stay inside the tube. A long camera
    // punches through the ceiling and you end up looking at the hill.
    const orbit = underground ? Math.min(this.dist, 5.8) : this.dist;
    _desired.set(
      _target.x + Math.sin(this.yaw) * cp * orbit,
      _target.y + sp * orbit,
      _target.z + Math.cos(this.yaw) * cp * orbit,
    );
    if (!underground) {
      // Buildings are solid to the camera too: when a wall comes between the
      // camera and what it is following, it slides in along its line of sight
      // (quickly), and drifts back out (gently) once the way is clear.
      const f = clearFraction(_target.x, _target.y, _target.z, _desired.x, _desired.y, _desired.z);
      if (this._clip === undefined) this._clip = 1;
      this._clip += (f - this._clip) * Math.min(1, dt * (f < this._clip ? 20 : 2.5));
      if (this._clip < 0.995) {
        const k = Math.max(0.08, this._clip - 0.45 / Math.max(orbit, 1));
        _desired.x = lerp(_target.x, _desired.x, k);
        _desired.y = lerp(_target.y, _desired.y, k);
        _desired.z = lerp(_target.z, _desired.z, k);
      }
      // (the ground under the camera at the level of the feet it follows: a floor overhead, such as the upper storey
      // over a garage, is not the ground for a camera down in the garage, and used to lift it up over the roof)
      let gy = groundHeightAt(_desired.x, _desired.z, focus.y) + 0.6;
      if (VESSELS.length) { const vf = vesselFloorAt(_desired.x, _desired.z, Math.max(_desired.y, _target.y + 0.3)) + 0.6; if (vf > gy) gy = vf; }   // (a ship's deck under it)
      if (_desired.y < gy) _desired.y = gy;
      // Indoors (a room: addInterior) the camera stays in the room, under its ceiling, the same way as underground, so a
      // low ceiling never leaves it looking down on the roof.
      // (asked at about waist height: right at the feet, the room below, whose ceiling is this floor, can also answer)
      const room = interiorAt(_target.x, _target.z, focus.y + 1.2);
      if (room) this._inRoom(room);
    } else {
      const cell = interiorAt(_target.x, _target.z, _target.y);
      if (cell) this._inRoom(cell);
      else {
        _desired.copy(_target);
        if (_desired.y > surf - 1.2) _desired.y = surf - 1.2;
      }
    }

    const k = this.mode === 'walk' ? 1 : Math.min(1, dt * 10);
    if (this.mode === 'walk') this.smoothPos.copy(_desired);
    else this.smoothPos.lerp(_desired, k);
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(_target);
  }

  // keep the camera inside the room (interiorAt) its target is in: slide it in along the line of sight to where the line
  // leaves the rooms, then hold it between the floor and the ceiling
  _inRoom(cell) {
    // (a room on the same storey: the room upstairs, over the ceiling, does not count)
    const same = (r) => r && r.floorY < cell.ceilY - 1 && r.ceilY > cell.floorY + 1;
    let f = 1;
    for (let i = 1; i <= 16; i++) {
      const t = i / 16;
      const iy = lerp(_target.y, _desired.y, t);
      if (!same(interiorAt(lerp(_target.x, _desired.x, t), lerp(_target.z, _desired.z, t), iy))) {
        f = Math.max(0, (i - 1) / 16);
        break;
      }
    }
    _desired.x = lerp(_target.x, _desired.x, f);
    _desired.y = lerp(_target.y, _desired.y, f);
    _desired.z = lerp(_target.z, _desired.z, f);
    const near = interiorAt(_desired.x, _desired.z, _desired.y), band = same(near) ? near : cell;
    _desired.y = clamp(_desired.y, band.floorY + 0.55, band.ceilY - 0.45);
  }
}
