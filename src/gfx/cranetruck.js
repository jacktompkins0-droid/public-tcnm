// gfx/cranetruck.js — the marshals' recovery crane truck at TX Speedway (src/cotasafety.js): it drives out of a marshals' gate,
// along the walkway inside the fence to a crashed car, swings its crane over, lifts the car onto its deck and takes it away.
// The truck is the flatbed tow truck (gfx/towtruck.js: the road-car builder's 'flatbed' cab and chassis, the aluminium
// deck) with a crane on the back of the cab: a turret, a two-part telescopic boom, the cable, a hook and a four-leg sling
// under a spreader bar (a race car is lifted by straps round its wheels, the hook above the middle of the car).
// Real size: a 3.5 t knuckle / telescopic crane, the boom 4.4 m stowed, 7.8 m out.
//   buildCraneTruck({ color, accent, name }) -> { group, truck (the tow truck parts), setCrane({ yaw, pitch, ext, drop }),
//     hookWorld(v3) (where the lifted car's middle hangs, in world space), deckWorld(v3, q) (the deck mount), seat }
//   yaw: 0 = the boom along the deck, pointing back; + turns it to the truck's left. pitch: up from level. ext 0..1.
//   drop: how far the hook hangs below the boom tip (metres).
import * as THREE from 'three';
import { mergeParts } from '../util.js';
import { buildTowTruck } from './towtruck.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r, h, n = 20) => new THREE.CylinderGeometry(r, r, h, n);
const CRANE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 });
const BOOM0 = 4.4, BOOM1 = 7.8;            // the boom's reach, stowed and fully out
export const CRANE_TOP = 2.95;             // the boom's pivot over the road

export function buildCraneTruck({ color = 0xe9ecef, accent = 0xff6a13, name = 'TX Speedway MARSHALS RECOVERY' } = {}) {
  const tt = buildTowTruck({ color, accent, name });
  const group = tt.group;
  const YEL = 0xf2b705, DARK = 0x26282c, STEEL = 0x8f959c;
  // the turret: a slewing ring on a pedestal behind the cab, over the deck's headboard
  const z0 = 2.0;
  const turret = new THREE.Group(); turret.position.set(0, 2.25, z0); group.add(turret);
  turret.add(new THREE.Mesh(mergeParts([
    { geo: Cy(0.5, 0.16, 28), color: DARK, y: 0.08 },
    { geo: Cy(0.42, 0.34, 28), color: YEL, y: 0.33 },
    { geo: B(0.5, 0.55, 0.62), color: YEL, y: 0.62 },                                       // the column
    { geo: B(0.12, 0.3, 0.3), color: DARK, x: 0.31, y: 0.62 }, { geo: B(0.12, 0.3, 0.3), color: DARK, x: -0.31, y: 0.62 },   // the ram mounts
  ]), CRANE_MAT));
  // the boom: pivots at the top of the column; built pointing along +z of its own frame
  const pivot = new THREE.Group(); pivot.position.set(0, CRANE_TOP - 2.25, 0); turret.add(pivot);
  pivot.add(new THREE.Mesh(mergeParts([
    { geo: B(0.42, 0.46, BOOM0), color: YEL, z: BOOM0 / 2 - 0.3 },
    { geo: B(0.44, 0.06, BOOM0 - 0.4), color: DARK, y: 0.24, z: BOOM0 / 2 - 0.3 },          // the dark top plate
    { geo: Cy(0.12, 0.6, 16).rotateZ(Math.PI / 2), color: STEEL },                         // the pivot pin
    { geo: B(0.1, 0.1, 0.1), color: 0xff3b1f, y: 0.3, z: BOOM0 - 0.6 },                    // a lamp
  ]), CRANE_MAT));
  const inner = new THREE.Group(); pivot.add(inner);
  inner.add(new THREE.Mesh(mergeParts([
    { geo: B(0.32, 0.34, BOOM0 - 0.6), color: 0xd9dcdf, z: (BOOM0 - 0.6) / 2 },
    { geo: Cy(0.17, 0.36, 18).rotateZ(Math.PI / 2), color: DARK, z: BOOM0 - 0.55 },        // the sheave at the tip
  ]), CRANE_MAT));
  // the cable, the hook and the sling (hanging straight down in world space: kept level each frame)
  const hang = new THREE.Group(); group.add(hang);
  const cable = new THREE.Mesh(Cy(0.018, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.6, roughness: 0.4 }));
  hang.add(cable);
  const hook = new THREE.Mesh(mergeParts([
    { geo: B(0.22, 0.34, 0.16), color: YEL, y: -0.17 },
    { geo: new THREE.TorusGeometry(0.11, 0.03, 8, 16, Math.PI * 1.4), color: STEEL, y: -0.42 },
    { geo: B(1.9, 0.08, 0.1), color: YEL, y: -0.62 },                                        // the spreader bar
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {                               // the four straps to the wheels
      const a = new THREE.Vector3(sx * 0.9, -0.62, 0), b = new THREE.Vector3(sx * 0.85, -1.55, sz * 1.7);
      const d = b.clone().sub(a), g = Cy(0.02, d.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      const m = a.clone().add(b).multiplyScalar(0.5); return { geo: g, color: 0xff6a13, x: m.x, y: m.y, z: m.z };
    }),
  ]), CRANE_MAT);
  hang.add(hook);
  let st = { yaw: 0, pitch: 0, ext: 0, drop: 0.6 };
  const _v = new THREE.Vector3(), _tip = new THREE.Vector3();
  function setCrane(o) {
    st = { ...st, ...o };
    turret.rotation.y = Math.PI + st.yaw;                          // (0: pointing back over the deck)
    pivot.rotation.x = -st.pitch;
    inner.position.z = st.ext * (BOOM1 - BOOM0);
    group.updateMatrixWorld(true);
    tipLocal(_tip);
    const d = Math.max(0.3, st.drop);
    cable.scale.set(1, d, 1); cable.position.set(_tip.x, _tip.y - d / 2, _tip.z);
    hook.position.set(_tip.x, _tip.y - d, _tip.z);
    // (the hook hangs straight down whatever the truck's yaw: hang is in the truck frame, the truck only turns about y)
    hook.rotation.y = turret.rotation.y;
  }
  // the boom tip in the truck's frame
  function tipLocal(v) { v.set(0, 0, BOOM0 - 0.55 + st.ext * (BOOM1 - BOOM0)); inner.updateMatrixWorld(true); v.applyMatrix4(pivot.matrix); v.applyMatrix4(turret.matrix); return v; }
  // where the lifted car's middle is, in world space (the straps reach the car's wheels 1.55 m under the hook)
  function hookWorld(v) { tipLocal(v); v.y -= Math.max(0.3, st.drop) + 1.75; return group.localToWorld(v); }
  // the car's place on the deck, in world space, and the truck's facing
  function deckWorld(v) { v.set(0, 0.2, 0); return tt.mount.localToWorld(v); }
  setCrane({});
  return { group, truck: tt, setCrane, hookWorld, deckWorld, seat: tt.seat, get state() { return st; }, boomYaw: () => turret.rotation.y };
}
