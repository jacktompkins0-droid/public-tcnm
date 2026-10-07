// camera.js — pointer-lock orbit camera with walk / chase / cab modes
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { heightAt, groundHeightAt, interiorAt } from './world.js';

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

    _target.copy(focus);
    _target.y += this.mode === 'chase' ? 3.2 : 2.2;

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    _desired.set(
      _target.x + Math.sin(this.yaw) * cp * this.dist,
      _target.y + sp * this.dist,
      _target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    // keep the camera above the ground — unless we're underground (mine, subway),
    // where the terrain surface is far above our head
    const surf = heightAt(_target.x, _target.z);
    const underground = _target.y < surf - 3;
    if (!underground) {
      const gy = groundHeightAt(_desired.x, _desired.z) + 0.6;
      if (_desired.y < gy) _desired.y = gy;
    } else {
      // Underground: the orbit would otherwise swing the camera straight into
      // the rock walls or up through the tunnel ceiling. Keep it tucked inside
      // the dug-out space around the focus.
      const cell = interiorAt(_target.x, _target.z);
      if (cell) {
        // 1) March from the focus out toward the desired spot and stop before
        //    we leave the interior, so the camera pulls in to fit the tunnel
        //    instead of burying itself in the rock behind it.
        let f = 1;
        for (let i = 1; i <= 10; i++) {
          const t = i / 10;
          if (!interiorAt(lerp(_target.x, _desired.x, t), lerp(_target.z, _desired.z, t))) {
            f = (i - 1) / 10;
            break;
          }
        }
        _desired.x = lerp(_target.x, _desired.x, f);
        _desired.y = lerp(_target.y, _desired.y, f);
        _desired.z = lerp(_target.z, _desired.z, f);
        // 2) Clamp the height into the floor..ceiling band where we ended up.
        const band = interiorAt(_desired.x, _desired.z) || cell;
        _desired.y = clamp(_desired.y, band.floorY + 0.5, band.ceilY - 0.4);
      }
    }

    const k = this.mode === 'walk' ? 1 : Math.min(1, dt * 10);
    if (this.mode === 'walk') this.smoothPos.copy(_desired);
    else this.smoothPos.lerp(_desired, k);
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(_target);
  }
}
