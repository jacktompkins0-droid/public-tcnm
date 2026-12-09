// connectors.js — above-ground links between the standalone railroads, plus
// three underground bores with a rare train parked at the end of each.
import * as THREE from 'three';
import { OpenTrack, buildTrackMeshes } from './track.js';
import { TUNNELS } from './route.js';
import { autoBores } from './world.js';
import { mergeParts, PART_MAT } from './util.js';

const LINKS = [
  {
    name: 'Houston Link',
    from: { route: 'houston2', x: 2480, z: 1223.4 },
    to: { route: 'gulf2', x: 2440, z: 1272 },
    points: [
      [2480, 2.35, 1223.4],
      [2471, 2.5, 1240],
      [2456, 2.8, 1259],
      [2440, 3.0, 1272],
    ],
  },
  {
    name: 'Arena Link',
    from: { route: 'gulf2', x: 2860, z: 1280 },
    to: { route: 'arena', x: 2900, z: 1165 },
    points: [
      [2860, 3.0, 1280],
      [2875, 3.0, 1240],
      [2890, 3.0, 1200],
      [2900, 3.0, 1165],
    ],
  },
  {
    name: 'Trolley Link',
    from: { route: 'gulf2', x: 2760, z: 1948 },
    to: { route: 'trolley', x: 2780, z: 1872 },
    points: [
      [2760, 1.6, 1948],
      [2768, 1.6, 1922],
      [2774, 1.6, 1896],
      [2780, 1.6, 1872],
    ],
  },
  {
    name: 'Spaceport Link',
    from: { route: 'south', x: 420, z: 1290 },
    to: { route: 'spaceport', x: 650, z: 1615 },
    points: [
      [420, 9.0, 1290],
      [480, 10.2, 1380],
      [540, 12.0, 1480],
      [600, 13.2, 1555],
      [650, 14.0, 1615],
    ],
  },
  {
    name: 'Pecos Link',
    from: { route: 'pecos', x: -1680, z: 1340 },
    to: { route: 'south', x: -800, z: 560 },
    points: [
      [-1680, 14.0, 1340],
      [-1500, 14.4, 1160],
      [-1280, 14.8, 980],
      [-1060, 15.0, 780],
      [-900, 15.0, 660],
      [-800, 15.0, 560],
    ],
  },
  {
    name: 'Arizona Link',
    from: { route: 'pecos', x: -2400, z: 1250 },
    to: { route: 'arizona', x: -2860, z: 1140 },
    points: [
      [-2400, 15.5, 1250],
      [-2560, 15.4, 1215],
      [-2720, 15.2, 1175],
      [-2860, 15.0, 1140],
    ],
  },
  {
    name: 'Pacific Link',
    from: { route: 'utahmain', x: -7420, z: -280 },
    to: { route: 'pacific', x: -9100, z: -1400 },
    points: [
      [-7420, 12, -280],
      [-7900, 12, -520],
      [-8400, 11.5, -820],
      [-8800, 11, -1120],
      [-9100, 11, -1400],
    ],
  },
  {
    name: 'Wyoming Link',
    from: { route: 'utahmain', x: 5000, z: -600 },
    to: { route: 'wyoming', x: 5200, z: 3400 },
    points: [
      [5000, 16, -600],
      [5080, 16, 200],
      [5140, 15.5, 1100],
      [5180, 15, 2000],
      [5200, 14.5, 2800],
      [5200, 14, 3400],
    ],
  },
  {
    name: 'Montana Link',
    from: { route: 'wyoming', x: 6560, z: 4080 },
    to: { route: 'montana', x: 7240, z: 3960 },
    points: [
      [6560, 15, 4080],
      [6820, 16, 4040],
      [7060, 17, 4000],
      [7240, 18, 3960],
    ],
  },
  {
    name: 'Aspen Link',
    from: { route: 'aspenbranch', x: -1010, z: 1425 },
    to: { route: 'aspen', x: -1060, z: 1445 },
    points: [
      [-1010, 72, 1425],
      [-1035, 72, 1435],
      [-1060, 72, 1445],
    ],
  },
  {
    name: 'Utah Link',
    from: { route: 'northstar', x: 1100, z: -1600 },
    to: { route: 'utahmain', x: 800, z: -1750 },
    points: [
      [1100, 8.2, -1600],
      [1000, 10, -1655],
      [900, 11.6, -1705],
      [800, 13, -1750],
    ],
  },
];

