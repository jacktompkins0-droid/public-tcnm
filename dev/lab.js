// dev/lab.js — model lab (see lab.html). Not part of the game.
import * as THREE from 'three';
import { makeRig, dressRig, animateHuman, settleHuman } from '../src/gfx/human.js';

const Q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
{
  // a plain sky-and-ground picture for polished metal to reflect (the game has its own)
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 32);
  gr.addColorStop(0, '#dfeaf7'); gr.addColorStop(0.48, '#b9c8d8'); gr.addColorStop(0.52, '#8d8a7c'); gr.addColorStop(1, '#5a574e');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(t).texture;
}
scene.background = new THREE.Color(0x9fb1c4);
scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x6b6257, 1.5));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
sun.position.set(-6, 14, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 16, bottom: -16, near: 1, far: 60 });
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.MeshStandardMaterial({ color: 0x8d9484, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const LOOKS = [
  { shirt: 0x2563c9, pants: 0x35415c, skin: 0xf0c49a, hatStyle: 'cap', hatColor: 0xb33927 },
  { shirt: 0xd9483b, pants: 0x2b2b30, skin: 0xa9744f, hatStyle: 'none', hatColor: 0x1a1a1e, hair: 0x1a1a1e },
  { shirt: 0xff6fb5, pants: 0xf5f5f5, skin: 0xe0b184, dress: true, hatStyle: 'longhair', hatColor: 0x6b3a1e, hair: 0x6b3a1e },
  { shirt: 0x3f7a35, pants: 0x5b4632, skin: 0xf0c8a0, hatStyle: 'cowboy', hatColor: 0x8a5a3b },
];
function person(look, x, z = 0, yaw = Math.PI / 2) {
  const rig = makeRig();
  dressRig(rig, { shoes: 0x2b2b30, ...look });
  const g = new THREE.Group();
  g.add(rig.root); g.position.set(x, 0, z); g.rotation.y = yaw;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return { rig, g };
}
function pose(rig, speed, phase, extra = {}) {
  const A = rig.anim;
  A.v = speed; A.amp = speed > 1.6 ? 1 : Math.max(0, (speed - 0.15) / 1.45); A.phase = phase; A.t = 3;
  A.air = extra.air || 0; A.crouch = extra.crouch || 0;
  animateHuman(rig, { speed, onGround: !extra.air, vy: extra.vy || 0, held: extra.held }, 0);
}

let cam;
const m = Q.get('m') || 'human';
if (m === 'human') {
  if (Q.get('live')) {
    const P = LOOKS.map((l, i) => person(l, (i - 1.5) * 3, 0, Number(Q.get('yaw') ?? 0.6)));
    cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 200);
    cam.position.set(0, 2.2, 13); cam.lookAt(0, 1.4, 0);
    let last = performance.now(), T = 0;
    const speeds = [0, 2.6, 6, 20];
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
      P.forEach((p, i) => animateHuman(p.rig, { speed: speeds[(Math.floor(T / 4) + i) % 4], onGround: true }, dt));
      renderer.render(scene, cam);
    });
  } else {
    // strips: each row is one stride, left to right, seen from the side
    const rows = [[2.6, 'walk'], [6, 'jog'], [20, 'sprint']];
    const N = 8, DX = 2.5;
    const only = Q.get('row');
    rows.forEach(([v], r) => {
      if (only != null && +only !== r + 1) return;
      for (let i = 0; i < N; i++) {
        const p = person(LOOKS[r === 2 ? 1 : 0], (i - N / 2 + 0.5) * DX, -r * 9);
        pose(p.rig, v, i / N);
      }
    });
    // extras (front row): idle, idle front view, jump rising, falling, landing dip, seated, dress jog, holding
    const ex = [
      (p) => pose(p.rig, 0, 0),
      (p) => { p.g.rotation.y = 0; pose(p.rig, 0, 0); },
      (p) => pose(p.rig, 6, 0.1, { air: 1, vy: 7 }),
      (p) => pose(p.rig, 6, 0.1, { air: 1, vy: -8 }),
      (p) => pose(p.rig, 0, 0, { crouch: 0.6 }),
      (p) => { p.rig.legL.rotation.x = p.rig.legR.rotation.x = -1.5; p.rig.armL.rotation.x = p.rig.armR.rotation.x = -0.35; for (let i = 0; i < 40; i++) settleHuman(p.rig, 0.05); p.g.position.y = -0.55; },
      (p) => pose(p.rig, 6, 0.3),
      (p) => { p.g.rotation.y = 0.5; pose(p.rig, 6, 0.55); },
    ];
    if (only == null || +only === 0) ex.forEach((fn, i) => { const p = person(LOOKS[i === 6 ? 2 : i === 7 ? 3 : i % 2], (i - N / 2 + 0.5) * DX, 9); fn(p); });
    const row = only;
    const H = row != null ? 2.1 : 7.4, cz = row != null ? [9, 0, -9, -18][+row] : -4.5;
    const asp = innerWidth / innerHeight;
    cam = new THREE.OrthographicCamera(-H * asp, H * asp, H, -H, 0.1, 200);
    if (row != null) { cam.position.set(0, 1.5, cz + 30); cam.lookAt(0, 1.5, cz); }
    else { cam.position.set(0, 16, 26); cam.lookAt(0, 0.4, -4.5); }
    renderer.render(scene, cam);
  }
} else if (m === 'train') {
  const mods = await Promise.all(['luxury', 'gfx/grandcar', 'superchief', 'superliner', 'gfx/speedtrain', 'stock', 'stock2', 'stock3', 'stock4', 'stock5', 'stock6', 'stock7', 'stock8', 'legostock', 'christmas', 'newyear', 'farmstock', 'military', 'vegas', 'birthday', 'america250', 'brassshop', 'constructiontrain', 'freightcars', 'woodcoach', 'steamer', 'roaddiesel', 'centercab', 'speeder'].map((n) => import(`../src/${n}.js`).catch(() => ({}))));
  // mod=<file,file> adds more modules from src/ to look for builders in (e.g. mod=alaska-stock)
  if (Q.get('mod')) mods.push(...await Promise.all(Q.get('mod').split(',').map((n) => import(`../src/${n}.js`))));
  const names = (Q.get('k') || 'buildGenesis').split(',');
  let x = 0;
  const built = [];
  // r=<id> builds a whole train from the themed-train list in stock8.js (r=? lists the ids in the console)
  if (Q.get('r')) {
    const s8 = await import('../src/stock8.js');
    const all = [...(s8.NEW_TRAIN_ROSTER || []), ...(s8.NY_SPECIAL_ROSTER || [])];
    const def = all.find((d) => d.id === Q.get('r'));
    if (!def) console.warn('ids: ' + all.map((d) => d.id).join(' '));
    else for (const car of def.make()) {
      const g = car.group || car, len = car.length || 16;
      g.position.set(0, 0, -(x + len / 2)); x += len + 1;
      scene.add(g); built.push(car);
    }
    names.length = 0;
  }
  for (const spec of names) {
    const [name, arg] = spec.split(':');             // "buildSuperliner:sleeper" passes 'sleeper' to the builder
    const fn = mods.map((md) => md[name]).find(Boolean);
    if (!fn) { console.warn('no builder', name); continue; }
    const car = arg != null ? fn(arg) : fn();
    const g = car.group || car;
    const len = car.length || 16;
    g.position.set(0, 0, -(x + len / 2)); x += len + (Number(Q.get('gap')) || 0);
    scene.add(g); built.push(car);
  }
  window.LAB = { built, scene };
  const view = Q.get('view') || 'three';
  const asp = innerWidth / innerHeight;
  const mid = -x / 2;
  if (view === 'side') {
    const H = Math.max(3.2, x / asp / 2 + 0.6);
    cam = new THREE.OrthographicCamera(-H * asp, H * asp, H * 1.25, -H * 0.75, 0.1, 400);
    cam.position.set(80, 2, mid); cam.lookAt(0, 2, mid);
  } else if (view === 'front') {                     // nearly head on, a little to one side
    cam = new THREE.PerspectiveCamera(18, asp, 0.1, 600);
    cam.position.set(4.5, 3.0, 26); cam.lookAt(0, 2.1, 0);
  } else if (view === 'inside') {                    // standing in the aisle of the first car, at eye height
    const it = built[0] && built[0].interior;
    cam = new THREE.PerspectiveCamera(72, asp, 0.05, 600);
    const z0 = -built[0].length / 2;
    cam.position.set(Number(Q.get('ix')) || 0, (it ? it.floorY + (it.eye || 1.5) : 3), z0 + (Number(Q.get('iz')) || -4.5));
    cam.lookAt((Number(Q.get('lx')) || 0), cam.position.y - 0.25, z0 + 6);
  } else if (view === 'nose') {                      // close on the front of the first one, from track side
    cam = new THREE.PerspectiveCamera(30, asp, 0.1, 600);
    cam.position.set(Number(Q.get('cx')) || 5.6, Number(Q.get('cy')) || 2.5, Number(Q.get('cz')) || 8.5); cam.lookAt(0, 2.2, -3);
  } else if (view === 'rear') {                      // from behind and above
    cam = new THREE.PerspectiveCamera(28, asp, 0.1, 600);
    const d = Math.max(16, x * 0.85);
    cam.position.set(-d * 0.6, d * 0.3 + 2.5, -x - 5 - d * 0.3); cam.lookAt(0, 1.8, mid * 1.1);
  } else {
    cam = new THREE.PerspectiveCamera(28, asp, 0.1, 600);
    const d = Math.max(16, x * 0.85);
    cam.position.set(d * 0.55, d * 0.26 + 2.5, 6 + d * 0.35); cam.lookAt(0, 1.8, mid * 0.75);
  }
  sun.position.set(20, 30, 14);
  // cam=x,y,z&look=x,y,z&fov=n puts the camera anywhere (z = 0 is the middle of the first one, front toward +z)
  if (Q.get('cam')) {
    const c = Q.get('cam').split(',').map(Number), l = (Q.get('look') || '0,2,0').split(',').map(Number);
    cam = new THREE.PerspectiveCamera(Number(Q.get('fov')) || 40, asp, 0.05, 600);
    const zc = -(built[0] ? built[0].length / 2 : 0);
    cam.position.set(c[0], c[1], zc + c[2]); cam.lookAt(l[0], l[1], zc + l[2]);
  }
  // night=1: dark sky and a little moonlight, to see what glows
  if (Q.get('night')) {
    scene.background = new THREE.Color(0x05070c);
    scene.traverse((o) => { if (o.isLight) o.intensity *= o.isHemisphereLight ? 0.06 : 0.04; });
  }
  // spin=<radians> turns the driving wheels and moves the rods the way train.js does
  if (Q.get('spin')) {
    const ang = Number(Q.get('spin'));
    for (const car of built) {
      for (const w of car.wheels || []) w.mesh.rotation.x += ang * 0.62 / w.r;
      for (const rod of car.rods || []) {
        if (!rod.sync) continue;
        const a = ang * 0.62 / rod.r + rod.phase;
        const py = rod.baseY - Math.sin(a) * rod.crank, pz = rod.baseZ + Math.cos(a) * rod.crank;
        if (rod.main) {
          const mm = rod.main, dz = Math.sqrt(Math.max(0.01, mm.len * mm.len - (py - mm.y) * (py - mm.y)));
          rod.mesh.position.y = (py + mm.y) / 2; rod.mesh.position.z = pz + dz / 2; rod.mesh.rotation.x = Math.atan2(py - mm.y, dz); mm.cross.position.z = pz + dz;
        } else { rod.mesh.position.y = py; rod.mesh.position.z = pz; }
      }
    }
    renderer.render(scene, cam);       // one frame lets the valve gear (which follows the rods as it is drawn) catch up
  }
  // triangles per car, shown on the page (stats=1) and kept in LAB.tris
  const tris = built.map((car) => { let n = 0; (car.group || car).traverse((o) => { if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); });
  window.LAB.tris = tris;
  if (Q.get('stats') === '2') {      // per mesh, for the first one
    const rows = [];
    (built[0].group || built[0]).traverse((o) => { if (o.isMesh && o.geometry) rows.push(Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) + ':' + (o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : '') + (o.material.map ? 'map' : '') + (o.material.transparent ? 'glass' : '')); });
    document.title = rows.join(' ');
  }
  if (Q.get('stats')) {
    const d = document.createElement('div');
    d.id = 'stats';
    d.style.cssText = 'position:fixed;left:8px;top:6px;font:13px monospace;color:#000;background:#fff8;padding:2px 6px';
    const far = built.map((car) => { let n = 0; (car.group || car).traverse((o) => { if (o.isMesh && o.geometry && o.name !== 'furniture') n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); });
    d.textContent = 'tris ' + tris.join(' + ') + ' = ' + tris.reduce((a, b) => a + b, 0) + (far.some((n, i) => n !== tris[i]) ? '   far (no furniture) ' + far.join(' + ') + ' = ' + far.reduce((a, b) => a + b, 0) : '');
    document.body.appendChild(d);
  }
  renderer.render(scene, cam);
}
if (m === 'f1') {
  // grand prix cars (src/gfx/f1car.js). k=<names, comma separated>: a classic's key (f2004, mp4_4, 97t ...), a 2026 team's
  // name (Ferrari, or Ferrari:1 for its second driver), 'classics' or 'grid' for all of them; default three teams.
  // v=q|front|rear|side|top, per=<cars in a row>, d=<distance factor>, t=<team index> (old way)
  const f1 = await import('../src/gfx/f1car.js');
  const { TEAMS } = await import('../src/cotarace.js');
  let names = (Q.get('k') || '').split(',').filter(Boolean);
  if (Q.get('t') != null) names = [TEAMS[Number(Q.get('t'))].name];
  if (!names.length) names = [TEAMS[0].name, TEAMS[1].name, TEAMS[2].name];
  if (names[0] === 'classics') names = Object.keys(f1.F1_MODELS).filter((k) => k !== 'mp4_4p').slice(Number(Q.get('n')) || 0, (Number(Q.get('n')) || 0) + (Number(Q.get('c')) || 99));
  if (names[0] === 'grid') names = TEAMS.flatMap((t) => [t.name, t.name + ':1']).slice(Number(Q.get('n')) || 0, (Number(Q.get('n')) || 0) + (Number(Q.get('c')) || 99));
  const cars = names.map((nm) => {
    if (f1.F1_MODELS[nm]) return f1.buildF1Car({ model: nm, number: Number(Q.get('num')) || 12, wheels: Q.get('fixed') ? 'fixed' : true, helmet: 0xf5d000 });
    const [tn, k] = nm.split(':'), tm = TEAMS.find((t) => t.name === tn) || TEAMS[0];
    return f1.buildF1Car({ base: tm.c[0], accent: tm.c[1], style: tm.style, helmet: tm.helmet, number: tm.drivers[Number(k) || 0][2], wheels: Q.get('fixed') ? 'fixed' : true });
  });
  const per = Number(Q.get('per')) || 6, v = Q.get('v') || 'q', asp = innerWidth / innerHeight, gx = v === 'side' ? 0 : 3.0, gz = v === 'side' ? 0 : 7;
  cars.forEach((c, i) => { const r = Math.floor(i / per), k = i % per, n = Math.min(per, cars.length - r * per); if (v === 'side') c.position.set(-r * 3, 0, -(k - (n - 1) / 2) * 6.2); else c.position.set((k - (n - 1) / 2) * gx, 0, -r * gz); c.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(c); });
  const rows = Math.ceil(cars.length / per), cz = -(rows - 1) * gz / 2, span = Math.min(per, cars.length) * 3.0;
  let tris = 0, meshes = 0; scene.traverse((o) => { if (o.isMesh && o !== ground) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { cars: cars.length, tris: Math.round(tris), meshes };
  window.LAB = { cars, f1 };
  cam = new THREE.PerspectiveCamera(26, asp, 0.1, 400);
  const d = (Number(Q.get('d')) || 1) * Math.max(7, span * 0.8 + rows * 4);
  if (v === 'rear') { cam.position.set(-d * 0.55, d * 0.3 + 0.6, cz - d * 0.95); cam.lookAt(0, 0.4, cz); }
  else if (v === 'side') { cam.position.set(Math.max(12, Math.min(per, cars.length) * 6.2 * 1.25) * (Number(Q.get('d')) || 1), 1.2, 0); cam.lookAt(0, 0.5, 0); }
  else if (v === 'top') { cam.position.set(0.01, d * 1.7, cz); cam.lookAt(0, 0, cz); }
  else if (v === 'front') { cam.position.set(0.5, 1.2, d * 1.2); cam.lookAt(0, 0.4, cz); }
  else { cam.position.set(d * 0.62, d * 0.3 + 0.6, d * 0.9 + cz); cam.lookAt(0, 0.4, cz); }
  sun.position.set(12, 22, 16);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, cam);
}

if (m === 'fun') {
  // the kart and the monster truck (src/gfx/funcars.js): k=kart|monster, v=q|side|front|rear
  const fc = await import('../src/gfx/funcars.js'), what = Q.get('k') || 'kart', v = Q.get('v') || 'q', asp = innerWidth / innerHeight;
  const list = what === 'kart' ? [fc.buildKartModel(0xd11f24, 16), fc.buildKartModel(0x1763c9, 7)] : [fc.buildMonsterTruck({ body: 0x1b3a6b, accent: 0xd23b2a, emblem: 0xd9b13b }).group, fc.buildMonsterTruck({ body: 0x26262a, accent: 0xe6e8ec, emblem: 0xf2f3f5 }).group];
  const gap = what === 'kart' ? 3 : 7, d = (what === 'kart' ? 7 : 20) * (Number(Q.get('d')) || 1), ty = what === 'kart' ? 0.4 : 2;
  list.forEach((c, i) => { c.position.x = (i - 0.5) * gap; c.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(c); });
  cam = new THREE.PerspectiveCamera(26, asp, 0.1, 400);
  if (v === 'side') { cam.position.set(d * 1.6, ty, 0); cam.lookAt(0, ty, 0); } else if (v === 'front') { cam.position.set(0.5, ty * 1.6, d * 1.3); cam.lookAt(0, ty, 0); }
  else if (v === 'rear') { cam.position.set(-d * 0.6, d * 0.35 + ty, -d); cam.lookAt(0, ty, 0); } else { cam.position.set(d * 0.62, d * 0.34 + ty, d * 0.9); cam.lookAt(0, ty, 0); }
  sun.position.set(12, 22, 16); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, cam);
}

if (m === 'car') {
  // road vehicles (src/gfx/roadcar.js). k=<types, comma separated> (default: all), v=q|side|front|rear|top, old=1 shows the
  // models the drivable-car module hands out (src/cars.js), night=1 turns the lamps up, static=1 the one-mesh version
  const names = (Q.get('k') || '').split(',').filter(Boolean);
  const cars = [];
  if (Q.get('old')) {
    const { buildCarModel } = await import('../src/cars.js');
    const cols = { hero: 0xd11f24, super: 0xd0241c, tesla: 0xe82127, roadster: 0xf4f6f8, police: 0x1a2744, truck: 0xc45a1a, bus: 0xf2c12e, taxi: 0xf2c41a, pickup: 0x2b6b3a, cyber: 0xc5ccd4, sedan: 0x3a7fd6 };
    for (const k of (names.length ? names : Object.keys(cols))) cars.push(buildCarModel(k, cols[k]));
  } else {
    const rc = await import('../src/gfx/roadcar.js');
    if (Q.get('night')) rc.setRoadCarNight(1);
    const list = names.length ? names : Object.keys(rc.ROADCAR_TYPES);
    const cols = [0xb3161c, 0x2d5fa8, 0xe9e9e6, 0x2b6b3a, 0x1d1f24, 0xc9a227, 0x8a8f96, 0x7a1f2e];
    list.forEach((k, i) => cars.push(rc.buildRoadCar({ type: k, color: Q.get('c') ? Number(Q.get('c')) : cols[i % cols.length], static: !!Q.get('static'), lod: !!Q.get('lod') })));
    window.LAB = { cars, rc };
  }
  const per = Number(Q.get('per')) || 6, gapX = 4.2, gapZ = 9;
  const v = Q.get('v') || 'q', asp = innerWidth / innerHeight;
  cars.forEach((c, i) => { const r = Math.floor(i / per), k = i % per, n = Math.min(per, cars.length - r * per); if (v === 'side') c.position.set(-r * 4, 0, -(k - (n - 1) / 2) * (gapZ - 2)); else c.position.set((k - (n - 1) / 2) * gapX, 0, -r * gapZ); c.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(c); });
  const rows = Math.ceil(cars.length / per), cz = -(rows - 1) * gapZ / 2, span = Math.min(per, cars.length) * gapX;
  let tris = 0, meshes = 0; scene.traverse((o) => { if (o.isMesh && o !== ground) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { cars: cars.length, tris: Math.round(tris), meshes };
  cam = new THREE.PerspectiveCamera(26, asp, 0.1, 400);
  const d = (Number(Q.get('d')) || 1) * Math.max(9, span * 0.95 + rows * 5);
  if (v === 'side') { cam.position.set(d * 1.6, 1.4, 0); cam.lookAt(0, 0.9, 0); }
  else if (v === 'front') { cam.position.set(0.6, 1.5, d * 1.2); cam.lookAt(0, 0.8, cz); }
  else if (v === 'rear') { cam.position.set(-d * 0.55, d * 0.3 + 1, cz - d * 0.95); cam.lookAt(0, 0.7, cz); }
  else if (v === 'top') { cam.position.set(0.01, d * 1.7, cz); cam.lookAt(0, 0, cz); }
  else { cam.position.set(d * 0.62, d * 0.34 + 1, d * 0.9 + cz); cam.lookAt(0, 0.7, cz); }
  if (Q.get('night')) { scene.background = new THREE.Color(0x0b1020); sun.intensity = 0.15; scene.children.find((o) => o.isHemisphereLight).intensity = 0.25; }
  sun.position.set(12, 22, 16);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.setAnimationLoop(() => renderer.render(scene, cam));
  // save=<name>: post the picture to the test server (used when the page is not on screen)
  if (Q.get('save')) { renderer.render(scene, cam); fetch('/save?name=' + Q.get('save'), { method: 'POST', body: renderer.domElement.toDataURL('image/jpeg', 0.9) }).catch(() => {}); }
}

if (m === 'lp') {
  // light aeroplanes (src/gfx/lightplane.js). k=<types> (default: all), v=q|side|front|rear|top, old=1 shows what
  // the airfield module hands out today (src/airports.js labPlanes), n=<first index> with old=1, save=<name>
  const v = Q.get('v') || 'q', asp = innerWidth / innerHeight, list = [];
  renderer.setSize(1024, 640, false); renderer.domElement.style.width = '100vw'; renderer.domElement.style.height = '100vh';
  if (Q.get('all')) { const ap = await import('../src/airports.js'); const all = ap.labPlanes(); const n0 = Number(Q.get('n')) || 0; for (const s of all.slice(n0, n0 + (Number(Q.get('c')) || 8))) list.push(s.make().group); window.LABNAMES = all.map((s) => s.name); }
  else { const lp = await import('../src/gfx/lightplane.js'); const cols = [0xd93b2f, 0x1f78d1, 0xf2b211, 0xf4f4f1, 0xb3161c, 0x2a6fbf, 0xf2f1ec, 0x1c1d21];
    (Q.get('k') ? Q.get('k').split(',') : lp.LIGHTPLANE_TYPES).forEach((t, i) => list.push(lp.buildLightPlane({ type: t, color: cols[i % cols.length], floats: Q.get('floats') ? true : undefined }).group)); }
  const per = Number(Q.get('per')) || 4, gx = Number(Q.get('gx')) || 20, gz = 18;
  list.forEach((g, i) => { const r = Math.floor(i / per), c = i % per, n = Math.min(per, list.length - r * per); g.position.set((c - (n - 1) / 2) * gx, 0, -r * gz); scene.add(g); });
  let tris = 0, meshes = 0; scene.traverse((o) => { if (o.isMesh && o !== ground) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { planes: list.length, tris: Math.round(tris), meshes };
  const rows = Math.ceil(list.length / per), cz = -(rows - 1) * gz / 2, span = Math.min(per, list.length) * gx, d = (Number(Q.get('d')) || 1) * Math.max(14, span * 0.75 + rows * 7);
  cam = new THREE.PerspectiveCamera(26, 1024 / 640, 0.1, 600);
  if (v === 'side') { cam.position.set(d * 1.5, 2, cz); cam.lookAt(0, 1.5, cz); }
  else if (v === 'front') { cam.position.set(1, 2.4, d * 1.3); cam.lookAt(0, 1.4, cz); }
  else if (v === 'rear') { cam.position.set(-d * 0.6, d * 0.32 + 1, cz - d); cam.lookAt(0, 1.2, cz); }
  else if (v === 'top') { cam.position.set(0.01, d * 1.8, cz); cam.lookAt(0, 0, cz); }
  else { cam.position.set(d * 0.62, d * 0.34 + 1, d * 0.9 + cz); cam.lookAt(0, 1.2, cz); }
  sun.position.set(14, 26, 18); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 40, bottom: -40, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
  ground.scale.set(3, 3, 1);
  renderer.setAnimationLoop(() => renderer.render(scene, cam));
  if (Q.get('save')) { renderer.render(scene, cam); fetch('/save?name=' + Q.get('save'), { method: 'POST', body: renderer.domElement.toDataURL('image/jpeg', 0.9) }).catch(() => {}); }
}
if (m === 'wheel') {
  // the observation wheel (src/gfx/ferriswheel.js). v=q|side|front|cabin, t=<seconds turned>
  const { buildFerrisWheel } = await import('../src/gfx/ferriswheel.js');
  const fw = buildFerrisWheel({ cabin: [0xf4f4f4, 0xc8102e, 0x1b2a6b] }); scene.add(fw.group); fw.update(Number(Q.get('t')) || 0);
  ground.scale.set(1, 3, 1);
  let tris = 0, meshes = 0; fw.group.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris), meshes, hubY: fw.hubY };
  const v = Q.get('v') || 'q';
  cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 600);
  if (v === 'front') { cam.position.set(0, 20, 75); cam.lookAt(0, 21, 0); }
  else if (v === 'side') { cam.position.set(75, 20, 0); cam.lookAt(0, 21, 0); }
  else if (v === 'cabin') { cam.position.set(9, 3.2, 7); cam.lookAt(0, 2.2, 0); }
  else { cam.position.set(48, 16, 52); cam.lookAt(0, 19, 0); }
  sun.position.set(30, 50, 40); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 50, bottom: -10, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.setAnimationLoop(() => renderer.render(scene, cam));
}
if (m === 'boat') {
  // the sternwheeler (src/gfx/sternwheeler.js). v=q|side
  const { buildSternwheeler } = await import('../src/gfx/sternwheeler.js');
  const b = buildSternwheeler({ name: 'NENANA', length: 60 }); scene.add(b.group); b.group.position.y = 0.6;
  let tris = 0; b.group.traverse((o) => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris), length: b.length };
  ground.scale.set(1, 3, 1);
  cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 600);
  if ((Q.get('v') || 'q') === 'side') { cam.position.set(110, 8, -4); cam.lookAt(0, 7, -4); } else { cam.position.set(62, 30, 70); cam.lookAt(0, 6, -4); }
  sun.position.set(30, 50, 40); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.setAnimationLoop(() => renderer.render(scene, cam));
}
if (m === 'exc') {
  // the excavator (src/gfx/excavator.js). v=q|side|front|rear|top|dig, b=<boom> s=<stick> k=<bucket> h=<house turn>
  const { buildExcavatorModel } = await import('../src/gfx/excavator.js');
  const ex = buildExcavatorModel(); scene.add(ex); const u = ex.userData;
  const num = (k, d) => (Q.get(k) == null ? d : Number(Q.get(k)));
  const v = Q.get('v') || 'q';
  u.boom.rotation.x = num('b', v === 'dig' ? -0.15 : u.rest.boom); u.stick.rotation.x = num('s', v === 'dig' ? 1.6 : u.rest.stick); u.bucket.rotation.x = num('k', v === 'dig' ? 1.4 : u.rest.bucket);
  u.house.rotation.y = num('h', 0); u.load.visible = Q.get('load') === '1';
  let tris = 0, meshes = 0; ex.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris), meshes };
  cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 200);
  if (v === 'side') { cam.position.set(16, 2.6, 2.4); cam.lookAt(0, 2.0, 2.4); }
  else if (v === 'front') { cam.position.set(0, 3.0, 16); cam.lookAt(0, 1.8, 0); }
  else if (v === 'rear') { cam.position.set(-4, 3.4, -11); cam.lookAt(0, 1.4, 0); }
  else if (v === 'top') { cam.position.set(0, 22, 0.01); cam.lookAt(0, 0, 0); }
  else { cam.position.set(9, 4.5, 9); cam.lookAt(0, 1.8, 1.5); }
  renderer.setAnimationLoop(() => renderer.render(scene, cam));
}
if (m === 'icon') {
  // Icon of the Seas (src/gfx/iconship.js). v=q|side|top|stern|bow|front|park|pool|thrill|prom|dome|cabin|ice|theater|surfside|bridge  near=1 builds the interiors
  const { buildIconShip, DY } = await import('../src/gfx/iconship.js');
  const S = buildIconShip(); scene.add(S.group);
  if (Q.get('near') === '1' || ['park', 'prom', 'cabin', 'ice', 'theater', 'dome', 'bridge', 'candy', 'towers', 'hideaway', 'court', 'lime', 'parrot', 'arcade', 'arcade2', 'arcdoor', 'wjfront', 'hidedoor', 'parkdoor', 'liftdoor', 'corr9', 'cabinin', 'cabinout', 'wj', 'rest'].includes(Q.get('v'))) S.buildNear();
  let tris = 0, meshes = 0; S.group.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  window.LABSTATS = { tris: Math.round(tris), meshes, floors: S.plan.floors.length, walls: S.plan.walls.length };
  ground.visible = false;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x1d5872, roughness: 0.2 })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.3, 4000);
  const v = Q.get('v') || 'q', at = (x, y, z, lx, ly, lz) => { cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); };
  ({ q: () => at(330, 160, 330, 0, 25, 0), side: () => at(520, 30, 0, 0, 30, 0), top: () => at(0, 620, 1, 0, 0, 0), stern: () => at(120, 70, -330, 0, 30, -100), bow: () => at(140, 60, 330, 0, 30, 100),
     park: () => at(0, DY(8) + 1.7, 30, 0, DY(8) + 3, -40), pool: () => at(-20, DY(15) + 8, 98, 0, DY(15), 50), thrill: () => at(30, DY(16) + 20, -60, -5, DY(16) + 6, -125),
     prom: () => at(0, DY(5) + 1.7, -60, 0, DY(5) + 3, 40), dome: () => at(0, DY(15) + 4, 102, 0, DY(15) + 5, 135), cabin: () => at(-18.4, DY(9) + 1.6, -7, -26, DY(9) + 1.2, -8),
     ice: () => at(14, DY(4) + 3, -80, 0, DY(4), -105), theater: () => at(0, DY(4) + 4.5, 126, 0, DY(4) + 3, 96),
     surfside: () => at(6, DY(7) + 9, -198, 2, DY(7) + 2, -160), front: () => at(0, 45, 260, 0, 40, 130), bridge: () => at(-12, DY(14) + 1.7, 133, 20, DY(14) + 1.2, 138),
     candy: () => at(-11, DY(5) + 1.9, -14.6, -19, DY(5) + 0.9, -22), towers: () => at(0, DY(15) + 28, 75, 0, DY(15), -10), aerial: () => at(90, 150, 40, 0, DY(15), -40),
     hideaway: () => at(28, DY(15) + 12, -138, 0, DY(15), -152), sternq: () => at(70, 60, -260, 0, 32, -150), court: () => at(4, DY(16) + 9, -100, 17.8, DY(16), -122), mast: () => at(40, DY(15) + 14, 60, 0, DY(15) + 14, 97),
     lime: () => at(2, DY(15) + 6, 4, 15, DY(15) + 2, 20), parrot: () => at(-2, DY(15) + 6, -30, -15, DY(15) + 3, -45),
     arcade: () => at(19.5, DY(7) + 2.3, -129, 8, DY(7) + 0.8, -143), arcade2: () => at(9.5, DY(7) + 2.2, -144.5, 18, DY(7) + 0.9, -134), arcdoor: () => at(10.75, DY(7) + 3, -160, 10.75, DY(7) + 1.5, -146),
     wjfront: () => at(3, DY(15) + 1.8, -76, 0, DY(15) + 1.2, -90), hidedoor: () => at(12, DY(15) + 1.8, -154, 15, DY(15) + 1.2, -140), parkdoor: () => at(-3, DY(8) + 1.7, -2, 9.5, DY(8) + 1.3, -9),
     liftdoor: () => at(-13.5, DY(8) + 1.6, 7.6, -13.5, DY(8) + 1.3, 2), corr9: () => at(-16.7, DY(9) + 1.6, 12, -16.7, DY(9) + 1.2, -20),
     cabinout: () => at(18.3, DY(9) + 1.7, -37.5, 25, DY(9) + 0.8, -40), cabinin: () => at(15.2, DY(9) + 1.7, -37.5, 9, DY(9) + 0.8, -40), wj: () => at(12, DY(15) + 2.2, -94, -4, DY(15) + 0.8, -112), rest: () => at(10, DY(8) + 2.0, -57, 20, DY(8) + 0.8, -65) }[v] || (() => at(330, 160, 330, 0, 25, 0)))();
  sun.position.set(200, 300, 150); sun.target.position.set(0, 0, 0); Object.assign(sun.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, far: 900 }); sun.shadow.camera.updateProjectionMatrix();
  scene.fog = null;
  let last = performance.now();
  renderer.setAnimationLoop(() => { const n = performance.now(); S.update((n - last) / 1000); last = n; renderer.render(scene, cam); });
}
if (m === 'helmet' && Q.get('solo')) {
  // the shared helmet alone (src/gfx/helmet.js), from the front, the side, three quarters behind and behind
  const { helmetMesh } = await import('../src/gfx/helmet.js');
  const o = { color: 0xd4141e, stripes: [0xf2f2f2], stripeW: 0.16, brow: 0xf2f2f2, band: Q.get('band') ? 0xf2f2f2 : null, detail: Q.get('d') || 'hi' };
  [0, Math.PI / 2, Math.PI * 0.8, Math.PI].forEach((yaw, i) => { const h = helmetMesh(o); h.position.set((i - 1.5) * 2.4, 1.2, 0); h.rotation.y = yaw; h.castShadow = true; scene.add(h); });
  cam = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.05, 200); cam.position.set(0, 1.6 + Number(Q.get('up') || 0), 15); cam.lookAt(0, 1.2, 0);
  if (Q.get('one')) { const k = Number(Q.get('one')); scene.children.filter((o) => o.isMesh && o !== ground).forEach((o, i) => { o.visible = i === k; o.position.x = 0; }); cam.position.set(0, 1.6 + Number(Q.get('up') || 0), 4.5); cam.lookAt(0, 1.2, 0); }
  renderer.render(scene, cam);
} else if (m === 'helmet') {
  // every kind of helmet the game makes, side by side: a person in the racing helmet, the shop's replica helmet, a driver's
  // helmet on its stand, Jack's helmet statue (scaled down), the F1 car's driver. v=q|side|rear|front|top
  const { makeOf } = await import('../src/shop.js');
  const { buildHelmet } = await import('../src/jackmansion.js');
  const { buildF1Car } = await import('../src/gfx/f1car.js');
  const row = [];
  const put = (o, x, y = 0, s = 1) => { o.position.set(x, y, 0); o.scale.multiplyScalar(s); o.traverse((q) => { if (q.isMesh) q.castShadow = true; }); scene.add(o); row.push(o); };
  { const rig = makeRig(); dressRig(rig, { shoes: 0x2b2b30, shirt: 0xd4141e, pants: 0xd4141e, skin: 0xf0c49a, hatStyle: 'racing', hatColor: 0xd4141e }); put(rig.root, -2.0, -1.15); }
  { const rig = makeRig(); dressRig(rig, { shoes: 0x2b2b30, shirt: 0x1e2a5a, pants: 0x1e2a5a, skin: 0xa9744f, hatStyle: 'racing', hatColor: 0x1e2a5a }); rig.root.rotation.y = Math.PI * 0.75; put(rig.root, -0.95, -1.15); }
  put(makeOf({ look: 'helmet', c: 0xdc0000, a: 0xfff200 })(), 0, 0.55, 3);
  put(makeOf({ look: 'drhelmet', c: 0xf2f2f2, a: 0xd4141e, o: { k: 1, stripes: [0x7fd0f5, 0xd4141e, 0x7fd0f5], band: 0xd4141e } })(), 0.8, 0.55, 3);
  { const h = buildHelmet(0.3); put(h, 1.6, 1.2); }
  { const car = buildF1Car({ base: 0xdc0000, accent: 0xfff200, style: 0, helmet: 0xf5d000, number: 16, wheels: 'fixed' }); car.position.set(0, 0, -3.5); car.rotation.y = Math.PI / 2; scene.add(car); }
  const stand = new THREE.Mesh(new THREE.BoxGeometry(5, 0.55, 0.8), new THREE.MeshStandardMaterial({ color: 0x3a3d44 })); stand.position.set(0.8, 0.275, 0); scene.add(stand);
  let tris = 0; for (const o of row) o.traverse((q) => { if (q.isMesh) { const g = q.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris) };
  const v = Q.get('v') || 'q';
  cam = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.05, 200);
  const at = (x, y, z, lx, ly, lz) => { cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); };
  ({ q: () => at(2.2, 2.3, 4.6, 0, 1.15, 0), side: () => at(6, 1.3, 0.01, 0, 1.2, 0), rear: () => at(-2.6, 2.1, -4.4, 0, 1.2, 0), front: () => at(0, 1.4, 6, 0, 1.2, 0),
     top: () => at(0, 7, 0.5, 0, 1, 0), car: () => at(2.2, 2.0, -1.2, 0, 0.8, -3.5), close: () => at(Number(Q.get('cx') || 0) + 1.1, 1.75, 1.1, Number(Q.get('cx') || 0), 1.6, 0) }[v] || (() => {}))();
  renderer.render(scene, cam);
}
window.__labReady = true;

