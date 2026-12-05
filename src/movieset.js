// movieset.js — TCNM Studios movie backlot at [1240, 470] on the Texas grass.
// A fake western street of false-front building props (thin facades held up by
// visible diagonal braces behind), a sweeping camera crane, tripod cameras,
// light stands, a director's chair, a giant TCNM STUDIOS clapperboard sign,
// a green-screen wall and a shiny star trailer. Chunky merged vertex-color
// geometry — one mesh per object — sitting on heightAt() ground.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addBlocker } from './world.js';
import { roofGeo, taperBoxGeo } from './shapes.js';

// --- palette -----------------------------------------------------------------
const RAW = 0x8a6543;     // raw lumber (the backs of the props)
const BRACE = 0x6e5340;   // darker brace timber
const DARK = 0x2c2c30;
const STEEL = 0x6a7078;
const GLASS = 0x9fd8f0;
const GOLD = 0xe8b832;
const SANDBAG = 0xc9b693;

// --- shared helpers ----------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// canvas-painted board sign (same family as towns.js paintedSign)
function paintedSign(lines, opt = {}) {
  const W = opt.canvasW || 512, H = opt.canvasH || 128;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#6e5a44';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = opt.fg || '#f0e6c8'; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = opt.fg || '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    const size = opt.sizes ? opt.sizes[i] : 44;
    ctx.font = `bold ${size}px Georgia, serif`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: opt.bg || '#6e5a44' });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(opt.w || 5, opt.h || 1.4, 0.14),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// flat 5-point gold star (faces +z), for the trailer door
function starGeo(rOut, rIn) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? rOut : rIn;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

// =============================================================================
// THE FAKE WESTERN STREET — thin false fronts on visible diagonal kick braces
// =============================================================================
// shared frame: thin facade board + cornice, raw stud framing on the back,
// and the diagonal braces (with foot boards + sandbags) holding it all up
function falseFrontParts(w, h, color, trim) {
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, 0.26), color, y: h / 2 },
    { geo: new THREE.BoxGeometry(w + 0.5, 0.34, 0.5), color: trim, y: h + 0.07 },
  ];
  const nStud = Math.max(3, Math.round(w / 2.4));
  for (let i = 0; i < nStud; i++) {
    const lx = -w / 2 + 0.5 + (w - 1.0) * (i / (nStud - 1));
    parts.push({ geo: new THREE.BoxGeometry(0.22, h - 0.5, 0.16), color: RAW, x: lx, y: (h - 0.5) / 2, z: -0.21 });
  }
  parts.push({ geo: new THREE.BoxGeometry(w - 0.6, 0.2, 0.14), color: RAW, y: h * 0.32, z: -0.23 });
  parts.push({ geo: new THREE.BoxGeometry(w - 0.6, 0.2, 0.14), color: RAW, y: h * 0.7, z: -0.23 });
  // diagonal braces from the top back down to the ground — build the braces!
  const a = h * 0.74, b = h * 0.52;
  const len = Math.hypot(a, b) + 0.2;
  const rx = Math.atan2(b, a); // top tips toward the facade (+z)
  const bxs = w >= 11 ? [-w / 2 + 0.9, 0, w / 2 - 0.9] : [-w / 2 + 0.9, w / 2 - 0.9];
  for (const lx of bxs) {
    parts.push({ geo: new THREE.BoxGeometry(0.26, len, 0.2), color: BRACE, x: lx, y: a / 2, z: -0.2 - b / 2, rx });
    parts.push({ geo: new THREE.BoxGeometry(0.6, 0.24, 1.6), color: BRACE, x: lx, y: 0.12, z: -0.2 - b });
    parts.push({ geo: new THREE.BoxGeometry(0.85, 0.55, 0.6), color: SANDBAG, x: lx, y: 0.28, z: -0.2 - b + 0.85 });
  }
  return parts;
}

// facade blocker is THIN — you can't walk through the front, but you can walk
// around the ends and behind it to see the bracing
function placeFacade(scene, parts, x, z, w, h) {
  const mesh = staticMesh(parts);
  const g = heightAt(x, z);
  mesh.position.set(x, g, z);
  scene.add(mesh);
  addBlocker(x, z, 0, w / 2 + 0.2, 0.5, g + h);
  return g;
}

