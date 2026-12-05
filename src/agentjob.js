// agentjob.js — the SECRET AGENT job on Shadow Key (the Gulf spy island in spyhq.js).
//
// Walk into the Gadget Lab north of the HQ bunker, pick a level on the mission board, take that level's new gadget
// off its pedestal, and fly (the agency drop on the board) or travel to the site. There the Glitch Gang guards stolen
// devices: get every one back, put bad guys to sleep with the Stun Watch (C) and your special gadget (J, Shift+J to
// switch), and arrest the boss on levels 4 and 5. Getting caught marches you back to the edge of the site; caught
// three times and the mission is off. Nobody is hurt: sleepy darts, smoke, and handcuffs.
//
// The rules (levels, gadgets, vision, aiming, pay) are in agentlevels.js and tested with node in dev/test-agentjob.mjs.
// main.js wires this in: nearestAction (E prompts), keys C and J, the board's menu picks, and update() every frame.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildShed } from './gfx/shed.js';
import { LEVELS, GADGETS, GADGET_ORDER, AGENT_TRAINS, planLevel, sees, pickStunTarget, levelPay, unlockedLevels, segDist } from './agentlevels.js';

const SAVE_KEY = 'tcnm_agent';
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const glowMat = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, depthWrite: op >= 1 });

// Menu entries (the board uses the game's own pick menu; main.js hands every pick to pick()).
export const AGENT_MENU = { level: '🎯 Level ', drop: '🚁 Agency drop', brief: '📄 Agent brief', quit: '🚫 Quit the mission' };

// looks: practice bots for the training yard, the Glitch Gang, and the two bosses
const LOOKS = {
  trainee: { shirt: 0xff8c1a, pants: 0x3a3f48, hatStyle: 'hardhat', hatColor: 0xd9dde2, outfit: 'pants' },
  gang: { shirt: 0x4a2466, pants: 0x16161c, hatStyle: 'shades', hatColor: 0x16161c, outfit: 'pants' },
  runner: { shirt: 0xe0b000, pants: 0x16161c, hatStyle: 'cap', hatColor: 0x4a2466, outfit: 'pants' },
  count: { shirt: 0x6a1f8a, pants: 0x101014, hatStyle: 'tophat', hatColor: 0x101014, outfit: 'pants' },
};

// a word sprite (💤, 🚓 ARRESTED, ❗) over a head
const spriteCache = new Map();
function wordSprite(text, color = '#ffffff', w = 2.4) {
  let mat = spriteCache.get(text + color);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.font = 'bold 54px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(text, 128, 50);
    g.fillStyle = color; g.fillText(text, 128, 50);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    spriteCache.set(text + color, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(w, w * 0.375, 1);
  s.renderOrder = 5;
  return s;
}

// a flat slice of ground showing what a watcher can see (the same idea as the spy ops' guards)
function visionCone(range, half) {
  const seg = 16, pos = [0, 0, 0], idx = [];
  for (let i = 0; i <= seg; i++) { const a = -half + 2 * half * (i / seg); pos.push(Math.sin(a) * range, 0, Math.cos(a) * range); }
  for (let i = 1; i <= seg; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x54e08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}

// --- the gadgets as little models (on the lab pedestals) ---------------------------------------------------------
function gadgetModel(id) {
  const p = [];
  if (id === 'stunwatch') {
    p.push({ geo: new THREE.TorusGeometry(0.16, 0.035, 10, 28), color: 0x22262e, rx: Math.PI / 2 });
    p.push({ geo: CYL(0.11, 0.11, 0.06, 24), color: 0xb9c2cc, y: 0.02 });
    p.push({ geo: CYL(0.085, 0.085, 0.02, 24), color: 0x3de0ff, y: 0.055 });
  } else if (id === 'smokepen') {
    p.push({ geo: CYL(0.035, 0.035, 0.42, 16), color: 0x1d2128, rz: Math.PI / 2 });
    p.push({ geo: CYL(0.036, 0.01, 0.07, 16), color: 0xd8b24a, x: 0.245, rz: -Math.PI / 2 });
    p.push({ geo: B(0.16, 0.012, 0.03), color: 0xd8b24a, x: -0.08, y: 0.045 });
  } else if (id === 'chameleon') {
    p.push({ geo: CYL(0.17, 0.2, 0.42, 20), color: 0x3e6b52, y: 0.05 });
    p.push({ geo: CYL(0.08, 0.17, 0.08, 20), color: 0x2e5040, y: 0.3 });
    p.push({ geo: B(0.02, 0.4, 0.01), color: 0x9aa0a8, y: 0.06, z: 0.19 });
  } else if (id === 'jetsneakers') {
    for (const s of [-1, 1]) {
      p.push({ geo: new THREE.CapsuleGeometry(0.07, 0.2, 6, 14), color: 0xe6e8ea, x: s * 0.1, rx: Math.PI / 2 });
      p.push({ geo: B(0.15, 0.03, 0.32), color: 0x2a2d33, x: s * 0.1, y: -0.07 });
      p.push({ geo: CYL(0.035, 0.045, 0.07, 14), color: 0xff7a1a, x: s * 0.1, z: -0.2, rx: Math.PI / 2 });
    }
  } else if (id === 'emp') {
    p.push({ geo: CYL(0.15, 0.15, 0.03, 32), color: 0xd8b24a, rx: Math.PI / 2 });
    p.push({ geo: CYL(0.1, 0.1, 0.034, 32), color: 0x3de0ff, rx: Math.PI / 2 });
  }
  return new THREE.Mesh(mergeParts(p), PART_MAT);
}

// a stolen device: a silver case with a glowing band on a crate, and a tall light so you can find it from afar
function deviceProp() {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(mergeParts([
    { geo: B(1.1, 0.8, 0.8), color: 0x8a6a42, y: 0.4 },
    { geo: B(1.14, 0.08, 0.84), color: 0x5e4528, y: 0.12 }, { geo: B(1.14, 0.08, 0.84), color: 0x5e4528, y: 0.68 },
    { geo: B(0.08, 0.8, 0.84), color: 0x5e4528, x: -0.5, y: 0.4 }, { geo: B(0.08, 0.8, 0.84), color: 0x5e4528, x: 0.5, y: 0.4 },
    { geo: B(0.56, 0.36, 0.13), color: 0xc9ced6, y: 0.99, rx: -0.2 },
    { geo: B(0.18, 0.04, 0.05), color: 0x2a2d33, y: 1.19, z: -0.04 },
  ]), PART_MAT);
  crate.castShadow = true;
  g.add(crate);
  const band = new THREE.Mesh(B(0.57, 0.05, 0.135), glowMat(0x3de0ff));
  band.position.set(0, 0.99, 0); band.rotation.x = -0.2; g.add(band);
  const beam = new THREE.Mesh(CYL(0.35, 0.35, 30, 12, 1), glowMat(0x3de0ff, 0.16));
  beam.position.y = 16; g.add(beam);
  g.userData.beam = beam;
  return g;
}

// a security camera on a pole: the head sweeps, the cone on the ground shows what it sees
function cameraProp() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeParts([
    { geo: CYL(0.09, 0.12, 4.2, 12), color: 0x50565e, y: 2.1 },
    { geo: CYL(0.3, 0.36, 0.2, 16), color: 0x3a3f46, y: 0.1 },
  ]), PART_MAT));
  const head = new THREE.Group(); head.position.y = 4.1; g.add(head);
  head.add(new THREE.Mesh(mergeParts([
    { geo: B(0.32, 0.3, 0.62), color: 0xe6e8ea, z: 0.2 },
    { geo: CYL(0.1, 0.1, 0.06, 16), color: 0x15171c, z: 0.53, rx: Math.PI / 2 },
    { geo: B(0.4, 0.05, 0.7), color: 0xc9ced3, y: 0.18, z: 0.2 },
  ]), PART_MAT));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glowMat(0xff3b30));
  led.position.set(0.1, 0.1, 0.5); head.add(led);
  g.userData.head = head; g.userData.led = led;
  return g;
}

