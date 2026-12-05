// phonedirections.js — 🧭 Directions from the phone's Maps app (phonemaps.js): walk (or drive, ride, fly) to a place
// instead of teleporting.
//   • a tall blue light pillar stands on the place, so you can see where it is from far off
//   • a row of glowing arrows lies on the ground in front of you, pointing the way
//   • a banner at the top of the screen says the place, how far it is and which way to turn (an arrow that turns as
//     you look around); ✕ on it stops the directions
//   • within 20 m: "You have arrived" and it all goes away
// The way is the straight line to the place (the game's roads and rails have no route finder), so for far places the
// banner suggests a train, a plane or the teleport. One guide at a time; a new one replaces the old.
// window.TCNM.directions: { start(place), stop(), active() } (place: { name, x, z }).
import * as THREE from 'three';
import { toast } from './hud.js';

const ARROWS = 9, GAP = 5.5, FIRST = 4;
let guide = null;            // { name, x, z }
let banner = null, timer = 0;
let beacon = null, arrows = null;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _fwd = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

const T = () => window.TCNM;

function fmtDist(d) { return d >= 1000 ? (d / 1000).toFixed(d >= 10000 ? 0 : 1) + ' km' : Math.round(d / 5) * 5 + ' m'; }

function ensureMeshes(scene) {
  if (beacon) { if (!beacon.parent) scene.add(beacon); if (!arrows.parent) scene.add(arrows); return; }
  // the light pillar: an open glowing tube with a bright ring on the ground (drawn without fog so it shows far off)
  beacon = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 260, 24, 1, true), glow);
  tube.position.y = 130;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfd9ff, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  core.position.y = 130;
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 48), new THREE.MeshBasicMaterial({ color: 0x5aa0ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12;
  beacon.add(tube, core, ring);
  beacon.renderOrder = 5;
  beacon.traverse((o) => { o.frustumCulled = false; o.__noCull = true; });
  beacon.__noCull = true;
  // the ground arrows: a flat chevron, instanced
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.9); sh.lineTo(0.85, -0.2); sh.lineTo(0.5, -0.2); sh.lineTo(0, 0.38); sh.lineTo(-0.5, -0.2); sh.lineTo(-0.85, -0.2); sh.closePath();
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2);                  // lie flat, tip toward -z…
  g.rotateY(Math.PI);                       // …then toward +z (the way the arrow is turned to)
  arrows = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x4f9bff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), ARROWS);
  arrows.frustumCulled = false; arrows.__noCull = true; arrows.renderOrder = 5;
  scene.add(beacon, arrows);
}

function ground(x, z, feetY) {
  const t = T();
  try { if (t.groundHeightAt) { const y = t.groundHeightAt(x, z, feetY); if (Number.isFinite(y)) return y; } } catch (e) { /* far off */ }
  try { if (t.heightAt) return t.heightAt(x, z); } catch (e) { /* nothing */ }
  return feetY;
}

function ensureBanner() {
  if (banner) return banner;
  banner = document.createElement('div');
  banner.id = 'dir-banner';
  banner.style.cssText = 'position:fixed;top:128px;left:50%;transform:translateX(-50%);z-index:33;display:none;align-items:center;gap:12px;'
    + 'background:#1a73e8;color:#fff;border-radius:16px;padding:8px 10px 8px 14px;font:600 15px -apple-system,"Segoe UI",Verdana,sans-serif;'
    + 'box-shadow:0 4px 16px rgba(0,0,0,.45);max-width:90vw;pointer-events:auto;';
  banner.innerHTML = '<span id="dir-arrow" style="display:inline-block;font-size:26px;line-height:1;transition:transform .12s linear;">⬆</span>'
    + '<span style="min-width:0;"><b id="dir-name" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></b><span id="dir-sub" style="font-weight:500;font-size:13px;opacity:.9;"></span></span>'
    + '<button type="button" id="dir-stop" title="Stop directions" style="border:none;background:rgba(255,255,255,.2);color:#fff;border-radius:10px;width:30px;height:30px;font:700 15px sans-serif;cursor:pointer;">✕</button>';
  document.body.appendChild(banner);
  banner.querySelector('#dir-stop').addEventListener('click', (e) => { e.stopPropagation(); stop(); });
  return banner;
}

function tick() {
  const t = T();
  if (!guide || !t || !t.player) return;
  const pp = t.player.group.position;
  const dx = guide.x - pp.x, dz = guide.z - pp.z, d = Math.hypot(dx, dz);
  if (d < 20) {
    const n = guide.name;
    stop();
    toast(`🧭 You have arrived: ${n}.`, 5000);
    return;
  }
  // the pillar on the place
  // (from the land itself, not a roof or a floor, so it rises from the street through any building on the spot)
  let by = pp.y; try { by = T().heightAt(guide.x, guide.z); } catch (e) { /* keep yours */ }
  beacon.position.set(guide.x, Number.isFinite(by) ? by : pp.y, guide.z);
  // arrows on the ground ahead of you, along the straight way there (fewer as you come close)
  const ux = dx / d, uz = dz / d, yaw = Math.atan2(ux, uz);
  _q.setFromAxisAngle(_up, yaw);
  let n = 0;
  for (let i = 0; i < ARROWS; i++) {
    const s = FIRST + i * GAP;
    if (s > d - 6) break;
    const x = pp.x + ux * s, z = pp.z + uz * s;
    const y = ground(x, z, pp.y + 2) + 0.12;
    const k = 1 - i / (ARROWS + 2);                 // the far ones a little smaller
    _s.set(k, 1, k);
    _m.compose(_p.set(x, y, z), _q, _s);
    arrows.setMatrixAt(n++, _m);
  }
  arrows.count = n;
  arrows.instanceMatrix.needsUpdate = true;
  // the banner: name, distance, and an arrow turned to where the place is from where you look
  const cam = t.camera;
  let rel = 0;
  if (cam) { cam.getWorldDirection(_fwd); rel = Math.atan2(ux, uz) - Math.atan2(_fwd.x, _fwd.z); }
  const deg = -rel * 180 / Math.PI;
  banner.querySelector('#dir-arrow').style.transform = `rotate(${deg.toFixed(1)}deg)`;
  banner.querySelector('#dir-name').textContent = guide.name;
  banner.querySelector('#dir-sub').textContent = fmtDist(d) + (d > 4000 ? ' · far: a train, a plane or the teleport is quicker' : ' · follow the blue arrows');
}

export function startDirections(place) {
  const t = T();
  if (!t || !t.scene || !place || !Number.isFinite(place.x) || !Number.isFinite(place.z)) return false;
  ensureMeshes(t.scene);
  ensureBanner().style.display = 'flex';
  guide = { name: place.name, x: place.x, z: place.z };
  beacon.visible = true; arrows.visible = true;
  clearInterval(timer);
  timer = setInterval(tick, 100);
  tick();
  return true;
}

export function stopDirections() { stop(); }
function stop() {
  guide = null;
  clearInterval(timer); timer = 0;
  if (banner) banner.style.display = 'none';
  if (beacon) beacon.visible = false;
  if (arrows) { arrows.visible = false; arrows.count = 0; }
}

export function directionsTarget() { return guide ? { ...guide } : null; }

// for the console and tests
window.__tcnm_directions = { start: startDirections, stop: stopDirections, target: directionsTarget, tick: () => tick() };