if (m === 'semi') {
  // 18-wheelers (src/gfx/semitruck.js). k=tesla,diesel  t=van|reefer|container|none  v=q|side|front|rear|top  bend=<radians>
  const { buildSemi } = await import('../src/gfx/semitruck.js');
  const kinds = (Q.get('k') || 'tesla,diesel').split(','), tr = Q.get('t') || 'van';
  const LIV = [{ color: 0xf4f4f2, text: 'TEXAS FREIGHT', fg: '#b3121b', stripe: '#b3121b' }, { color: 0x1f4e79, text: 'GULF LINES', fg: '#ffffff', bg: '#1f4e79' }];
  const rigs = kinds.map((k, i) => buildSemi({ kind: k, trailer: tr === 'none' ? null : (tr.split(',')[i] || tr.split(',')[0]), livery: LIV[i % 2], lod: !!Q.get('lod'), fixed: !!Q.get('fixed'), accent: k === 'diesel' ? 0xf2f2f2 : null }));
  rigs.forEach((r, i) => { r.group.position.set((i - (rigs.length - 1) / 2) * 5.5, 0, tr === 'none' ? 0 : 6); r.setBend(Number(Q.get('bend')) || 0); scene.add(r.group); });
  let tris = 0; for (const r of rigs) r.group.traverse((q) => { if (q.isMesh) { const g = q.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris) }; window.LAB = { rigs };
  const v = Q.get('v') || 'q', long = tr !== 'none', d = Number(Q.get('d')) || 1;
  cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.1, 400);
  const at = (x, y, z, lx, ly, lz) => { cam.position.set(x * d, y * d, z * d); cam.lookAt(lx, ly, lz); };
  ({ q: () => (long ? at(16, 7, 26, 0, 1.8, 2) : at(9, 4.5, 13, 0, 1.6, 2)), side: () => (long ? at(46, 2.2, 0, 0, 2, 0) : at(24, 2, 2, 0, 1.8, 2)), front: () => at(1.5, 2.2, long ? 30 : 22, 0, 1.9, 6),
     rear: () => (long ? at(-9, 5, -24, 0, 2, -4) : at(-7, 4, -12, 0, 1.5, 0)), top: () => at(0.01, 50, 0, 0, 0, 0), close: () => at(7, 3, 17, 0, 1.9, 8) }[v] || (() => {}))();
  sun.position.set(12, 22, 16); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
  ground.scale.set(1, 3, 1);
  renderer.render(scene, cam);
  window.__labReady = true;
}