// Dive off a surface railroad, then run flat underground. The rare train
// waits on the flat part. parent route + junction must be a real control point.
const VAULTS = [
  {
    menu: 'Gold Tunnel',
    name: 'Gold Tunnel',
    hint: '🏔 Gold Tunnel. The Gold Castle is on the siding. Drive forward and you come out the other end.',
    route: 'main',
    junction: [1050, -215],
    flat: [860, 170],
    exit: [650, -245],
    mouth: [655, 3, -210],
    color: 0xf2c12e,
    points: [
      [1020, 0.5, -150],
      [980, -6, -70],
      [940, -14, 10],
      [900, -14, 90],
      [860, -14, 170],
      [824, -14, 242],
      [788, -14, 313],
    ],
    climb: [
      [760, -14, 220],
      [730, -12, 100],
      [700, -6, -20],
      [675, 0, -120],
      [655, 3, -210],
    ],
    tunnel: { x1: 980, z1: -70, x2: 788, z2: 313, r: 18, wide: true },
    exitTunnel: { x1: 730, z1: 100, x2: 655, z2: -210, r: 16, wide: true },
    train: 'gold',
  },
  {
    menu: 'Daylight Tunnel',
    name: 'Daylight Tunnel',
    hint: '🏔 Daylight Tunnel. The streamliner is on the siding. Drive forward and you come out the other end.',
    route: 'south',
    junction: [220, 1350],
    flat: [650, 1185],
    exit: [780, 960],
    mouth: [860, 3, 860],
    color: 0xff6a1a,
    points: [
      [300, 6, 1320],
      [380, -2, 1285],
      [470, -10, 1245],
      [560, -10, 1210],
      [650, -10, 1185],
      [727, -10, 1164],
      [804, -10, 1142],
    ],
    climb: [
      [850, -10, 1080],
      [900, -8, 1000],
      [930, -4, 920],
      [900, 0, 860],
      [860, 3, 860],
      [820, 5, 920],
    ],
    follow: true,   // under San Antonio, New Braunfels and Gruene: a bore that follows the track (no straight tunnels)
    train: 'daylight',
  },
  {
    menu: 'Big Boy Tunnel',
    name: 'Big Boy Tunnel',
    hint: '🏔 Big Boy Tunnel. The engine is on the siding. Drive forward and you come out the other end.',
    route: 'pecos',
    junction: [-1950, 1050],
    flat: [-1660, 930],
    exit: [-2200, 1100],
    mouth: [-2150, 8, 1080],
    color: 0xc8ccd2,
    points: [
      [-1860, 8, 1000],
      [-1760, 0, 960],
      [-1660, -8, 930],
      [-1560, -8, 905],
      [-1460, -8, 890],
      [-1381, -8, 878],
      [-1302, -8, 866],
    ],
    climb: [
      [-1500, -8, 860],
      [-1700, -8, 880],
      [-1900, -4, 940],
      [-2050, 2, 1020],
      [-2150, 8, 1080],
    ],
    tunnel: { x1: -1760, z1: 960, x2: -1302, z2: 866, r: 18, wide: true },
    exitTunnel: { x1: -1900, z1: 940, x2: -2150, z2: 1080, r: 16, wide: true },
    train: 'bigboy',
  },
];

