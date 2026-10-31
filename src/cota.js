// cota.js — Circuit of the Americas at the real shape, about 10x the old oval.
// Sits on open land east of Arkansas so the corners have room and do not cross.
import * as THREE from 'three';
import { mergeParts, PART_MAT, wrap } from './util.js';
import { TrackTable } from './track.js';
import { addWalkable, addBlocker } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const PTS = [[9023.9,19.05,-1512.8],[9318.2,20.2,-1279.9],[9399.5,20.59,-1223.4],[9462.5,20.92,-1186.2],[9485.8,21.05,-1175.2],[9494.9,21.1,-1172.4],[9505,21.15,-1174.2],[9514.1,21.2,-1179.7],[9520.3,21.24,-1188.9],[9523.4,21.25,-1197.4],[9522.4,21.25,-1207.7],[9458.4,20.9,-1390.4],[9429.9,20.75,-1474.8],[9424.9,20.72,-1500.8],[9423.9,20.72,-1523.1],[9424.9,20.72,-1549.1],[9429.9,20.75,-1573.3],[9439,20.8,-1603.8],[9453.2,20.87,-1629.8],[9468.5,20.95,-1653],[9489.8,21.07,-1677.3],[9513.1,21.2,-1694],[9544.7,21.38,-1713.5],[9716.2,22.43,-1819.2],[9786.4,22.91,-1862.9],[9801.4,23.01,-1877.7],[9814.7,23.11,-1895.4],[9825.8,23.18,-1910.2],[9835.1,23.25,-1930.7],[9842.1,23.3,-1948.2],[9860.5,23.43,-1999.2],[9872.6,23.52,-2015.9],[9887.9,23.64,-2035.4],[9908.1,23.79,-2048.4],[9924.4,23.91,-2056.9],[9964.9,24.22,-2072.6],[9996.5,24.47,-2088.4],[10014.7,24.62,-2102.4],[10026,24.71,-2116.1],[10036.1,24.79,-2134.9],[10040.1,24.82,-2157.1],[10046.2,24.87,-2195.1],[10049.3,24.9,-2219.3],[10055.3,24.95,-2246.1],[10063.6,25.02,-2265.6],[10073.7,25.1,-2284.3],[10086.9,25.21,-2302.8],[10101.1,25.33,-2319.5],[10122.4,25.51,-2338.1],[10146.7,25.72,-2355.8],[10173.2,25.95,-2370.5],[10201.5,26.21,-2382.5],[10226,26.43,-2388.3],[10246.2,26.61,-2389],[10262.5,26.76,-2388.3],[10288.9,27.01,-2380.8],[10457.4,28.66,-2303.8],[10473.7,28.83,-2297.3],[10490.8,29,-2297.3],[10504.1,29.14,-2302.8],[10537.7,29.5,-2323.3],[10577.1,29.92,-2354.8],[10605.6,30.23,-2383.5],[10634.1,30.54,-2421.5],[10655.3,30.78,-2446.5],[10674.7,31,-2461.5],[10696,31.24,-2470.8],[10712.3,31.42,-2474.5],[10735.6,31.69,-2474.5],[10762,32,-2467],[10782.3,32.24,-2456],[10798.6,32.43,-2440],[10807.7,32.54,-2429],[10816.8,32.65,-2415],[10825,32.74,-2399.3],[10837.2,32.89,-2386.3],[10851.4,33.06,-2380.8],[10865.5,33.24,-2380.8],[11169.1,37.17,-2447.5],[11188.5,37.43,-2454],[11200.7,37.6,-2460.5],[11209.7,37.73,-2469],[11387.5,40.28,-2683.2],[11543.7,42.64,-2870.9],[11603.6,43.58,-2946.9],[11628.1,43.97,-2991.4],[11630,44,-3002.6],[11627.1,43.95,-3012.8],[11619.9,43.84,-3018.3],[11610.8,43.69,-3024.8],[11600.7,43.53,-3027.6],[11589.5,43.36,-3026.8],[11574.3,43.12,-3023.1],[11249.4,38.28,-2919.9],[11022.9,35.22,-2856.9],[10773.2,32.13,-2796.6],[10474.7,28.84,-2737.2],[10287.9,27,-2706.4],[10115.2,25.45,-2681.4],[9606.6,21.74,-2625.7],[9549.8,21.41,-2615.5],[9542.6,21.36,-2611],[9539.5,21.35,-2601.7],[9540.5,21.35,-2594.2],[9547.8,21.39,-2584],[9581.2,21.59,-2547],[9697,22.31,-2389],[9747.8,22.64,-2307.3],[9750.8,22.66,-2295.3],[9747.8,22.64,-2277.8],[9740.6,22.6,-2265.6],[9727.3,22.51,-2256.3],[9716.2,22.43,-2253.6],[9694.9,22.29,-2250.8],[9600.6,21.7,-2258.3],[9591.3,21.65,-2262.8],[9583.3,21.6,-2270.3],[9575.2,21.55,-2279.6],[9568,21.51,-2292.6],[9548.8,21.4,-2344.5],[9540.5,21.35,-2365],[9527.3,21.28,-2383.5],[9465.4,20.94,-2446.5],[9456.3,20.89,-2454],[9445.2,20.83,-2458.7],[9434,20.77,-2460.5],[9373.1,20.46,-2466],[9361,20.4,-2465.2],[9353.7,20.37,-2460.5],[9346.7,20.33,-2452.3],[9343.6,20.32,-2441],[9347.7,20.34,-2428],[9465.4,20.94,-2226.6],[9513.1,21.2,-2137.6],[9517.2,21.22,-2113.4],[9516.2,21.21,-2089.4],[9512.2,21.19,-2069.9],[9507.1,21.16,-2050.4],[9493.9,21.09,-2014.2],[9475.5,20.99,-1974.2],[9463.4,20.92,-1958.4],[9443.1,20.82,-1943.7],[9419.8,20.7,-1932.4],[9323.4,20.22,-1888.9],[9304,20.13,-1884.2],[9284.8,20.05,-1883.2],[9249.3,19.89,-1886],[9215.7,19.75,-1890.7],[9183.2,19.62,-1900.9],[9147.7,19.48,-1914.9],[9116.2,19.36,-1933.4],[9094.9,19.29,-1949.2],[9080.7,19.24,-1973.2],[8970,18.88,-2127.4],[8883.7,18.65,-2235.1],[8872.6,18.62,-2246.1],[8859.4,18.59,-2251.8],[8842.1,18.55,-2255.4],[8826.8,18.51,-2254.6],[8805.5,18.46,-2248.9],[8780.1,18.41,-2240.6],[8758.9,18.37,-2232.3],[8402.4,18,-2077.2],[8382.2,18,-2063.4],[8374.1,18,-2050.4],[8370,18,-2036.4],[8374.1,18,-2026.2],[8382.2,18,-2016.9],[8392.3,18,-2007.7],[8579.1,18.11,-1858.2]];
const Y0 = 18;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _t = new THREE.Vector3();

function mesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function ribbon(track, halfW) {
  const step = 6;
  const n = Math.max(8, Math.round(track.L / step));
  const verts = new Float32Array((n + 1) * 4 * 3);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * track.L;
    track.posAt(s, _a);
    track.tanAt(s, _t);
    let rx = _t.z, rz = -_t.x;
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const yT = _a.y + 0.15, yB = yT - 3.2;
    const o = i * 12;
    verts[o] = _a.x - rx * halfW; verts[o + 1] = yT; verts[o + 2] = _a.z - rz * halfW;
    verts[o + 3] = _a.x + rx * halfW; verts[o + 4] = yT; verts[o + 5] = _a.z + rz * halfW;
    verts[o + 6] = _a.x - rx * halfW; verts[o + 7] = yB; verts[o + 8] = _a.z - rz * halfW;
    verts[o + 9] = _a.x + rx * halfW; verts[o + 10] = yB; verts[o + 11] = _a.z + rz * halfW;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 4, b = (i + 1) * 4;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
    idx.push(a, a + 2, b, b, a + 2, b + 2);
    idx.push(a + 3, a + 1, b + 3, b + 3, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function carMesh(color) {
  const parts = [
    { geo: B(1.7, 0.42, 5.2), color, y: 0.55 },
    { geo: B(0.95, 0.32, 1.8), color, y: 0.5, z: 3.2 },
    { geo: B(2.6, 0.12, 0.9), color, y: 0.42, z: 4.0 },
    { geo: B(0.85, 0.48, 1.3), color: 0x1d232b, y: 0.95, z: -0.2 },
    { geo: B(1.0, 0.5, 1.3), color, y: 0.95, z: -1.6 },
    { geo: B(2.4, 0.14, 0.85), color: 0x222226, y: 1.7, z: -2.5 },
  ];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function person(color) {
  return mesh([
    { geo: B(0.7, 1.15, 0.4), color, y: 1.15 },
    { geo: B(0.38, 0.38, 0.38), color: 0xf0d2b0, y: 1.95 },
    { geo: B(0.42, 0.7, 0.4), color: 0x22262c, y: 0.4 },
  ]);
}

const DRIVERS = [
  { name: 'Marco', team: 'Ferrari', lines: [
    'Turn 1 is the big uphill left. Brake earlier than you think.',
    'The red garage is ours. Walk in — the doors are open.',
    'If you get Turn 1 right, the esses feel easy.',
  ]},
  { name: 'Luis', team: 'Red Bull', lines: [
    'I like the long straight after the hairpin. That is where you pass.',
    'The tower is the best view of Turn 1.',
  ]},
  { name: 'Aya', team: 'Mercedes', lines: [
    'The esses are turns 3 through 6. Stay smooth. Do not pinch the curb.',
    'Our garage is the silver one. The floor is open if you want to look.',
  ]},
  { name: 'Jules', team: 'McLaren', lines: [
    'Turn 12 is the slow one. Big brakes, then a tight left.',
    'Come watch from the main grandstand. You can climb the steps.',
  ]},
  { name: 'Noor', team: 'Engineer', lines: [
    'We are checking the front wing. Please do not lean on the cars in the garage.',
    'The hill up to Turn 1 is the steepest part of the lap.',
  ]},
  { name: 'Sam', team: 'Mechanic', lines: [
    'Pit lane is the strip in front of the garages. Race cars stay on the black track.',
    'If a car looks low and wide, that is an F1 car. The parked ones are ours.',
  ]},
  { name: 'Riley', team: 'Steward', lines: [
    'You can walk the whole paddock. The grandstand steps are open too.',
    'Press E if you want to talk. I will not make you leave.',
  ]},
  { name: 'Cam', team: 'Fan', lines: [
    'I came for the red car. Did you see it in the Ferrari garage?',
    'The layout is the real Austin circuit, just bigger so the corners do not pile up.',
  ]},
];

export function buildCota(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const track = new TrackTable(PTS, 4096);
  const asphalt = new THREE.Mesh(ribbon(track, 16),
    new THREE.MeshLambertMaterial({ color: 0x2a2a30, flatShading: true }));
  asphalt.receiveShadow = true;
  group.add(asphalt);

  // curbs on the bends
  const curbs = [];
  const step = 14;
  const cn = Math.floor(track.L / step);
  for (let i = 0; i < cn; i += 2) {
    const s = i * step;
    track.tanAt(s, _t);
    const t1x = _t.x, t1z = _t.z;
    track.tanAt(s + step, _t);
    if (Math.abs(t1x * _t.z - t1z * _t.x) < 0.05) continue;
    track.posAt(s, _a);
    track.tanAt(s, _t);
    const yaw = Math.atan2(_t.x, _t.z);
    let rx = _t.z, rz = -_t.x;
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    for (const side of [-18, 18]) {
      curbs.push({
        geo: B(2.2, 0.25, 8),
        color: (i / 2) % 2 ? 0xd0021b : 0xf4f4f4,
        x: _a.x + rx * side, y: _a.y + 0.2, z: _a.z + rz * side, ry: yaw,
      });
    }
  }
  group.add(mesh(curbs));

  // paddock sits inside the circuit, just north of the pit straight
  const pitX = 9492, pitZ = -1320;
  const pad = [];
  pad.push({ geo: B(520, 0.2, 36), color: 0x3a3a42, x: pitX, y: Y0 + 0.2, z: pitZ + 70 });
  pad.push({ geo: B(500, 1.3, 0.8), color: 0xf4f4f4, x: pitX, y: Y0 + 1.0, z: pitZ + 48 });
  pad.push({ geo: B(480, 8, 36), color: 0xd5d8dc, x: pitX, y: Y0 + 4.2, z: pitZ });
  pad.push({ geo: B(484, 0.8, 38), color: 0x1c1c20, x: pitX, y: Y0 + 8.4, z: pitZ });
  const teams = [0xd0021b, 0x1e3a8a, 0xc5c8ce, 0xf47b20, 0x16a34a, 0xf2c12e, 0x6d28d9, 0x111114];
  for (let i = 0; i < teams.length; i++) {
    const x = pitX - 210 + i * 60;
    pad.push({ geo: B(28, 4.2, 0.4), color: 0x141418, x, y: Y0 + 2.4, z: pitZ + 18.2 });
    pad.push({ geo: B(36, 1.4, 0.5), color: teams[i], x, y: Y0 + 5.6, z: pitZ + 18.4 });
  }
  group.add(mesh(pad));
  // open front — you can walk into the garages. only the back wall is solid
  addWalkable(pitX, pitZ, 0, 250, 28, Y0 + 0.35);
  addWalkable(pitX, pitZ + 70, 0, 260, 18, Y0 + 0.35);
  addBlocker(pitX, pitZ - 16, 0, 240, 1.2, Y0 + 8);

  // hospitality row behind the garages
  const homes = [];
  const cols = [0xd0021b, 0x1e3a8a, 0xc5c8ce, 0x111114];
  cols.forEach((col, i) => {
    const x = pitX - 180 + i * 120;
    homes.push({ geo: B(90, 7, 28), color: col, x, y: Y0 + 3.6, z: pitZ - 70 });
    homes.push({ geo: B(70, 2.2, 0.3), color: 0x9bd4ff, x, y: Y0 + 3.2, z: pitZ - 56 });
    addWalkable(x, pitZ - 70, 0, 44, 13, Y0 + 0.35);
    addBlocker(x, pitZ - 82, 0, 44, 1, Y0 + 7);
  });
  group.add(mesh(homes));

  // observation tower near Turn 1 (the high east end), inside the circuit
  const twx = 11280, twz = -2700;
  const tower = [];
  for (let k = 0; k < 14; k++) {
    const col = k % 2 ? 0xd0021b : 0xf4f4f4;
    const y = Y0 + 3 + k * 4;
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) {
      tower.push({ geo: B(0.7, 4, 0.7), color: col, x: twx + dx, y, z: twz + dz });
    }
  }
  tower.push({ geo: B(14, 2, 14), color: 0x1a1a1a, x: twx, y: Y0 + 60, z: twz });
  tower.push({ geo: B(10, 3.2, 10), color: 0xd0021b, x: twx, y: Y0 + 62, z: twz });
  group.add(mesh(tower));
  addBlocker(twx, twz, 0, 4, 4, Y0 + 8);
  addWalkable(twx, twz, 0, 6, 6, Y0 + 61);

  // main grandstand outside the pit straight (south side)
  const gs = [];
  const gz0 = -1088;
  for (let r = 0; r < 8; r++) {
    gs.push({ geo: B(420, 1.4, 6), color: r % 2 ? 0x8d939c : 0x6e7680, x: pitX, y: Y0 + 0.8 + r * 1.3, z: gz0 + r * 7 });
    addWalkable(pitX, gz0 + r * 7, 0, 200, 3, Y0 + 1.5 + r * 1.3);
  }
  gs.push({ geo: B(440, 0.8, 56), color: 0xb11226, x: pitX, y: Y0 + 12.5, z: gz0 + 24 });
  // COTA letters
  const word = 'COTA';
  // block letters, chunky
  const letter = {
    C: [[0, 2.2, 3.2, 0.45], [0, -2.2, 3.2, 0.45], [-1.4, 0, 0.45, 4.4]],
    O: [[0, 2.2, 2.6, 0.45], [0, -2.2, 2.6, 0.45], [-1.2, 0, 0.45, 4.4], [1.2, 0, 0.45, 4.4]],
    T: [[0, 2.2, 3.2, 0.45], [0, 0, 0.45, 4.4]],
    A: [[-1.1, 0, 0.45, 4.6], [1.1, 0, 0.45, 4.6], [0, 2.1, 2.4, 0.4], [0, 0.2, 2.0, 0.35]],
  };
  let lx0 = pitX - 18;
  for (const ch of word) {
    for (const [lx, ly, lw, lh] of letter[ch]) {
      gs.push({ geo: B(lw * 3.2, lh * 1.6, 0.6), color: 0xf7f7f7, x: lx0 + lx * 3.2, y: Y0 + 15 + ly, z: gz0 + 50 });
    }
    lx0 += 16;
  }
  group.add(mesh(gs));

  // Turn 1 grandstand on the outside of the climb (east)
  const t1 = [];
  for (let r = 0; r < 6; r++) {
    t1.push({ geo: B(8, 1.3, 140), color: 0x7d868f, x: 11755 + r * 8, y: 44 + r * 1.2, z: -2920 });
    addWalkable(11755 + r * 8, -2920, 0, 4, 66, 44.6 + r * 1.2);
  }
  t1.push({ geo: B(50, 0.6, 150), color: 0x1a1a1a, x: 11775, y: 52, z: -2920 });
  group.add(mesh(t1));

  const drivers = DRIVERS.map((d, i) => {
    const x = pitX - 210 + (i % 8) * 60;
    const z = pitZ + 36;
    const p = person(teams[i % teams.length]);
    p.position.set(x, Y0, z);
    group.add(p);
    return { ...d, x, z, i: 0 };
  });

  // a few cars parked in the garages
  [0xd0021b, 0x1e3a8a, 0xc5c8ce, 0xf47b20].forEach((col, i) => {
    const car = carMesh(col);
    car.position.set(pitX - 150 + i * 80, Y0 + 0.3, pitZ + 4);
    car.rotation.y = Math.PI;
    group.add(car);
  });

  const liveries = [0xd0021b, 0x1e3a8a, 0xf2c12e, 0x16a34a, 0xf07818, 0x111114, 0x0ea5e9, 0x6d28d9, 0xe8e8e8, 0xbe123c, 0xf47b20, 0xc5c8ce];
  const cars = liveries.map((col, i) => {
    const g = new THREE.Group();
    g.add(carMesh(col));
    group.add(g);
    return { g, s: (i / liveries.length) * track.L, v: 55 + (i % 4) * 8, lane: i % 2 ? 4 : -4 };
  });

  const mapPts = [];
  for (let s = 0; s <= track.L; s += 80) {
    track.posAt(s, _a);
    mapPts.push([_a.x, _a.z]);
  }

  return {
    update(dt) {
      for (const car of cars) {
        car.s = wrap(car.s + car.v * dt, track.L);
        track.posAt(car.s, _a);
        track.tanAt(car.s, _t);
        let rx = _t.z, rz = -_t.x;
        const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
        car.g.position.set(_a.x + rx * car.lane, _a.y + 0.2, _a.z + rz * car.lane);
        track.posAt(car.s + 8, _b);
        car.g.lookAt(_b.x + rx * car.lane, car.g.position.y, _b.z + rz * car.lane);
      }
    },
    drivers,
    center: { x: 10000, z: -2100 },
    spawn: { x: pitX, z: pitZ + 40 },
    station: { x: 9492, y: Y0, z: -980 },
    marker: { name: 'Circuit of the Americas', x: pitX, z: pitZ + 40 },
    mapPts,
    places: [
      { x: 10000, z: -2100 },
      { x: 9000, z: -1600 },
      { x: 11200, z: -1800 },
      { x: pitX, z: pitZ },
    ],
  };
}