if (m === 'vans') {
  // the carriers' vans (src/gfx/carriervan.js). v=q|side|rear
  const { buildCarrierVan } = await import('../src/gfx/carriervan.js');
  ['gofo', 'fedex', 'usps'].forEach((c, i) => { const v = buildCarrierVan(c); v.position.set((i - 1) * 3.6, 0, 0); v.traverse((q) => { if (q.isMesh) q.castShadow = true; }); scene.add(v); });
  const v = Q.get('v') || 'q';
  cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.1, 400);
  if (v === 'side') { cam.position.set(30, 1.6, 0); cam.lookAt(0, 1.3, 0); } else if (v === 'rear') { cam.position.set(-7, 4, -17); cam.lookAt(0, 1.1, 0); } else { cam.position.set(11, 4.5, 15); cam.lookAt(0, 1.1, 0); }
  renderer.render(scene, cam);
  window.__labReady = true;
}

if (m === 'ship') {
  // cargo ships (src/gfx/cargoship.js). k=container,bulk  v=q|side|bow|stern|top
  const { buildCargoShip } = await import('../src/gfx/cargoship.js');
  const kinds = (Q.get('k') || 'container,bulk').split(','), HULLS = [0x1f4e79, 0x8c2f24, 0x2e7d5b, 0x23262b], NAMES = ['MV Gulf Weaver', 'MV Iron Star', 'MV Paper Crane', 'MV Black Pearl'];
  const ships = kinds.map((k, i) => buildCargoShip({ kind: k, hull: HULLS[i % 4], name: NAMES[i % 4], seed: i + 1 }));
  ships.forEach((s, i) => { s.group.position.set((i - (ships.length - 1) / 2) * 22, 1.6, 0); scene.add(s.group); });
  let tris = 0; for (const s of ships) s.group.traverse((q) => { if (q.isMesh) { const g = q.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris) };
  const v = Q.get('v') || 'q';
  cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.5, 900);
  const at = (x, y, z, lx, ly, lz) => { cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); };
  ({ q: () => at(95, 40, 120, 0, 8, 0), side: () => at(170, 12, 0, 0, 10, 0), bow: () => at(40, 14, 95, 0, 9, 10), stern: () => at(-45, 22, -100, 0, 10, -10), top: () => at(0.01, 190, 0, 0, 0, 0) }[v] || (() => {}))();
  sun.position.set(40, 60, 50); Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 60, bottom: -60, far: 220 }); sun.shadow.camera.updateProjectionMatrix();
  ground.scale.set(4, 6, 1); scene.fog = null;
  renderer.render(scene, cam);
  window.__labReady = true;
}