function boreSiding(bore, sEntry, sFar) {
  const off = 5.6;
  const pts = [];
  const hold = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const shift = (s, lat) => {
    bore.posAt(s, hold);
    bore.tanAt(s, tan);
    const il = 1 / (Math.hypot(tan.x, tan.z) || 1);
    pts.push([hold.x + tan.z * il * lat, hold.y, hold.z - tan.x * il * lat]);
  };
  sEntry = Math.max(24, sEntry);
  sFar = Math.max(sEntry + 40, sFar);
  for (let d = 36; d > 0; d -= 12) shift(Math.max(0, sEntry - d), 0);
  const span = sFar - sEntry;
  shift(sEntry, 0);
  shift(sEntry + span * 0.2, off);
  shift(sEntry + span * 0.45, off);
  shift(sEntry + span * 0.75, off);
  shift(sFar, off);
  const table = new OpenTrack(pts);
  bore.posAt(sEntry, hold);
  const sOn = Math.min(table.L - 30, table.closestS(hold.x, hold.z) + 6);
  bore.posAt(sEntry + span * 0.45, hold);
  return { table, sEntry, sOn, parkS: table.L - 8, x: hold.x, z: hold.z };
}

function wayOutSign(scene, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a2430';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f2c12e';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#fff6d0';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WAY OUT  →', 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const side = new THREE.MeshLambertMaterial({ color: 0x3a4450 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 0.12), [side, side, side, side, face, face]);
  board.position.set(x, y + 2.6, z);
  scene.add(board);
  scene.add(new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(0.14, 2.6, 0.14), color: 0x3a4450, x: x - 1.6, y: y + 1.3, z },
    { geo: new THREE.BoxGeometry(0.14, 2.6, 0.14), color: 0x3a4450, x: x + 1.6, y: y + 1.3, z },
  ]), PART_MAT));
}