function buildWesternStreet(scene) {
  const STREET_Z = 452; // fronts face +z, toward the cameras and crew

  // 1) SALOON — stepped false top, swinging doors left ajar
  {
    const w = 11, h = 7.2;
    const parts = falseFrontParts(w, h, 0xb98a5e, 0x5b4632);
    parts.push({ geo: new THREE.BoxGeometry(5.0, 1.2, 0.26), color: 0xb98a5e, y: h + 0.55 });
    parts.push({ geo: new THREE.BoxGeometry(5.5, 0.3, 0.42), color: 0x5b4632, y: h + 1.2 });
    parts.push({ geo: new THREE.BoxGeometry(1.6, 2.4, 0.1), color: DARK, y: 1.2, z: 0.13 });
    parts.push({ geo: new THREE.BoxGeometry(0.6, 1.25, 0.08), color: 0x5b4632, x: -0.35, y: 1.45, z: 0.2, ry: 0.5 });
    parts.push({ geo: new THREE.BoxGeometry(0.6, 1.25, 0.08), color: 0x5b4632, x: 0.35, y: 1.45, z: 0.2, ry: -0.5 });
    for (const lx of [-2.8, 2.8]) {
      parts.push({ geo: new THREE.BoxGeometry(1.4, 1.3, 0.1), color: GLASS, x: lx, y: 2.0, z: 0.15 });
      parts.push({ geo: new THREE.BoxGeometry(1.3, 1.2, 0.1), color: GLASS, x: lx, y: 5.1, z: 0.15 });
    }
    parts.push({ geo: new THREE.BoxGeometry(w - 2, 0.16, 0.7), color: 0x5b4632, y: 3.85, z: 0.4 }); // fake balcony
    for (let i = 0; i < 6; i++) {
      parts.push({ geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x5b4632, x: -4.2 + i * 1.68, y: 4.25, z: 0.68 });
    }
    const g = placeFacade(scene, parts, 1212, STREET_Z, w, h + 1.3);
    const sign = paintedSign(['SALOON'], { w: 4.2, h: 1.1, bg: '#7a2a1e', fg: '#f0e6c8', sizes: [60], canvasW: 512, canvasH: 128 });
    sign.position.set(1212, g + 6.1, STREET_Z + 0.24);
    scene.add(sign);
  }

  // 2) BANK — stone front with a pediment and columns
  {
    const w = 9, h = 6.2;
    const parts = falseFrontParts(w, h, 0xd9cfb8, 0xb5a87f);
    parts.push({ geo: taperBoxGeo(9.6, 0.5, 0.7, 0.5, 1.7), color: 0xcabd9e, y: h + 1.1 });
    parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.32, 3.6, 10), color: 0xe8e0cc, x: -1.6, y: 1.8, z: 0.4 });
    parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.32, 3.6, 10), color: 0xe8e0cc, x: 1.6, y: 1.8, z: 0.4 });
    parts.push({ geo: new THREE.BoxGeometry(1.3, 2.6, 0.1), color: DARK, y: 1.3, z: 0.15 });
    parts.push({ geo: new THREE.BoxGeometry(1.0, 1.4, 0.1), color: GLASS, x: -3.1, y: 2.3, z: 0.15 });
    parts.push({ geo: new THREE.BoxGeometry(1.0, 1.4, 0.1), color: GLASS, x: 3.1, y: 2.3, z: 0.15 });
    const g = placeFacade(scene, parts, 1226, STREET_Z, w, h + 1.9);
    const sign = paintedSign(['BANK'], { w: 3.0, h: 1.0, bg: '#23364a', fg: '#f0e6c8', sizes: [60], canvasW: 384, canvasH: 128 });
    sign.position.set(1226, g + 4.6, STREET_Z + 0.24);
    scene.add(sign);
  }

  // 3) HOTEL — the tall one, two rows of windows
  // (5 Dec 2026: was 12 m wide at x 1241: the F1 spur crosses the street line at x 1245.5 and ran through its east end.
  //  Now 10 m wide at x 1235, so the spur passes in the gap between the hotel and the jail.)
  {
    const w = 10, h = 8.4;
    const parts = falseFrontParts(w, h, 0xc97f6a, 0x8a4a38);
    parts.push({ geo: new THREE.BoxGeometry(w + 1.0, 0.4, 0.6), color: 0x8a4a38, y: h - 1.4 }); // belt cornice
    for (const lx of [-3.6, -1.2, 1.2, 3.6]) {
      parts.push({ geo: new THREE.BoxGeometry(1.2, 1.5, 0.1), color: GLASS, x: lx, y: 2.4, z: 0.15 });
      parts.push({ geo: new THREE.BoxGeometry(1.2, 1.5, 0.1), color: GLASS, x: lx, y: 5.5, z: 0.15 });
    }
    parts.push({ geo: new THREE.BoxGeometry(1.4, 2.4, 0.1), color: DARK, y: 1.2, z: 0.16 });
    const g = placeFacade(scene, parts, 1235, STREET_Z, w, h);
    const sign = paintedSign(['HOTEL'], { w: 4.4, h: 1.1, bg: '#2e5a3a', fg: '#f0e6c8', sizes: [60], canvasW: 512, canvasH: 128 });
    sign.position.set(1235, g + 7.5, STREET_Z + 0.24);
    scene.add(sign);
  }

  // 4) JAIL — squat and gray with a barred window
  {
    const w = 8, h = 5.2;
    const parts = falseFrontParts(w, h, 0x9a948a, 0x6e6356);
    parts.push({ geo: new THREE.BoxGeometry(1.2, 2.2, 0.1), color: 0x4a3526, x: -1.4, y: 1.1, z: 0.15 });
    parts.push({ geo: new THREE.BoxGeometry(1.2, 0.18, 0.06), color: DARK, x: -1.4, y: 1.6, z: 0.22 }); // strap
    parts.push({ geo: new THREE.BoxGeometry(1.3, 1.1, 0.1), color: DARK, x: 1.8, y: 2.6, z: 0.15 });
    for (let i = 0; i < 4; i++) {
      parts.push({ geo: new THREE.BoxGeometry(0.07, 1.25, 0.06), color: 0x3a3a3e, x: 1.35 + i * 0.3, y: 2.6, z: 0.21 });
    }
    const g = placeFacade(scene, parts, 1255, STREET_Z, w, h);
    const sign = paintedSign(['JAIL'], { w: 2.6, h: 0.95, bg: '#3a3a3e', fg: '#f0e6c8', sizes: [60], canvasW: 320, canvasH: 128 });
    sign.position.set(1255, g + 4.2, STREET_Z + 0.24);
    scene.add(sign);
  }

  // 5) GENERAL STORE — striped awning over big display windows
  {
    const w = 10, h = 6.6;
    const parts = falseFrontParts(w, h, 0x9db6c9, 0x5b4632);
    parts.push({ geo: new THREE.BoxGeometry(3.4, 1.0, 0.26), color: 0x9db6c9, y: h + 0.45 }); // arched-ish top step
    for (const lx of [-2.6, 2.6]) {
      parts.push({ geo: new THREE.BoxGeometry(2.0, 1.6, 0.1), color: GLASS, x: lx, y: 1.9, z: 0.15 });
    }
    parts.push({ geo: new THREE.BoxGeometry(1.3, 2.3, 0.1), color: 0x5b4632, y: 1.15, z: 0.16 });
    for (let i = 0; i < 5; i++) {
      const c = i % 2 === 0 ? 0xd9402e : 0xf2efe6;
      parts.push({ geo: new THREE.BoxGeometry(1.9, 0.12, 1.5), color: c, x: -3.8 + i * 1.9, y: 3.15, z: 0.85, rx: 0.28 });
    }
    const g = placeFacade(scene, parts, 1269, STREET_Z, w, h + 1.0);
    const sign = paintedSign(['GENERAL STORE'], { w: 5.0, h: 1.0, bg: '#9c2f24', fg: '#f0e6c8', sizes: [52], canvasW: 512, canvasH: 96 });
    sign.position.set(1269, g + 5.6, STREET_Z + 0.24);
    scene.add(sign);
  }
}