if (m === 'house') {
  // the Home Depot's houses (src/gfx/house.js). d=<design id> p=<build point 0..6> v=q|front|rear|top|roof night=1 fw=1 (fireworks)
  const { planHouse, partShows } = await import('../src/gfx/house.js');
  const { mergeParts, PART_MAT } = await import('../src/util.js');
  const plan = planHouse({ design: Q.get('d') || 'nyskyhouse', extras: { garage: true, garden: true, fence: !!Q.get('fence'), pool: !!Q.get('pool') }, groundY: () => -0.35 });
  const vis = plan.parts.filter((q) => partShows(q, +(Q.get('p') ?? 6)));
  const solid = vis.filter((q) => !q.m), glass = vis.filter((q) => q.m === 'glass'), light = vis.filter((q) => q.m === 'light');
  const add = (list, mat) => { if (!list.length) return; const mm = new THREE.Mesh(mergeParts(list), mat); mm.castShadow = mm.receiveShadow = mat === PART_MAT; scene.add(mm); };
  add(solid, PART_MAT);
  add(glass, new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  add(light, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  ground.position.y = -0.35; ground.scale.set(1, 3, 1);
  let tris = 0; scene.traverse((q) => { if (q.isMesh) { const g = q.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  window.LABSTATS = { tris: Math.round(tris), launcher: plan.spots.launcher };
  const v = Q.get('v') || 'q';
  cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.2, 900);
  const at = (x, y, z, lx, ly, lz) => { cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); };
  ({ q: () => at(30, 14, 38, 0, 3, -1), front: () => at(2, 3, 36, 0, 3.5, 0), rear: () => at(-28, 12, -32, 0, 3, -2), top: () => at(0.01, 70, 0, 0, 0, 0), roof: () => at(18, 16, 14, -2, 6.5, -2), sky: () => at(40, 6, 90, 0, 30, -5) }[v] || (() => {}))();
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 }); sun.position.set(-14, 22, 18); sun.shadow.camera.updateProjectionMatrix();
  if (Q.get('night')) { scene.background = new THREE.Color(0x070b18); sun.intensity = 0.12; scene.children.find((o) => o.isHemisphereLight).intensity = 0.22; scene.environment = null; }
  if (Q.get('fw') && plan.spots.launcher) {
    const { createFireworks } = await import('../src/gfx/fireworks.js');
    const L = plan.spots.launcher, fw = createFireworks(scene, { seed: 7 });
    for (let i = 0; i < 4; i++) fw.launch(L.x, L.y, L.z, { lean: [(i - 1.5) * 8, 10], apex: 34 + i * 6, kind: ['sphere', 'ring', 'willow', 'double'][i] });
    for (let t = 0; t < +(Q.get('t') || 3.6); t += 1 / 60) fw.update(1 / 60);
    window.LABSTATS.lit = fw.alive();
  }
  renderer.render(scene, cam);
  window.__labReady = true;
}