export function buildAgentJob(scene, deps) {
  const {
    Player, PLAYER_SCALE, getPlayer, heightAt, groundHeightAt, addBlocker, addWalkable, addRoomWalls,
    toast, setJob, addCoins, unlockTrain, giveItem, camYaw, playerXZ, getMode, showMenu, hideMenu,
    hq = { x: 3650, z: 2080 }, trackerArrow,
  } = deps;
  const pl = () => getPlayer();

  // ---- what you have done (saved) -----------------------------------------------------------------------------
  let save = { done: [], stars: {}, gadgets: [] };
  try { save = { ...save, ...(JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}) }; } catch (e) { /* fresh */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* this visit only */ } };

  // ---- the Gadget Lab: an open-fronted hall north of the HQ bunker, facing it ---------------------------------
  const LX = hq.x + 1, LZ = hq.z - 40;                 // middle of the floor (the bunker's back wall is at z hq-20)
  const LW = 22, LD = 12, ground = heightAt(LX, LZ);
  const shed = buildShed({
    w: LW, d: LD, eave: 5.2, roof: 'flat', open: 'front', seed: 4041, wall: 0x4a5058, trim: 0x15181d, roofColor: 0x3a3f46,
    windows: { sill: 3.6, h: 0.9 }, sign: { side: 'back', at: 0, y: 3.4, w: 6, h: 1.6, color: 0x0d3b4a },
  });
  const lab = new THREE.Group();
  lab.position.set(LX, ground, LZ);
  lab.add(shed.group);
  scene.add(lab);
  const FLOOR = ground + 0.7;                           // the shed stands on its plinth
  addWalkable(LX, LZ, 0, LW / 2 - 0.3, LD / 2 - 0.3, FLOOR);
  addRoomWalls(LX, LZ, 0, LW / 2, LD / 2, ground + 5.6, LW / 2 - 1.2);
  // the step up onto the plinth all along the open front
  const fit = [{ geo: B(LW - 1, 0.35, 1.2), color: 0x8e939a, x: 0, y: 0.17 - 0.7, z: LD / 2 + 0.6 }];
  // the mission board on the back wall, a workbench, and five pedestals in a row
  fit.push({ geo: B(9.4, 3.4, 0.25), color: 0x15181d, y: 2.9 - 0.7 + 0.7, z: -LD / 2 + 0.45 });
  fit.push({ geo: B(6, 0.9, 1.1), color: 0x5a6068, x: -7, y: 0.45, z: -LD / 2 + 1.6 });
  fit.push({ geo: B(6.1, 0.06, 1.2), color: 0xb9c2cc, x: -7, y: 0.93, z: -LD / 2 + 1.6 });
  const PED = GADGET_ORDER.map((id, i) => ({ id, x: -8 + i * 4, z: 1.2 }));
  for (const p of PED) {
    fit.push({ geo: CYL(0.42, 0.5, 1.0, 20), color: 0x2a2f36, x: p.x, y: 0.5, z: p.z });
    fit.push({ geo: CYL(0.46, 0.46, 0.05, 20), color: 0x8e949c, x: p.x, y: 1.02, z: p.z });
  }
  // a light-grey floor and a row of ceiling light panels (the hall is deep and would be dark inside)
  const floor = new THREE.Mesh(B(LW - 0.8, 0.04, LD - 0.8), new THREE.MeshLambertMaterial({ color: 0x8a929b, emissive: 0x1c2733 }));
  floor.position.y = 0.72; floor.receiveShadow = true; lab.add(floor);
  const fitMeshLights = new THREE.Mesh(mergeParts([-7, 0, 7].flatMap((x) => [-2.5, 2.5].map((z) => ({ geo: B(3.2, 0.06, 0.7), color: 0xffffff, x, y: 4.4, z })))), glowMat(0xe8f6ff));
  lab.add(fitMeshLights);
  fitMeshLights.position.y = 0.7;
  const fitMesh = new THREE.Mesh(mergeParts(fit), PART_MAT);
  fitMesh.position.y = 0.7; fitMesh.castShadow = true; fitMesh.receiveShadow = true;
  lab.add(fitMesh);
  // glass domes over the pedestals and the gadgets turning inside
  const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false });
  const pedestals = PED.map((p) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.44, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.set(p.x, 1.75, p.z); lab.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.025, 8, 32), glowMat(0x3de0ff));
    ring.rotation.x = Math.PI / 2; ring.position.set(p.x, 1.76, p.z); lab.add(ring);
    const model = gadgetModel(p.id); model.position.set(p.x, 1.98, p.z); lab.add(model);
    return { ...p, ring, model, wx: LX + p.x, wz: LZ + p.z };
  });
  // the board's screen (redrawn when your progress changes)
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1024; boardCanvas.height = 384;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(0, 2.9 + 0.7, -LD / 2 + 0.6); lab.add(board);
  const boardW = { x: LX, z: LZ - LD / 2 + 2.2 };
  function drawBoard() {
    const g = boardCanvas.getContext('2d');
    g.fillStyle = '#07121c'; g.fillRect(0, 0, 1024, 384);
    g.strokeStyle = '#3de0ff'; g.lineWidth = 6; g.strokeRect(6, 6, 1012, 372);
    g.fillStyle = '#3de0ff'; g.font = 'bold 40px "Segoe UI", Arial'; g.textAlign = 'left';
    g.fillText('SHADOW KEY · SECRET AGENT MISSIONS', 34, 58);
    const open = unlockedLevels(save.done);
    LEVELS.forEach((L, i) => {
      const y = 112 + i * 52, done = save.done.includes(L.n), can = open.includes(L.n);
      g.fillStyle = done ? '#54e08a' : (can ? '#f2c12e' : '#5a6470');
      g.font = 'bold 30px "Segoe UI", Arial';
      g.fillText(`${L.n}  ${L.code}`, 40, y);
      g.font = '26px "Segoe UI", Arial'; g.fillStyle = '#cfe3ff';
      const st = save.stars[L.n] || 0;
      g.fillText(done ? '★'.repeat(st) + '☆'.repeat(3 - st) : (can ? `+${L.reward} coins` : 'locked'), 520, y);
      g.fillText(`${GADGETS[L.gadget].name}${L.train ? ' · 🚂' : ''}`, 700, y);
    });
    boardTex.needsUpdate = true;
  }
  drawBoard();
  const labSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), new THREE.MeshBasicMaterial({ map: (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 110; const g = c.getContext('2d');
    g.fillStyle = '#0a1020'; g.fillRect(0, 0, 512, 110); g.fillStyle = '#3de0ff'; g.font = 'bold 54px "Segoe UI", Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GADGET LAB', 256, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  labSign.position.set(0, 4.45, LD / 2 + 0.5); lab.add(labSign);

  // ---- a running mission ----------------------------------------------------------------------------------------
  let M = null;               // { L, plan, stage: 'gadget'|'go'|'site', ... }
  let siteGroup = null;
  let sel = 0;                 // which J gadget is picked
  const fx = { smoke: [], darts: [], rings: [] };
  const eff = { smoke: 0, cloak: 0, boots: 0, emp: 0, smokeAt: null, cool: 0 };
  let t = 0, bannerT = 0;

  const owned = () => save.gadgets.filter((id) => GADGETS[id]);
  const jGadgets = () => owned().filter((id) => id !== 'stunwatch');

  function makeBody(look) {
    const b = new Player();
    b.applyLook(LOOKS[look] || LOOKS.gang);
    b.setScale(PLAYER_SCALE);
    scene.add(b.group);
    return b;
  }

  function placeOn(x, z) { return groundHeightAt(x, z, heightAt(x, z) + 2); }

  function spawnSite() {
    const L = M.L, plan = M.plan, S = L.site;
    siteGroup = new THREE.Group(); scene.add(siteGroup);
    M.devices = plan.devices.map((d) => {
      const x = S.x + d.dx, z = S.z + d.dz, y = placeOn(x, z);
      const prop = deviceProp(); prop.position.set(x, y, z); siteGroup.add(prop);
      return { ...d, x, z, y, prop, got: false };
    });
    const mk = (spec, look, boss) => {
      const body = makeBody(look);
      const o = spec.post || spec, x = S.x + o.dx, z = S.z + o.dz;
      body.spawn(x, z);
      const cone = visionCone(L.view, L.half); cone.position.y = 0.45;
      siteGroup.add(cone);
      return { body, cone, x, z, home: { x, z }, pts: (spec.pts || [{ dx: o.dx, dz: o.dz }]).map((p) => ({ x: S.x + p.dx, z: S.z + p.dz })),
        pi: 0, wait: spec.pause || 1, pause: spec.pause || 1.5, state: 'patrol', alert: 0, awake: true, sleepT: 0, boss: boss || null,
        darts: boss ? boss.darts : 1, stamina: 5, tired: 0, mark: null, look };
    };
    M.baddies = plan.baddies.map((b) => mk(b, L.look));
    M.boss = null;
    if (plan.boss) { M.boss = mk(plan.boss, L.boss.runs ? 'runner' : 'count', { ...L.boss }); M.baddies.push(M.boss); }
    M.cams = plan.cameras.map((c) => {
      const x = S.x + c.dx, z = S.z + c.dz, prop = cameraProp();
      prop.position.set(x, placeOn(x, z), z); siteGroup.add(prop);
      const cone = visionCone(c.range, 0.42); cone.position.set(x, prop.position.y + 0.25, z); siteGroup.add(cone);
      return { ...c, x, z, prop, cone, yaw: c.face, seen: 0 };
    });
    M.lasers = [];
    for (const ring of plan.lasers) {
      const posts = [];
      for (let k = 0; k < ring.beams; k++) {
        const a = (k / ring.beams) * Math.PI * 2;
        posts.push({ x: S.x + Math.cos(a) * ring.r, z: S.z + Math.sin(a) * ring.r });
      }
      const mesh = [];
      for (const p of posts) mesh.push({ geo: CYL(0.08, 0.1, 1.4, 10), color: 0x2a2d33, x: p.x - S.x, y: 0.7, z: p.z - S.z });
      const postMesh = new THREE.Mesh(mergeParts(mesh), PART_MAT);
      postMesh.position.set(S.x, placeOn(S.x, S.z), S.z); siteGroup.add(postMesh);
      const beams = new THREE.Group(); beams.position.copy(postMesh.position); siteGroup.add(beams);
      const segs = [];
      for (let k = 0; k < posts.length; k++) {
        const a = posts[k], b = posts[(k + 1) % posts.length];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (const h of [0.45, 1.05]) {
          const beam = new THREE.Mesh(CYL(0.025, 0.025, len, 6, 1), glowMat(0xff2a2a, 0.85));
          beam.rotation.z = Math.PI / 2; beam.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
          beam.position.set((a.x + b.x) / 2 - S.x, h, (a.z + b.z) / 2 - S.z);
          beams.add(beam);
        }
        segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z });
      }
      M.lasers.push({ ...ring, segs, beams, phase: ring.r * 0.7 });
    }
    // the hideout's look on the last level: two containers either side of the vault
    if (L.lasers) {
      const p = [];
      for (const s of [-1, 1]) {
        const cx = s * 16, cz = -6;
        p.push({ geo: B(2.44, 2.6, 6.06), color: s < 0 ? 0x4a2466 : 0x2a2d33, x: cx, y: 1.3, z: cz });
        for (let k = -6; k <= 6; k++) p.push({ geo: B(2.5, 2.4, 0.08), color: s < 0 ? 0x3b1c52 : 0x1f2227, x: cx, y: 1.3, z: cz + k * 0.45 });
        addBlocker(S.x + cx, S.z + cz, 0, 1.25, 3.05, placeOn(S.x + cx, S.z + cz) + 2.6);
      }
      p.push({ geo: CYL(0.9, 1.0, 0.6, 24), color: 0x3a3f46, y: 0.3 });
      const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true;
      m.position.set(S.x, placeOn(S.x, S.z), S.z); siteGroup.add(m);
      M.blockers = true;
    }
    M.caught = 0; M.arrested = 0; M.alarmT = 0;
  }

  function clearSite() {
    if (M && M.baddies) for (const b of M.baddies) { scene.remove(b.body.group); b.body.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    if (siteGroup) { scene.remove(siteGroup); siteGroup = null; }
    for (const s of fx.smoke) scene.remove(s.mesh);
    for (const d of fx.darts) scene.remove(d.mesh);
    for (const r of fx.rings) scene.remove(r.mesh);
    fx.smoke.length = fx.darts.length = fx.rings.length = 0;
    eff.smoke = eff.cloak = eff.boots = eff.emp = 0;
    if (pl()) pl().speedMul = 1;
  }

  // ---- starting, finishing, quitting ----------------------------------------------------------------------------
  // travel: true (the phone's Missions app) also takes you there: to the lab's pedestal for a new gadget, else to the site
  function start(n, { travel = false } = {}) {
    const L = LEVELS.find((x) => x.n === n);
    if (!L) return;
    if (!unlockedLevels(save.done).includes(n)) { toast(`🔒 Level ${n} opens when you finish level ${n - 1}.`, 5000); return; }
    if (deps.busy && deps.busy()) { toast('🕵 Finish (or abort) the Shadow Key operation you are on first.', 6000); return; }
    if (M) { clearSite(); }
    M = { L, plan: planLevel(L), stage: save.gadgets.includes(L.gadget) ? 'go' : 'gadget', uses: {} };
    for (const id of GADGET_ORDER) M.uses[id] = GADGETS[id].uses;
    spawnSite();
    if (travel && (!getMode || getMode() === 'walk')) {
      if (M.stage === 'gadget') { const p = pedestals.find((q) => q.id === L.gadget); pl().spawn(p.wx, p.wz + 1.6); }
      else { pl().spawn(L.entry.x, L.entry.z); M.stage = 'site'; }
    }
    const g = GADGETS[L.gadget];
    toast(`🕵 LEVEL ${L.n} · ${L.code} — ${L.brief}  ` + (M.stage === 'gadget'
      ? `First take the ${g.emoji} ${g.name} from its glowing pedestal here in the lab.`
      : `Use the board's 🚁 Agency drop, or make your own way to ${L.place}.`), 15000);
    refresh();
  }

  function finish() {
    const L = M.L;
    const pay = levelPay(L, { arrested: M.arrested, total: M.baddies.length, caught: M.caught });
    clearSite();
    M = null;
    addCoins(pay.coins);
    if (!save.done.includes(L.n)) save.done.push(L.n);
    save.stars[L.n] = Math.max(save.stars[L.n] || 0, pay.stars);
    persist(); drawBoard();
    let extra = '';
    if (L.train) extra += unlockTrain(L.train, AGENT_TRAINS[L.train]) ? `  🚂 SPECIAL TRAIN: the ${AGENT_TRAINS[L.train]} is yours — find it in your trains!` : '';
    if (L.n === 1 && giveItem) giveItem('spy_badge');
    const next = LEVELS.find((x) => x.n === L.n + 1);
    toast(`🕵✅ ${L.code} COMPLETE! ${'★'.repeat(pay.stars)}${'☆'.repeat(3 - pay.stars)}  +${pay.coins}🪙` +
      (pay.extras.length ? ` (${pay.extras.join(', ')})` : '') + extra +
      (next ? `  Level ${next.n} is open on the mission board.` : '  You finished every mission. Top agent!'), 15000);
    try { window.dispatchEvent(new CustomEvent('tcnm:agent', { detail: { level: L.n, stars: pay.stars, coins: pay.coins, train: L.train || null } })); } catch (e) { /* ignore */ }
    refresh();
  }

  function fail(why) {
    const L = M.L;
    clearSite();
    M = null;
    toast(`🚨 ${L.code} — ${why} Mission off. Go back to the mission board on Shadow Key to try again.`, 10000);
    refresh();
  }

  function quit() {
    if (!M) return;
    const code = M.L.code;
    clearSite(); M = null; refresh();
    toast(`🚫 ${code} called off. The mission board has it whenever you want another go.`, 6000);
  }

  // ---- the board's menu ------------------------------------------------------------------------------------------
  function openBoard() {
    const open = unlockedLevels(save.done);
    const items = LEVELS.map((L) => {
      const done = save.done.includes(L.n), st = save.stars[L.n] || 0;
      return { name: `${AGENT_MENU.level}${L.n} · ${L.code}`,
        state: !open.includes(L.n) ? `🔒 finish level ${L.n - 1} first` : `${done ? '★'.repeat(st) + '☆'.repeat(3 - st) + ' · play again · ' : ''}${GADGETS[L.gadget].emoji} ${GADGETS[L.gadget].name} · +${L.reward}🪙${L.train ? ' · 🚂 ' + AGENT_TRAINS[L.train] : ''}` };
    });
    if (M) {
      items.unshift(
        { name: `${AGENT_MENU.drop} to ${M.L.place}`, state: M.stage === 'gadget' ? 'take your gadget from its pedestal first' : 'the agency chopper flies you there' },
        { name: AGENT_MENU.brief, state: `Level ${M.L.n} · ${M.L.code}` },
        { name: AGENT_MENU.quit, state: 'call it off (no coins)' },
      );
    }
    showMenu(items, { title: '🕵 Secret Agent missions' });
  }

  function pick(name) {
    if (!name) return false;
    if (name.startsWith(AGENT_MENU.level)) {
      hideMenu();
      const n = parseInt(name.slice(AGENT_MENU.level.length), 10);
      start(n);
      return true;
    }
    if (name.startsWith(AGENT_MENU.drop)) {
      hideMenu();
      if (!M) return true;
      if (M.stage === 'gadget') { toast(`Take the ${GADGETS[M.L.gadget].emoji} ${GADGETS[M.L.gadget].name} from its pedestal first.`, 5000); return true; }
      if (getMode && getMode() !== 'walk') { toast('Get out first, then call the chopper.', 4000); return true; }
      pl().spawn(M.L.entry.x, M.L.entry.z);
      M.stage = 'site';
      toast(`🚁 The agency chopper drops you at ${M.L.place}. Find the glowing devices. C fires the Stun Watch${jGadgets().length ? ', J uses your gadget' : ''}.`, 10000);
      refresh();
      return true;
    }
    if (name === AGENT_MENU.brief) { hideMenu(); if (M) toast(`🕵 ${M.L.code}: ${M.L.brief}`, 12000); return true; }
    if (name === AGENT_MENU.quit) { hideMenu(); quit(); return true; }
    return false;
  }

  // ---- E prompts --------------------------------------------------------------------------------------------------
  function nearestAction(px, pz) {
    let best = null;
    const offer = (d, label, go) => { if (!best || d < best.d) best = { d, label, go }; };
    const dB = Math.hypot(px - boardW.x, pz - boardW.z);
    if (dB < 3.2) offer(dB, '🕵 Press E — the Secret Agent mission board', openBoard);
    if (M && M.stage === 'gadget') {
      const p = pedestals.find((q) => q.id === M.L.gadget);
      const d = Math.hypot(px - p.wx, pz - p.wz);
      if (d < 2.2) offer(d, `${GADGETS[p.id].emoji} Press E — take the ${GADGETS[p.id].name}`, () => {
        if (!save.gadgets.includes(p.id)) save.gadgets.push(p.id);
        persist();
        M.stage = 'go';
        if (p.id !== 'stunwatch') sel = Math.max(0, jGadgets().indexOf(p.id));
        const g = GADGETS[p.id];
        toast(`${g.emoji} Got the ${g.name}! ${g.desc} (${p.id === 'stunwatch' ? 'press C' : 'press J; Shift+J picks another gadget'}). Now use the board's 🚁 Agency drop.`, 12000);
        refresh();
      });
    }
    if (M && M.devices) {
      for (const dv of M.devices) {
        if (dv.got) continue;
        const d = Math.hypot(px - dv.x, pz - dv.z);
        if (d >= 2.4) continue;
        const locked = dv.vault && M.lasers.length && eff.emp <= 0 && M.boss && M.boss.awake;
        offer(d, locked ? `🔒 ${dv.name}: the vault is locked. Flip the EMP Coin (J) or put Count Glitch to sleep` : `💼 Press E — grab the ${dv.name}`, () => {
          if (locked) { toast('🔒 The vault is locked. Flip the EMP Coin (J) or put Count Glitch to sleep first.', 5000); return; }
          grab(dv);
        });
      }
    }
    return best;
  }

  function grab(dv) {
    dv.got = true;
    siteGroup.remove(dv.prop);
    const left = M.devices.filter((x) => !x.got).length;
    if (M.stage !== 'site') M.stage = 'site';
    toast(`💼 Got the ${dv.name}! ${left ? `${left} more to find.` : (bossLeft() ? `Now arrest ${M.L.boss.name}!` : '')}`, 5000);
    checkWin();
    refresh();
  }

  const bossLeft = () => M && M.boss && !M.boss.done;
  function checkWin() {
    if (!M) return;
    if (M.devices.every((d) => d.got) && !bossLeft()) finish();
  }

  // ---- gadgets -----------------------------------------------------------------------------------------------------
  function stun() {
    if (!M || !M.baddies) return false;
    if (!save.gadgets.includes('stunwatch')) { toast('You need the ⌚ Stun Watch from the Gadget Lab.', 4000); return true; }
    if (eff.cool > 0) return true;
    const p = playerXZ();
    const list = M.baddies.map((b) => ({ b, x: b.body.group.position.x, z: b.body.group.position.z, awake: b.awake }));
    const hit = pickStunTarget(list, p.x, p.z, camYaw(), GADGETS.stunwatch.range);
    eff.cool = GADGETS.stunwatch.cool;
    const from = new THREE.Vector3(p.x, pl().group.position.y + 1.3, p.z);
    const fwd = camYaw();
    const to = hit ? new THREE.Vector3(hit.x, hit.b.body.group.position.y + 1.1, hit.z)
      : new THREE.Vector3(p.x - Math.sin(fwd) * 12, from.y, p.z - Math.cos(fwd) * 12);
    const dart = new THREE.Mesh(CYL(0.03, 0.03, 0.5, 6), glowMat(0x3de0ff));
    scene.add(dart);
    fx.darts.push({ mesh: dart, from, to, t: 0, hit: hit ? hit.b : null });
    if (!hit) toast('⌚ Missed! Face a bad guy (closer than 18 m) and press C.', 2500);
    return true;
  }

  function sleepy(b) {
    if (!b.awake) return;
    b.darts--;
    if (b.darts > 0) {
      toast(`⌚ Hit! ${b.boss.name} yawns… ${b.darts} more dart${b.darts > 1 ? 's' : ''}!`, 3500);
      b.state = 'chase'; b.alert = 1;
      return;
    }
    b.awake = false; b.state = 'asleep'; b.sleepT = 0;
    b.cone.visible = false;
    const z = wordSprite('💤 zzz', '#cfe3ff'); z.position.y = 1.0; b.body.group.add(z); b.mark = z;
    if (b.boss) toast(`💤 ${b.boss.name} is fast asleep! The agency's officers are on their way.`, 6000);
  }

  function useGadget(cycle) {
    if (!M || !M.baddies) return false;
    const list = jGadgets();
    if (!list.length) { toast('Your only gadget so far is the ⌚ Stun Watch (C). Later levels give you more.', 4500); return true; }
    if (cycle) {
      sel = (sel + 1) % list.length;
      const g = GADGETS[list[sel]];
      toast(`J is now: ${g.emoji} ${g.name} (${M.uses[list[sel]] ?? '∞'} left)`, 3000);
      refresh();
      return true;
    }
    const id = list[sel % list.length], g = GADGETS[id];
    if (M.uses[id] != null && M.uses[id] <= 0) { toast(`${g.emoji} ${g.name} is used up for this mission. Shift+J picks another.`, 4000); return true; }
    if (M.uses[id] != null) M.uses[id]--;
    const p = playerXZ(), py = pl().group.position.y;
    if (id === 'smokepen') {
      eff.smoke = g.secs; eff.smokeAt = { x: p.x, z: p.z };
      for (let k = 0; k < 9; k++) {
        const a = k * 0.7, r = k ? 1.5 + (k % 3) * 1.3 : 0;
        const m = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), new THREE.MeshLambertMaterial({ color: 0xb4b8be, transparent: true, opacity: 0.6, depthWrite: false }));
        m.position.set(p.x + Math.cos(a) * r, py + 1 + (k % 2) * 0.8, p.z + Math.sin(a) * r);
        scene.add(m); fx.smoke.push({ mesh: m, t: 0, life: g.secs });
      }
      for (const b of M.baddies) if (b.state === 'chase') { b.state = 'search'; b.alert = 0.3; b.searchT = 3; }
      toast(`🖊 POOF! Smoke! Bad guys lose you for ${g.secs} s. Sneak away!`, 3500);
    } else if (id === 'chameleon') {
      eff.cloak = g.secs;
      toast(`🧥 Chameleon Jacket on: almost invisible for ${g.secs} s. Don't bump into anyone!`, 3500);
    } else if (id === 'jetsneakers') {
      eff.boots = g.secs; pl().speedMul = g.speed;
      toast(`👟 Jet Sneakers! Run (Shift) super fast for ${g.secs} s!`, 3000);
    } else if (id === 'emp') {
      eff.emp = g.secs;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 8, 48), glowMat(0x6ad8ff, 0.8));
      ring.rotation.x = Math.PI / 2; ring.position.set(p.x, py + 0.6, p.z); scene.add(ring);
      fx.rings.push({ mesh: ring, t: 0 });
      let n = 0;
      for (const b of M.baddies) {
        const d = Math.hypot(b.body.group.position.x - p.x, b.body.group.position.z - p.z);
        if (b.awake && d < g.stunR && !b.boss) { b.darts = 1; sleepy(b); n++; }
      }
      toast(`🪙 EMP! Cameras and laser fences are off for ${g.secs} s${n ? `, and ${n} bad guy${n > 1 ? 's' : ''} fell asleep` : ''}!`, 4500);
    }
    refresh();
    return true;
  }

  // ---- caught, alarms --------------------------------------------------------------------------------------------
  function caught(by) {
    M.caught++;
    const left = M.L.strikes - M.caught;
    for (const b of M.baddies) if (b.awake) { b.state = 'patrol'; b.alert = 0; }
    if (left <= 0) { fail('The Glitch Gang caught you three times.'); return; }
    pl().spawn(M.L.entry.x, M.L.entry.z);
    toast(`🫳 CAUGHT by ${by.boss ? by.boss.name : 'a Glitch Gang guard'}! They marched you out of the site. ${left} more and the mission is off.`, 6000);
    refresh();
  }

  function alarm(why) {
    if (M.alarmT > 0) return;
    M.alarmT = 8;
    const p = playerXZ();
    for (const b of M.baddies) {
      if (!b.awake || (b.boss && b.boss.runs)) continue;
      if (Math.hypot(b.body.group.position.x - p.x, b.body.group.position.z - p.z) < 60) { b.state = 'chase'; b.alert = 1; }
    }
    toast(`🚨 ALARM! ${why} The whole gang is coming. Hide, smoke, or stun them!`, 5000);
  }

  // ---- every frame -----------------------------------------------------------------------------------------------
  const _v = new THREE.Vector3();
  function update(dt) {
    t += dt;
    for (const p of pedestals) {
      p.model.rotation.y += dt * 0.8;
      const have = save.gadgets.includes(p.id), wanted = M && M.stage === 'gadget' && M.L.gadget === p.id;
      p.ring.material.color.setHex(wanted ? 0xf2c12e : (have ? 0x54e08a : 0x3de0ff));
      p.ring.scale.setScalar(wanted ? 1 + Math.sin(t * 5) * 0.08 : 1);
    }
    if (eff.cool > 0) eff.cool -= dt;
    // darts in flight
    for (let i = fx.darts.length - 1; i >= 0; i--) {
      const d = fx.darts[i]; d.t += dt / 0.14;
      _v.lerpVectors(d.from, d.to, Math.min(1, d.t));
      d.mesh.position.copy(_v); d.mesh.lookAt(d.to); d.mesh.rotateX(Math.PI / 2);
      if (d.t >= 1) { scene.remove(d.mesh); fx.darts.splice(i, 1); if (d.hit && M) sleepy(d.hit); }
    }
    for (let i = fx.smoke.length - 1; i >= 0; i--) {
      const s = fx.smoke[i]; s.t += dt;
      s.mesh.scale.setScalar(1 + s.t * 0.25); s.mesh.material.opacity = 0.6 * Math.max(0, 1 - s.t / s.life);
      if (s.t >= s.life) { scene.remove(s.mesh); s.mesh.material.dispose(); fx.smoke.splice(i, 1); }
    }
    for (let i = fx.rings.length - 1; i >= 0; i--) {
      const r = fx.rings[i]; r.t += dt; r.mesh.scale.setScalar(1 + r.t * 40); r.mesh.material.opacity = Math.max(0, 0.8 - r.t);
      if (r.t > 0.8) { scene.remove(r.mesh); fx.rings.splice(i, 1); }
    }
    if (eff.smoke > 0) eff.smoke -= dt;
    if (eff.cloak > 0) eff.cloak -= dt;
    if (eff.emp > 0) eff.emp -= dt;
    if (eff.boots > 0) { eff.boots -= dt; if (eff.boots <= 0) pl().speedMul = 1; }
    if (!M || !M.baddies) return;
    if (M.alarmT > 0) M.alarmT -= dt;
    const p = playerXZ();
    const S = M.L.site;
    const near = Math.hypot(p.x - S.x, p.z - S.z) < 220;
    if (M.stage === 'go' && Math.hypot(p.x - S.x, p.z - S.z) < M.L.r + 30) { M.stage = 'site'; toast(`🕵 You're at ${M.L.place}. Find the glowing devices, and stay out of the green cones!`, 7000); }
    for (const dv of M.devices) if (!dv.got) { dv.prop.userData.beam.material.opacity = 0.12 + 0.08 * Math.sin(t * 3); dv.prop.rotation.y += dt * 0.3; }
    if (!near) { bannerT += dt; if (bannerT > 0.25) { bannerT = 0; refresh(); } return; }
    const walking = !getMode || getMode() === 'walk';
    const inSmoke = eff.smoke > 0 && eff.smokeAt && Math.hypot(p.x - eff.smokeAt.x, p.z - eff.smokeAt.z) < GADGETS.smokepen.r;
    const cloak = eff.cloak > 0;
    const L = M.L;

    for (const b of M.baddies) {
      const pos = b.body.group.position;
      if (!b.awake) {
        b.sleepT += dt;
        b.body.body.rotation.set(-Math.PI / 2 * Math.min(1, b.sleepT * 3), b.body.facing, 0, 'YXZ');
        if (b.sleepT > 2.2 && b.state === 'asleep') {
          b.state = 'arrested'; M.arrested++;
          if (b.mark) b.body.group.remove(b.mark);
          b.mark = wordSprite('🚓 ARRESTED', '#ffd98a', 3.2); b.mark.position.y = 1.0; b.body.group.add(b.mark);
          if (b.boss) { b.done = true; checkWin(); if (!M) return; }
        }
        if (b.sleepT > 5 && b.body.group.visible) b.body.group.visible = false;   // the officers took them away
        continue;
      }
      // what this one sees
      const yaw = b.body.facing;
      let see = walking && !inSmoke && sees(pos.x, pos.z, yaw, p.x, p.z, L.view, L.half, L.notice, cloak);
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (b.boss && b.boss.runs) {
        // Fast Freddie runs for it when he sees you, then gets puffed out
        if (b.tired > 0) { b.tired -= dt; b.body.updateWalk(dt, 0, 0, false, false); }
        else if ((see || b.state === 'flee') && d < 30) {
          if (b.state !== 'flee') { b.state = 'flee'; toast(`🏃 ${b.boss.name} is running! Jet Sneakers (J) and catch him!`, 4000); }
          let ax = pos.x - p.x, az = pos.z - p.z;
          const hx = S.x - pos.x, hz = S.z - pos.z, hd = Math.hypot(hx, hz);
          if (hd > L.r * 1.6) { ax += hx / hd * d * 1.2; az += hz / hd * d * 1.2; }     // keeps to the site
          const l = Math.hypot(ax, az) || 1;
          b.body.updateWalk(dt, ax / l * 0.92, az / l * 0.92, false, true);
          b.stamina -= dt;
          if (b.stamina <= 0) { b.tired = 3.5; b.stamina = 5; b.state = 'patrol'; toast(`😮‍💨 ${b.boss.name} is out of breath — quick, stun him (C)!`, 3500); }
        } else { b.state = 'patrol'; b.stamina = Math.min(5, b.stamina + dt); patrolStep(b, dt); }
        b.cone.position.set(pos.x, pos.y + 0.45, pos.z); b.cone.rotation.y = b.body.facing;
        continue;
      }
      b.alert = Math.max(0, Math.min(1, b.alert + (see ? dt * (d < 8 ? 2.4 : 1.4) : -dt * 0.5)));
      if (b.state !== 'chase' && b.alert >= 1) {
        b.state = 'chase';
        if (b.mark) b.body.group.remove(b.mark);
        b.mark = wordSprite('❗', '#ff5a4a', 1.4); b.mark.position.y = 3.2; b.body.group.add(b.mark); b.markT = 1.5;
      }
      if (b.markT > 0) { b.markT -= dt; if (b.markT <= 0 && b.mark) { b.body.group.remove(b.mark); b.mark = null; } }
      if (b.state === 'chase') {
        if (inSmoke || (cloak && d > L.notice) || d > 45 || !walking) { b.state = 'search'; b.searchT = 3; b.alert = 0.4; }
        else {
          const l = d || 1;
          b.body.updateWalk(dt, (p.x - pos.x) / l * L.speed, (p.z - pos.z) / l * L.speed, false, true);
          if (d < 1.25) { caught(b); if (!M) return; }
        }
      } else if (b.state === 'search') {
        b.searchT -= dt;
        b.body.facing += dt * 1.6; b.body.body.rotation.y = b.body.facing;
        b.body.updateWalk(dt, 0, 0, false, false);
        if (b.searchT <= 0) b.state = 'patrol';
      } else patrolStep(b, dt);
      // the cone follows, green → amber → red
      b.cone.position.set(pos.x, pos.y + 0.45, pos.z); b.cone.rotation.y = b.body.facing;
      const heat = b.state === 'chase' ? 1 : b.alert;
      b.cone.material.color.setRGB(0.33 + 0.62 * heat, 0.88 - 0.55 * heat, 0.54 - 0.44 * heat);
      b.cone.scale.setScalar(cloak ? 0.3 : 1);
    }
    // cameras sweep; seen for a moment = alarm
    for (const c of M.cams) {
      c.yaw = c.face + Math.sin(t * 0.5 + c.dx) * c.sweep;
      c.prop.userData.head.rotation.y = c.yaw;
      c.cone.rotation.y = c.yaw;
      const off = eff.emp > 0;
      c.cone.visible = !off;
      c.prop.userData.led.material.color.setHex(off ? 0x333333 : (Math.sin(t * 6) > 0 ? 0xff3b30 : 0x661410));
      if (off || !walking || inSmoke) { c.seen = 0; continue; }
      if (sees(c.x, c.z, c.yaw, p.x, p.z, c.range, 0.42, 0, cloak)) { c.seen += dt; if (c.seen > 0.9) { c.seen = 0; alarm('A camera saw you.'); } }
      else c.seen = Math.max(0, c.seen - dt);
    }
    // laser fences blink on and off; crossing a lit one sets off the alarm
    for (const ring of M.lasers) {
      const on = eff.emp <= 0 && Math.sin(t * 1.2 + ring.phase) > -0.35;
      ring.beams.visible = on;
      if (!on || !walking) continue;
      for (const s of ring.segs) if (segDist(p.x, p.z, s.ax, s.az, s.bx, s.bz) < 0.35) { alarm('You tripped a laser fence.'); break; }
    }
    bannerT += dt;
    if (bannerT > 0.2) { bannerT = 0; refresh(); }
  }

  function patrolStep(b, dt) {
    const pos = b.body.group.position;
    const tgt = b.pts[b.pi % b.pts.length];
    const dx = tgt.x - pos.x, dz = tgt.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.8) {
      b.wait -= dt;
      b.body.facing += Math.sin(t * 0.9 + b.pause) * dt * 0.8; b.body.body.rotation.y = b.body.facing;
      b.body.updateWalk(dt, 0, 0, false, false);
      if (b.wait <= 0) { b.pi++; b.wait = b.pause; }
    } else {
      const k = b.state === 'patrol' && b.alert > 0.5 ? 0 : 0.5;     // stops to look when it half-sees you
      b.body.updateWalk(dt, dx / d * k, dz / d * k, false, false);
      if (b.alert > 0.5) { const want = Math.atan2(playerXZ().x - pos.x, playerXZ().z - pos.z); b.body.facing += (want - b.body.facing) * Math.min(1, dt * 3); b.body.body.rotation.y = b.body.facing; }
    }
  }

  // ---- the banner at the top of the screen -----------------------------------------------------------------------
  function refresh() {
    if (!M) { setJob(null); return; }
    const L = M.L, p = playerXZ();
    let tx, tz, what;
    if (M.stage === 'gadget') {
      const ped = pedestals.find((q) => q.id === L.gadget);
      tx = ped.wx; tz = ped.wz; what = `Take the ${GADGETS[L.gadget].emoji} ${GADGETS[L.gadget].name} in the Gadget Lab`;
    } else {
      const left = M.devices.filter((d) => !d.got);
      let tgt = null, bd = Infinity;
      for (const d of left) { const dd = Math.hypot(d.x - p.x, d.z - p.z); if (dd < bd) { bd = dd; tgt = d; } }
      if (!tgt && bossLeft()) { const bp = M.boss.body.group.position; tgt = { x: bp.x, z: bp.z }; }
      if (!tgt) tgt = L.site;
      tx = tgt.x; tz = tgt.z;
      what = M.stage === 'go' ? `Get to ${L.place} (board: 🚁 Agency drop)` : `Devices ${M.devices.length - left.length}/${M.devices.length}`;
    }
    const dist = Math.hypot(tx - p.x, tz - p.z);
    const distText = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    const arrow = trackerArrow ? trackerArrow(p.x, p.z, camYaw(), tx, tz) : '↑';
    const awake = M.baddies.filter((b) => !b.boss).length;
    const strikes = `${'✖'.repeat(M.caught)}${'○'.repeat(Math.max(0, L.strikes - M.caught))}`;
    const js = jGadgets();
    const jId = js.length ? js[sel % js.length] : null;
    const timers = [eff.smoke > 0 && `🖊 ${Math.ceil(eff.smoke)}s`, eff.cloak > 0 && `🧥 ${Math.ceil(eff.cloak)}s`, eff.boots > 0 && `👟 ${Math.ceil(eff.boots)}s`, eff.emp > 0 && `🪙 ${Math.ceil(eff.emp)}s`].filter(Boolean).join(' ');
    let html = `<div style="font-size:11px;letter-spacing:1px;color:#8fd8ff">SECRET AGENT · LEVEL ${L.n} of ${LEVELS.length}</div>` +
      `🕵 <b>${L.code}</b> · ${what} &nbsp;<span style="color:#3de0ff;font-size:18px;">${arrow}</span> ${distText}` +
      ` &nbsp;<span style="color:${M.caught >= L.strikes - 1 ? '#ff6b5e' : '#f2c12e'}">${strikes} caught</span> &nbsp;+${L.reward}🪙`;
    if (M.stage === 'site' || M.stage === 'go') {
      html += `<div style="font-size:11.5px;opacity:.85;margin-top:2px">🚓 arrested ${M.arrested}/${awake + (M.boss ? 1 : 0)}` +
        (M.boss ? ` · boss: ${M.boss.boss.name} ${M.boss.done ? '✅' : (M.boss.awake ? '' : '💤')}` : '') +
        ` · <b>C</b> ⌚ stun dart` + (jId ? ` · <b>J</b> ${GADGETS[jId].emoji} ${GADGETS[jId].name} ×${M.uses[jId] ?? '∞'}${js.length > 1 ? ' (Shift+J switch)' : ''}` : '') +
        (timers ? ` · ${timers}` : '') + `</div>`;
    }
    setJob({ html, danger: M.baddies.some((b) => b.state === 'chase') });
  }

  return {
    lab: { x: LX, z: LZ, w: LW, d: LD, board: boardW },
    places: [{ name: 'Gadget Lab (Shadow Key)', x: LX, z: LZ + LD / 2 + 4, kind: 'secret' }],
    active: () => !!M,
    onSite: () => !!(M && M.stage === 'site'),
    nearestAction, pick, update, stun, useGadget, quit, abort: quit, refresh, openBoard,
    // for a phone missions list: every level, whether it is open / done, its stars, pay and special train
    status: () => {
      const open = unlockedLevels(save.done);
      return LEVELS.map((L) => ({ level: L.n, code: L.code, place: L.place, gadget: GADGETS[L.gadget].name, reward: L.reward,
        train: L.train ? AGENT_TRAINS[L.train] : null, open: open.includes(L.n), done: save.done.includes(L.n), stars: save.stars[L.n] || 0,
        active: !!(M && M.L.n === L.n) }));
    },
    // test hooks
    get mission() { return M; }, get save() { return save; }, start, grab: (i) => M && M.devices[i] && grab(M.devices[i]),
    sleepAll: () => { if (M) for (const b of M.baddies) { b.darts = 1; sleepy(b); } },
    reset: () => { save = { done: [], stars: {}, gadgets: [] }; persist(); drawBoard(); },
  };
}