// dressed dirt street in front of the facades + a few set-dressing props
function buildStreetDressing(scene) {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const cx = 1213 + i * 14;
    const g = heightAt(cx, 457.5);
    parts.push({ geo: new THREE.BoxGeometry(14.6, 0.5, 9), color: 0xc9a06b, x: cx, y: g - 0.12, z: 457.5 });
  }
  // hitching rail + water trough by the saloon
  {
    const g = heightAt(1212, 458.5);
    parts.push({ geo: new THREE.BoxGeometry(0.14, 1.0, 0.14), color: BRACE, x: 1210, y: g + 0.5, z: 458.5 });
    parts.push({ geo: new THREE.BoxGeometry(0.14, 1.0, 0.14), color: BRACE, x: 1214, y: g + 0.5, z: 458.5 });
    parts.push({ geo: new THREE.BoxGeometry(4.3, 0.13, 0.13), color: RAW, x: 1212, y: g + 0.95, z: 458.5 });
    parts.push({ geo: new THREE.BoxGeometry(1.8, 0.55, 0.8), color: 0x6e5340, x: 1216.5, y: g + 0.28, z: 458.2 });
    parts.push({ geo: new THREE.BoxGeometry(1.6, 0.1, 0.6), color: 0x4d7d9c, x: 1216.5, y: g + 0.52, z: 458.2 });
  }
  // barrels by the general store
  {
    const g = heightAt(1265, 457);
    parts.push({ geo: new THREE.CylinderGeometry(0.45, 0.5, 0.95, 10), color: RAW, x: 1265, y: g + 0.48, z: 457 });
    parts.push({ geo: new THREE.CylinderGeometry(0.45, 0.5, 0.95, 10), color: 0x7a5a3c, x: 1266, y: g + 0.48, z: 457.8 });
  }
  scene.add(staticMesh(parts));
}