function portal(scene, x, y, z, color) {
  const mesh = new THREE.Mesh(
    mergeParts([
      { geo: new THREE.BoxGeometry(0.6, 6, 0.6), color, x: -3.2, y: 3 },
      { geo: new THREE.BoxGeometry(0.6, 6, 0.6), color, x: 3.2, y: 3 },
      { geo: new THREE.BoxGeometry(7.2, 0.6, 0.6), color, y: 6.1 },
    ]),
    PART_MAT,
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
}

export function createConnectors(scene, tablesByRoute) {
  const tables = [];
  const links = [];

  for (const def of LINKS) {
    const fromT = tablesByRoute[def.from.route];
    const toT = tablesByRoute[def.to.route];
    const go = new OpenTrack(def.points);
    const back = new OpenTrack(def.points.slice().reverse());
    scene.add(buildTrackMeshes(go, { closed: false }));
    tables.push(go);
    links.push({
      name: def.name,
      fromT, toT, go, back,
      from: def.from,
      to: def.to,
    });
  }

  // The heart-shaped balloon where the Colorado mine comes out. The mesh is
  // built now so the ground gets carved. The mine table itself does not exist
  // yet, so the switch is wired later.
  const heartPts = [
    [-2960, 22, -1690],
    [-3020, 22, -1820],
    [-3080, 22, -1960],
    [-3140, 22, -2060],
    [-3180, 22, -2140],
  ];
  const heart = {
    name: 'Colorado Link',
    from: { x: -2960, z: -1690 },
    to: { x: -3180, z: -2140 },
    toT: tablesByRoute.utahmain,
    go: new OpenTrack(heartPts),
    back: new OpenTrack(heartPts.slice().reverse()),
  };
  scene.add(buildTrackMeshes(heart.go, { closed: false }));
  tables.push(heart.go);

  const vaults = [];
  for (const def of VAULTS) {
    const parent = tablesByRoute[def.route];
    const sJ = parent.closestS(def.junction[0], def.junction[1]);
    const pts = [];
    const hold = new THREE.Vector3();
    for (let d = 120; d >= 0; d -= 30) {
      parent.posAt(sJ - d, hold);
      pts.push([hold.x, hold.y, hold.z]);
    }
    for (const q of def.points) pts.push(q);
    for (const q of def.climb) pts.push(q);
    const sExit = parent.closestS(def.exit[0], def.exit[1]);
    for (let d = 0; d <= 80; d += 16) {
      parent.posAt((sExit + d) % parent.L, hold);
      pts.push([hold.x, hold.y, hold.z]);
    }
    const table = new OpenTrack(pts);
    scene.add(buildTrackMeshes(table, { closed: false }));
    tables.push(table);
    const sFlat = table.closestS(def.flat[0], def.flat[1]);
    const sClimb = table.closestSAfter(sFlat + 20, def.climb[0][0], def.climb[0][2]);
    const siding = boreSiding(table, sFlat, Math.min(sClimb - 8, sFlat + 120));
    scene.add(buildTrackMeshes(siding.table, { closed: false }));
    tables.push(siding.table);
    const mouth = def.points[0];
    if (def.follow) {
      // one bore that follows the track the whole way under, bends and all (world.js addBore). The two straight
      // TUNNELS this vault used to have left its climb out in the open: a cutting 17 m deep through New Braunfels
      // and Gruene, with a hill heaped on the main line at the station and another along a line no track ran on.
      // It starts and ends where there is a portal's height of rock over it (autoBores); the last stretches up to the
      // two coloured gates are open cuttings, as they were before.
      const s0 = table.closestS(mouth[0], mouth[2]), s1 = table.closestSAfter(sClimb, def.mouth[0], def.mouth[2]);
      autoBores(table, { cover: 9.5, minLen: 44, sMin: s0, sMax: s1, r: 16, wide: true });
      // the siding runs inside the same wide bore (5.6 m over): it keeps the ground whole too, with no lining of its own
      siding.table.tunnels = [{ table: siding.table, s0: 0, s1: siding.table.L, r: 16, wide: true }];
    } else {
      TUNNELS.push(def.tunnel);
      if (def.exitTunnel) TUNNELS.push(def.exitTunnel);
    }
    portal(scene, mouth[0], mouth[1], mouth[2], def.color);
    portal(scene, def.mouth[0], def.mouth[1], def.mouth[2], def.color);
    if (def.follow) {
      // the WAY OUT sign stands out in the open past the mouth, beside the line (8 m sideways it was inside the
      // hill over the bore's end, buried to its top)
      const sOut = table.closestSAfter(sClimb, def.mouth[0], def.mouth[2]) + 14, p = new THREE.Vector3(), tn = new THREE.Vector3();
      table.posAt(sOut, p); table.tanAt(sOut, tn);
      const il = 1 / (Math.hypot(tn.x, tn.z) || 1);
      wayOutSign(scene, p.x + tn.z * il * 6.5, p.y - 0.7, p.z - tn.x * il * 6.5);
    } else wayOutSign(scene, def.mouth[0] + 8, def.mouth[1], def.mouth[2] + 4);
    vaults.push({
      menu: def.menu,
      name: def.name,
      hint: def.hint,
      train: def.train,
      parent,
      table,
      sJ,
      sJSpur: table.closestS(def.junction[0], def.junction[1]),
      portal: { x: def.junction[0], z: def.junction[1] },
      sExit,
      siding,
    });
  }

  function wire(junctions, alwaysJoins, reverseExits, buildSwitchStand) {
    for (const link of links) {
      let sFrom = link.fromT.closestS(link.from.x, link.from.z);
      // an open spur stops you 5 m before the bumper, so the switch has to sit
      // before that or the train never reaches it
      if (link.fromT.open) sFrom = Math.min(sFrom, Math.max(12, link.fromT.L - 22));
      const sTo = link.toT.closestS(link.to.x, link.to.z);
      const sGoIn = Math.min(link.go.L - 30, link.go.closestS(link.from.x, link.from.z) + 10);
      const sGoOut = Math.max(sGoIn + 16, link.go.L - 16);
      const sBackIn = Math.min(link.back.L - 30, link.back.closestS(link.to.x, link.to.z) + 10);
      const sBackOut = Math.max(sBackIn + 16, link.back.L - 16);
      const standA = buildSwitchStand(scene, link.fromT, sFrom);
      junctions.push({
        name: link.name,
        branchLabel: link.name,
        x: link.from.x,
        z: link.from.z,
        state: 'main',
        stand: standA,
        entries: [{ table: link.fromT, s: sFrom, branch: { table: link.go, s: sGoIn }, straight: null }],
      });
      alwaysJoins.push({
        table: link.go, s: sGoOut,
        target: { table: link.toT, s: sTo },
        label: link.name,
      });
      reverseExits.push({
        table: link.go, s: Math.max(8, sGoIn - 2),
        target: { table: link.fromT, s: sFrom },
      });
      const standB = buildSwitchStand(scene, link.toT, sTo);
      junctions.push({
        name: link.name,
        branchLabel: link.name,
        x: link.to.x,
        z: link.to.z,
        state: 'main',
        stand: standB,
        entries: [{ table: link.toT, s: sTo, branch: { table: link.back, s: sBackIn }, straight: null }],
      });
      alwaysJoins.push({
        table: link.back, s: sBackOut,
        target: { table: link.fromT, s: sFrom },
        label: link.name,
      });
      reverseExits.push({
        table: link.back, s: Math.max(8, sBackIn - 2),
        target: { table: link.toT, s: sTo },
      });
    }

    for (const vault of vaults) {
      const stand = buildSwitchStand(scene, vault.parent, vault.sJ);
      junctions.push({
        name: vault.name,
        branchLabel: vault.name,
        x: vault.portal.x,
        z: vault.portal.z,
        state: 'main',
        stand,
        entries: [{
          table: vault.parent,
          s: vault.sJ,
          branch: { table: vault.table, s: Math.min(vault.table.L - 20, vault.sJSpur + 12) },
          straight: null,
        }],
      });
      reverseExits.push({
        table: vault.table,
        s: vault.sJSpur + 4,
        target: { table: vault.parent, s: vault.sJ },
      });
      const standS = buildSwitchStand(scene, vault.table, vault.siding.sEntry);
      junctions.push({
        name: vault.name + ' Siding',
        branchLabel: vault.name + ' Siding',
        x: vault.siding.x,
        z: vault.siding.z,
        state: 'main',
        stand: standS,
        entries: [{
          table: vault.table,
          s: vault.siding.sEntry,
          branch: { table: vault.siding.table, s: vault.siding.sOn },
          straight: null,
        }],
      });
      reverseExits.push({
        table: vault.siding.table,
        s: Math.max(8, vault.siding.sOn - 2),
        target: { table: vault.table, s: vault.siding.sEntry },
      });
      alwaysJoins.push({
        table: vault.table,
        s: vault.table.L - 16,
        target: { table: vault.parent, s: vault.sExit + 64 },
        label: 'Out of the tunnel!',
      });
    }
  }

  function wireHeart(mineTable, junctions, alwaysJoins, reverseExits, buildSwitchStand) {
    const link = { ...heart, fromT: mineTable };
    let sFrom = link.fromT.closestS(link.from.x, link.from.z);
    const sTo = link.toT.closestS(link.to.x, link.to.z);
    const sGoIn = Math.min(link.go.L - 30, link.go.closestS(link.from.x, link.from.z) + 10);
    const sGoOut = Math.max(sGoIn + 16, link.go.L - 16);
    const sBackIn = Math.min(link.back.L - 30, link.back.closestS(link.to.x, link.to.z) + 10);
    const sBackOut = Math.max(sBackIn + 16, link.back.L - 16);
    junctions.push({
      name: link.name, branchLabel: link.name, x: link.from.x, z: link.from.z, state: 'main',
      stand: buildSwitchStand(scene, link.fromT, sFrom),
      entries: [{ table: link.fromT, s: sFrom, branch: { table: link.go, s: sGoIn }, straight: null }],
    });
    alwaysJoins.push({ table: link.go, s: sGoOut, target: { table: link.toT, s: sTo }, label: link.name });
    reverseExits.push({ table: link.go, s: Math.max(8, sGoIn - 2), target: { table: link.fromT, s: sFrom } });
    junctions.push({
      name: link.name, branchLabel: link.name, x: link.to.x, z: link.to.z, state: 'main',
      stand: buildSwitchStand(scene, link.toT, sTo),
      entries: [{ table: link.toT, s: sTo, branch: { table: link.back, s: sBackIn }, straight: null }],
    });
    alwaysJoins.push({ table: link.back, s: sBackOut, target: { table: link.fromT, s: sFrom }, label: link.name });
    reverseExits.push({ table: link.back, s: Math.max(8, sBackIn - 2), target: { table: link.toT, s: sTo } });
  }

  return { tables, vaults, wire, wireHeart };
}