// =============================================================================
// THE CREW GEAR
// =============================================================================
// camera crane: static counterbalanced base + a boom that sweeps in update()
function buildCrane(scene) {
  const x = 1216, z = 478;
  const g = heightAt(x, z);
  // base cart
  {
    const parts = [
      { geo: new THREE.BoxGeometry(3.0, 0.5, 2.2), color: 0xc8372e, y: 0.7 },
      { geo: new THREE.CylinderGeometry(0.55, 0.75, 1.0, 10), color: STEEL, y: 1.45 },
      { geo: new THREE.BoxGeometry(0.5, 0.4, 0.7), color: DARK, x: 1.1, y: 1.15 }, // control box
    ];
    for (const [lx, lz] of [[-1.1, -0.95], [1.1, -0.95], [-1.1, 0.95], [1.1, 0.95]]) {
      parts.push({ geo: new THREE.CylinderGeometry(0.4, 0.4, 0.28, 10), color: DARK, x: lx, y: 0.42, z: lz, rz: Math.PI / 2 });
    }
    const base = staticMesh(parts);
    base.position.set(x, g, z);
    scene.add(base);
    addBlocker(x, z, 0, 1.7, 1.4, g + 1.6);
  }
  // boom (pivots at the pedestal top): lattice arm, counterweight, boxy camera
  const parts = [
    { geo: new THREE.BoxGeometry(0.42, 0.5, 13.5), color: GOLD, z: 3.85 },
    { geo: new THREE.BoxGeometry(0.3, 0.26, 13.5), color: GOLD, y: 0.55, z: 3.85 },
  ];
  for (const lz of [0, 3, 6, 9]) {
    parts.push({ geo: new THREE.BoxGeometry(0.12, 0.55, 0.12), color: GOLD, y: 0.28, z: lz });
  }
  parts.push({ geo: new THREE.BoxGeometry(1.5, 1.2, 1.7), color: DARK, y: -0.15, z: -2.4 }); // counterweight
  parts.push({ geo: new THREE.BoxGeometry(1.7, 0.3, 1.9), color: 0x3a3a3e, y: -0.85, z: -2.4 });
  parts.push({ geo: new THREE.BoxGeometry(0.85, 0.85, 1.4), color: DARK, z: 10.9 }); // camera body
  parts.push({ geo: new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10), color: 0x1b1b1f, z: 11.75, rx: Math.PI / 2 });
  parts.push({ geo: taperBoxGeo(0.5, 0.5, 0.95, 0.95, 0.5), color: 0x1b1b1f, z: 12.15, rx: Math.PI / 2 }); // matte box
  parts.push({ geo: new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), color: 0x3a3a3e, y: 0.75, z: 10.55, rz: Math.PI / 2 });
  parts.push({ geo: new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), color: 0x3a3a3e, y: 0.75, z: 11.25, rz: Math.PI / 2 });
  const boom = staticMesh(parts);
  boom.position.set(x, g + 2.3, z);
  boom.rotation.order = 'YXZ';
  boom.rotation.x = -0.1; // camera end rides a little high
  scene.add(boom);
  return { boom, yaw0: Math.atan2(1240 - x, 452 - z) };
}

// boxy film camera on a wooden tripod, aimed at (tx, tz)
function tripodCamera(scene, x, z, tx, tz) {
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(0.09, 1.7, 0.09), color: 0x4a3526, x: -0.32, y: 0.8, z: 0.16, rz: 0.42 },
    { geo: new THREE.BoxGeometry(0.09, 1.7, 0.09), color: 0x4a3526, x: 0.32, y: 0.8, z: 0.16, rz: -0.42 },
    { geo: new THREE.BoxGeometry(0.09, 1.7, 0.09), color: 0x4a3526, y: 0.8, z: -0.36, rx: -0.45 },
    { geo: new THREE.BoxGeometry(0.42, 0.12, 0.42), color: DARK, y: 1.6 },
    { geo: new THREE.BoxGeometry(0.55, 0.6, 0.85), color: DARK, y: 2.0 },
    { geo: new THREE.CylinderGeometry(0.16, 0.2, 0.45, 10), color: 0x1b1b1f, y: 2.0, z: 0.62, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), color: 0x3a3a3e, y: 2.55, z: -0.12, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), color: 0x3a3a3e, y: 2.55, z: 0.26, rz: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.3, 0.06, 0.06), color: STEEL, x: 0.4, y: 1.9 }, // crank
    { geo: new THREE.BoxGeometry(0.06, 0.18, 0.06), color: 0xc8372e, x: 0.52, y: 1.82 },
  ];
  const cam = staticMesh(parts);
  cam.position.set(x, g, z);
  cam.rotation.y = Math.atan2(tx - x, tz - z);
  scene.add(cam);
}

// light stand: big square light on a pole, aimed down at the street
function lightStand(scene, x, z, tx, tz) {
  const g = heightAt(x, z);
  const tilt = 0.32;
  const ny = -Math.sin(tilt), nz = Math.cos(tilt); // tilted face normal
  const parts = [
    { geo: new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), color: STEEL, y: 1.3 },
    { geo: new THREE.BoxGeometry(0.08, 1.0, 0.08), color: STEEL, x: -0.4, y: 0.4, rz: 0.7 },
    { geo: new THREE.BoxGeometry(0.08, 1.0, 0.08), color: STEEL, x: 0.4, y: 0.4, rz: -0.7 },
    { geo: new THREE.BoxGeometry(0.08, 1.0, 0.08), color: STEEL, y: 0.4, z: -0.4, rx: -0.7 },
    { geo: new THREE.BoxGeometry(1.5, 1.5, 0.5), color: DARK, y: 3.1, rx: tilt },
    { geo: new THREE.BoxGeometry(1.3, 1.3, 0.08), color: 0xfff6c8, y: 3.1 + ny * 0.28, z: nz * 0.28, rx: tilt }, // glowing face
    // barn-door flaps
    { geo: new THREE.BoxGeometry(1.55, 0.5, 0.08), color: 0x3a3a3e, y: 3.95, z: 0.42, rx: -0.85 },
    { geo: new THREE.BoxGeometry(1.55, 0.5, 0.08), color: 0x3a3a3e, y: 2.4, z: 0.5, rx: 1.35 },
    { geo: new THREE.BoxGeometry(0.08, 1.4, 0.5), color: 0x3a3a3e, x: -0.82, y: 3.05, z: 0.42, ry: 0.6 },
    { geo: new THREE.BoxGeometry(0.08, 1.4, 0.5), color: 0x3a3a3e, x: 0.82, y: 3.05, z: 0.42, ry: -0.6 },
    { geo: new THREE.BoxGeometry(0.8, 0.5, 0.55), color: SANDBAG, x: 0.45, y: 0.26, z: -0.3 }, // sandbag
  ];
  const light = staticMesh(parts);
  light.position.set(x, g, z);
  light.rotation.y = Math.atan2(tx - x, tz - z);
  scene.add(light);
}

// director's chair with the script on the seat + a megaphone on the grass
function directorsChair(scene, x, z) {
  const g = heightAt(x, z);
  const W = 0x4a3526;
  const parts = [
    { geo: new THREE.BoxGeometry(0.07, 1.35, 0.07), color: W, x: -0.5, y: 0.6, rx: 0.55 },
    { geo: new THREE.BoxGeometry(0.07, 1.35, 0.07), color: W, x: -0.5, y: 0.6, rx: -0.55 },
    { geo: new THREE.BoxGeometry(0.07, 1.35, 0.07), color: W, x: 0.5, y: 0.6, rx: 0.55 },
    { geo: new THREE.BoxGeometry(0.07, 1.35, 0.07), color: W, x: 0.5, y: 0.6, rx: -0.55 },
    { geo: new THREE.BoxGeometry(1.1, 0.09, 0.55), color: 0xc8372e, y: 0.95 },
    { geo: new THREE.BoxGeometry(0.07, 0.75, 0.07), color: W, x: -0.5, y: 1.35, z: -0.24 },
    { geo: new THREE.BoxGeometry(0.07, 0.75, 0.07), color: W, x: 0.5, y: 1.35, z: -0.24 },
    { geo: new THREE.BoxGeometry(1.1, 0.42, 0.08), color: 0xc8372e, y: 1.55, z: -0.24 },
    { geo: new THREE.BoxGeometry(0.6, 0.06, 0.08), color: W, x: -0.55, y: 1.12, rz: 0, ry: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.6, 0.06, 0.08), color: W, x: 0.55, y: 1.12, ry: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.45, 0.05, 0.6), color: 0xf2efe6, x: 0.12, y: 1.02, ry: 0.3 }, // the script
    // megaphone on the ground beside the chair (small end = mouthpiece)
    { geo: new THREE.ConeGeometry(0.34, 0.7, 10), color: 0xf2efe6, x: 1.2, y: 0.36, z: 0.35, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.09, 0.12, 0.25, 8), color: DARK, x: 0.72, y: 0.36, z: 0.35, rz: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.3, 0.08, 0.06), color: DARK, x: 1.2, y: 0.62, z: 0.35 }, // handle
  ];
  const chair = staticMesh(parts);
  chair.position.set(x, g, z);
  chair.rotation.y = Math.PI; // facing the street
  scene.add(chair);
}

// =============================================================================
// THE GIANT CLAPPERBOARD SIGN — 'TCNM STUDIOS', stripes painted on canvas
// =============================================================================
function clapperboardSign() {
  const W = 1024, H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1b1b1f';
  ctx.fillRect(0, 0, W, H);
  const band = H * 0.21;
  ctx.fillStyle = '#f2f2ee';
  ctx.fillRect(0, 0, W, band);
  ctx.fillStyle = '#1b1b1f';
  for (let x = -band; x < W + band; x += band * 1.6) { // slanted black stripes
    ctx.beginPath();
    ctx.moveTo(x, band); ctx.lineTo(x + band * 0.8, band);
    ctx.lineTo(x + band * 1.6, 0); ctx.lineTo(x + band * 0.8, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#f2f2ee'; ctx.lineWidth = 8;
  ctx.strokeRect(10, band + 10, W - 20, H - band - 20);
  ctx.fillStyle = '#f2f2ee';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 128px Georgia, serif';
  ctx.fillText('TCNM STUDIOS', W / 2, H * 0.56);
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('SCENE 1  •  TAKE 3', W / 2, H * 0.84);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x1b1b1f });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 0.3), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

function buildClapperboard(scene) {
  const sx = 1242, sz = 498; // the studio gate landmark, well clear of the highway
  const g = heightAt(sx, sz);
  const boardY = g + 5.3;
  const topY = boardY + 2.1;
  const parts = [];
  // posts with movie-set kick braces of their own
  for (const px of [sx - 3.4, sx + 3.4]) {
    parts.push({ geo: new THREE.BoxGeometry(0.3, 3.6, 0.3), color: BRACE, x: px, y: g + 1.8, z: sz });
    parts.push({ geo: new THREE.BoxGeometry(0.22, 4.0, 0.18), color: RAW, x: px, y: g + 1.6, z: sz - 1.35, rx: 0.64 });
    parts.push({ geo: new THREE.BoxGeometry(0.6, 0.22, 1.4), color: RAW, x: px, y: g + 0.12, z: sz - 2.55 });
    parts.push({ geo: new THREE.BoxGeometry(0.85, 0.55, 0.6), color: SANDBAG, x: px, y: g + 0.28, z: sz - 1.9 });
  }
  // the open clapper arm: alternating black/white sticks hinged at the left
  const hx = sx - 4.35, hy = topY + 0.3, ang = 0.26, segLen = 1.13;
  parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.16, 0.55, 8), color: 0x3a3a3e, x: hx, y: topY + 0.08, z: sz, rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const d = (i + 0.5) * segLen;
    parts.push({
      geo: new THREE.BoxGeometry(segLen + 0.05, 0.55, 0.28), color: i % 2 ? 0xf2f2ee : 0x1b1b1f,
      x: hx + Math.cos(ang) * d, y: hy + Math.sin(ang) * d, z: sz, rz: ang,
    });
  }
  scene.add(staticMesh(parts));
  const board = clapperboardSign();
  board.position.set(sx, boardY, sz);
  scene.add(board);
  addBlocker(sx, sz, 0, 4.7, 0.55, g + 7.6);
}

// =============================================================================
// GREEN SCREEN WALL — bright green on a scaffold frame, marker-X tape hints
// =============================================================================
function buildGreenScreen(scene) {
  const x = 1286, z = 470, yaw = -Math.PI / 2; // faces west, toward the lot
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(15, 6.4, 0.16), color: 0x2bd24b, y: 3.6 },
    { geo: new THREE.BoxGeometry(15.6, 0.26, 0.26), color: STEEL, y: 7.0, z: -0.25 },
    { geo: new THREE.BoxGeometry(15.6, 0.26, 0.26), color: STEEL, y: 0.35, z: -0.25 },
  ];
  for (const lx of [-5, 0, 5]) { // tracking-marker X tape
    for (const ly of [2.4, 4.8]) {
      parts.push({ geo: new THREE.BoxGeometry(0.6, 0.08, 0.05), color: 0xf2f2ee, x: lx, y: ly, z: 0.13, rz: Math.PI / 4 });
      parts.push({ geo: new THREE.BoxGeometry(0.6, 0.08, 0.05), color: 0xf2f2ee, x: lx, y: ly, z: 0.13, rz: -Math.PI / 4 });
    }
  }
  const a = 5.8, b = 3.4, len = Math.hypot(a, b) + 0.2, rx = Math.atan2(b, a);
  for (const lx of [-7.5, -2.5, 2.5, 7.5]) {
    parts.push({ geo: new THREE.BoxGeometry(0.26, 7.4, 0.26), color: STEEL, x: lx, y: 3.7, z: -0.25 });
    parts.push({ geo: new THREE.BoxGeometry(0.2, len, 0.16), color: STEEL, x: lx, y: a / 2, z: -0.3 - b / 2, rx });
    parts.push({ geo: new THREE.BoxGeometry(0.55, 0.2, 1.3), color: STEEL, x: lx, y: 0.1, z: -0.3 - b });
    parts.push({ geo: new THREE.BoxGeometry(0.85, 0.55, 0.6), color: SANDBAG, x: lx, y: 0.28, z: -0.3 - b + 0.8 });
  }
  const wall = staticMesh(parts);
  wall.position.set(x, g, z);
  wall.rotation.y = yaw;
  scene.add(wall);
  addBlocker(x, z, yaw, 7.9, 0.7, g + 7.4);
}

// =============================================================================
// THE STAR TRAILER — shiny silver, gold trim, gold star on the door
// =============================================================================
function buildStarTrailer(scene) {
  const x = 1206, z = 489, yaw = 0.55;
  const g = heightAt(x, z);
  const SILVER = 0xd4dade;
  const parts = [
    { geo: new THREE.BoxGeometry(8.4, 2.5, 3.0), color: SILVER, y: 2.15 },
    { geo: roofGeo(3.0, 0.6, 8.4), color: 0xb9c0c6, y: 3.4, ry: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(8.0, 0.45, 2.9), color: 0x9aa1a8, y: 0.78 },
    { geo: new THREE.BoxGeometry(8.4, 0.22, 0.06), color: GOLD, y: 2.9, z: 1.53 },
    { geo: new THREE.BoxGeometry(8.4, 0.22, 0.06), color: GOLD, y: 2.9, z: -1.53 },
    { geo: new THREE.BoxGeometry(0.95, 1.85, 0.12), color: 0x8a9097, x: 1.7, y: 1.85, z: 1.53 },
    { geo: starGeo(0.4, 0.16), color: GOLD, x: 1.7, y: 2.32, z: 1.62 }, // the gold star
    { geo: new THREE.BoxGeometry(0.5, 0.32, 0.06), color: GLASS, x: 1.7, y: 1.45, z: 1.61 },
    { geo: new THREE.BoxGeometry(1.5, 0.9, 0.08), color: GLASS, x: -1.4, y: 2.6, z: 1.52 },
    { geo: new THREE.BoxGeometry(1.5, 0.9, 0.08), color: GLASS, x: 0.2, y: 2.6, z: -1.52 },
    { geo: new THREE.BoxGeometry(1.5, 0.1, 0.9), color: 0xc8372e, x: 1.7, y: 3.05, z: 1.9, rx: 0.3 }, // awning
    { geo: new THREE.BoxGeometry(0.9, 0.18, 0.5), color: RAW, x: 1.7, y: 0.55, z: 1.85 },
    { geo: new THREE.BoxGeometry(0.9, 0.18, 0.5), color: RAW, x: 1.7, y: 0.25, z: 2.15 },
    // tandem wheels toward the back, hitch A-frame + jack at the front
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), color: 0x26262a, x: -1.4, y: 0.5, z: 1.4, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), color: 0x26262a, x: -2.6, y: 0.5, z: 1.4, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), color: 0x26262a, x: -1.4, y: 0.5, z: -1.4, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), color: 0x26262a, x: -2.6, y: 0.5, z: -1.4, rx: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(1.7, 0.16, 0.16), color: STEEL, x: 4.85, y: 0.85, z: 0.45, ry: 0.55 },
    { geo: new THREE.BoxGeometry(1.7, 0.16, 0.16), color: STEEL, x: 4.85, y: 0.85, z: -0.45, ry: -0.55 },
    { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), color: STEEL, x: 5.5, y: 0.45 },
    { geo: new THREE.BoxGeometry(0.3, 0.25, 0.3), color: DARK, x: 5.55, y: 0.92 },
    { geo: new THREE.BoxGeometry(0.6, 0.18, 0.6), color: 0x9aa1a8, x: -2.0, y: 4.05 }, // roof vent
  ];
  const trailer = staticMesh(parts);
  trailer.position.set(x, g, z);
  trailer.rotation.y = yaw;
  scene.add(trailer);
  addBlocker(x, z, yaw, 4.4, 1.7, g + 4.0);
}

// =============================================================================
// CRATES, CABLE REELS & CABLES — scattered prop clutter, one merged mesh
// =============================================================================
function crateCluster(parts, rng, x, z) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.BoxGeometry(1.25, 1.05, 1.25), color: 0xb08a5a, x, y: g + 0.52, z, ry: rng() * 0.4 });
  parts.push({ geo: new THREE.BoxGeometry(1.1, 0.95, 1.1), color: 0x9c7848, x: x + 1.3, y: g + 0.47, z: z + 0.35, ry: rng() * 0.5 });
  parts.push({ geo: new THREE.BoxGeometry(1.0, 0.9, 1.0), color: 0xb08a5a, x: x + 0.55, y: g + 1.5, z: z + 0.15, ry: rng() * 0.6 });
}

function cableReel(parts, x, z, upright) {
  const g = heightAt(x, z);
  if (upright) { // standing on its rims, ready to roll
    parts.push({ geo: new THREE.CylinderGeometry(1.05, 1.05, 0.16, 12), color: 0x9c7848, x: x - 0.45, y: g + 1.05, z, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(1.05, 1.05, 0.16, 12), color: 0x9c7848, x: x + 0.45, y: g + 1.05, z, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.42, 0.8, 10), color: BRACE, x, y: g + 1.05, z, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(0.62, 0.62, 0.72, 10), color: 0x26262a, x, y: g + 1.05, z, rz: Math.PI / 2 });
  } else { // lying flat like a table
    parts.push({ geo: new THREE.CylinderGeometry(1.05, 1.05, 0.16, 12), color: 0x9c7848, x, y: g + 0.1, z });
    parts.push({ geo: new THREE.CylinderGeometry(1.05, 1.05, 0.16, 12), color: 0x9c7848, x, y: g + 0.98, z });
    parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.42, 0.75, 10), color: BRACE, x, y: g + 0.54, z });
    parts.push({ geo: new THREE.CylinderGeometry(0.6, 0.6, 0.68, 10), color: 0x26262a, x, y: g + 0.54, z });
  }
}

function buildProps(scene, rng) {
  const parts = [];
  crateCluster(parts, rng, 1270, 484);   // by the green screen
  crateCluster(parts, rng, 1218, 443);   // hidden behind the saloon
  cableReel(parts, 1276, 488, true);
  cableReel(parts, 1221, 444.5, false);
  // black power cables snaking from the crane toward the lights
  let cx = 1218.5, cz = 475;
  for (let i = 0; i < 4; i++) {
    const ry = 0.5 + Math.sin(i * 2.1) * 0.55;
    const gc = heightAt(cx, cz);
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.12, 2.6), color: 0x26262a, x: cx, y: gc + 0.06, z: cz, ry });
    cx += Math.sin(ry) * 2.4; cz += Math.cos(ry) * 2.4;
  }
  scene.add(staticMesh(parts));
}

// =============================================================================
export function buildMovieSet(scene) {
  const rng = mulberry32(19990715); // stable prop placement, era-appropriate seed

  buildWesternStreet(scene);
  buildStreetDressing(scene);
  const crane = buildCrane(scene);
  tripodCamera(scene, 1233, 470, 1228, 453);
  tripodCamera(scene, 1258, 471.5, 1262, 453);
  lightStand(scene, 1221, 465.5, 1226, 452);
  lightStand(scene, 1246, 466, 1244, 452);
  lightStand(scene, 1264, 469, 1262, 453);
  directorsChair(scene, 1240, 475.5);
  buildClapperboard(scene);
  buildGreenScreen(scene);
  buildStarTrailer(scene);
  buildProps(scene, rng);

  let time = 0;
  function update(dt) {
    time += dt;
    // the crane boom slowly sweeps the western street — zero allocations
    crane.boom.rotation.y = crane.yaw0 + Math.sin(time * 0.16) * 0.55;
  }

  return {
    places: [
      { name: 'TCNM Studios', x: 1240, z: 470, kind: 'secret' },
    ],
    update,
  };
}
