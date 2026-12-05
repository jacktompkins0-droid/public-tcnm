// alaska-boards.js — departure boards on the Alaska Railroad's platforms.
//
// A lit screen on two steel posts, under a little hood, at every station where a train of the timetable starts
// or stops: the next departures of the whole railroad (alaskaops.js forecast(): the same railway that runs while
// you are away, so what the board says is what happens), the ones from this station picked out in yellow, and the
// minutes to go. The screens are drawn again every few seconds while you are near one, and never when you are not.
//
// buildAlaskaBoards(env, ops) -> { group, update(dt, viewer), boards, sites, refresh() }
//   env: alaska-boot.js's benv (tracks.at for where the stations are, addBlocker)
import * as THREE from 'three';
import { mergeParts } from './util.js';

// where each board stands: station id (tracks.at), metres along the line from the station's middle, metres out
// from the track on the platform's side (side: which side; default the station's own), the platform's height over
// the rail, and the name of the station as the timetable calls it
export const BOARD_SPOTS = [
  { id: 'anchorage', al: 25.9, out: 8.2, top: 0.3, name: 'Anchorage', title: 'ANCHORAGE' },
  { id: 'fairbanks', al: 18.7, out: 8.0, top: 0.3, name: 'Fairbanks', title: 'FAIRBANKS' },
  { id: 'seward', al: 22, out: 7.6, top: 0.3, side: -1, name: 'Seward', title: 'SEWARD' },
  { id: 'talkeetna', al: 21, out: 7.6, top: 0.3, name: 'Talkeetna', title: 'TALKEETNA' },
  { id: 'denali', al: 24, out: 6.8, top: 0.3, name: 'Denali Park', title: 'DENALI PARK' },
  { id: 'whittier', al: 14, out: 6.6, top: 0.3, name: 'Whittier', title: 'WHITTIER' },
  { id: 'shipcreek', al: 18, out: 6.6, top: 0.3, name: 'Anchorage (Ship Creek)', title: 'SHIP CREEK' },
];

const POST = 0x3a3e44, HOOD = 0x1f3a66;
const FRAME_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 });
const W = 2.4, H = 1.35, Y0 = 1.55;            // the screen: width, height, its bottom over the platform
const PX = 512, PY = 288;

const mmss = (s) => (s < 60 ? 'now' : Math.round(s / 60) + ' min');
// the name a station's timetable rows use, short enough for the board
const shortName = (n) => n.replace('Anchorage (Ship Creek)', 'Ship Creek').replace(' (coal loadout)', '').replace(' (power plant)', '');

function drawBoard(g, spot, rows, clockText) {
  g.fillStyle = '#07121f'; g.fillRect(0, 0, PX, PY);
  g.fillStyle = '#1f3a66'; g.fillRect(0, 0, PX, 46);
  g.fillStyle = '#f6c21c'; g.font = 'bold 26px sans-serif'; g.textBaseline = 'middle';
  g.fillText('ALASKA RAILROAD', 14, 24);
  g.textAlign = 'right'; g.fillStyle = '#e9eef5'; g.font = 'bold 22px sans-serif'; g.fillText(spot.title, PX - 14, 24); g.textAlign = 'left';
  g.fillStyle = '#8fa3bd'; g.font = '17px sans-serif';
  g.fillText('TRAIN', 14, 64); g.fillText('FROM', 228, 64); g.fillText('TO', 336, 64); g.textAlign = 'right'; g.fillText('DEPARTS', PX - 14, 64); g.textAlign = 'left';
  g.fillStyle = '#26364d'; g.fillRect(10, 76, PX - 20, 2);
  const list = rows.slice(0, 7);
  if (!list.length) { g.fillStyle = '#e9eef5'; g.font = '20px sans-serif'; g.fillText('No departures in the next hour', 14, 110); }
  list.forEach((r, i) => {
    const y = 98 + i * 28, mine = r.from === spot.name;
    g.fillStyle = mine ? '#f6c21c' : '#dfe6ef'; g.font = (mine ? 'bold ' : '') + '19px sans-serif';
    g.fillText(r.train.replace(/^ARR /, ''), 14, y, 206);
    g.fillText(shortName(r.from), 228, y, 102); g.fillText(shortName(r.to), 336, y, 100);
    g.textAlign = 'right'; g.fillText(mmss(r.inSec), PX - 14, y); g.textAlign = 'left';
  });
  g.fillStyle = '#8fa3bd'; g.font = '15px sans-serif'; g.fillText(clockText, 14, PY - 14);
}

export function buildAlaskaBoards(env, ops) {
  const group = new THREE.Group();
  group.name = 'alaska-boards';
  (env.parent || env.scene).add(group);
  const at = env.tracks.at, boards = [], sites = [];
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  for (const spot of BOARD_SPOTS) {
    const a = at[spot.id];
    if (!a) continue;
    const side = spot.side || a.side || 1, T = a.table, s = Math.max(1, Math.min(T.L - 1, a.s + spot.al));
    T.posAt(s, _p); T.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l, nx = tz * side, nz = -tx * side;
    const x = _p.x + nx * spot.out, z = _p.z + nz * spot.out, y = _p.y + spot.top;
    // the board stands along the track, its screens facing up and down the platform
    const yaw = Math.atan2(tx, tz);
    const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = yaw; group.add(root);
    const parts = [];
    const post = (dx) => { const c = new THREE.CylinderGeometry(0.06, 0.07, Y0 + H + 0.25, 12); parts.push({ geo: c, color: POST, x: dx, y: (Y0 + H + 0.25) / 2 }); };
    // in the board's own frame z runs along the track: the two screens face up and down the platform
    post(-W / 2 + 0.12); post(W / 2 - 0.12);
    for (const dx of [-W / 2 + 0.12, W / 2 - 0.12]) parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 0.08, 12), color: 0x55595f, x: dx, y: 0.04 });
    parts.push({ geo: new THREE.BoxGeometry(W + 0.14, H + 0.14, 0.16), color: 0x15181c, y: Y0 + H / 2 });
    parts.push({ geo: new THREE.BoxGeometry(W + 0.34, 0.08, 0.5), color: HOOD, y: Y0 + H + 0.13 });
    parts.push({ geo: new THREE.BoxGeometry(W + 0.34, 0.16, 0.06), color: HOOD, y: Y0 + H + 0.05, z: 0.24 });
    parts.push({ geo: new THREE.BoxGeometry(W + 0.34, 0.16, 0.06), color: HOOD, y: Y0 + H + 0.05, z: -0.24 });
    const frame = new THREE.Mesh(mergeParts(parts), FRAME_MAT); frame.castShadow = true; frame.receiveShadow = true;
    root.add(frame);
    const cv = document.createElement('canvas'); cv.width = PX; cv.height = PY;
    const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    for (const face of [1, -1]) {
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      scr.position.set(0, Y0 + H / 2, face * 0.085); scr.rotation.y = face > 0 ? 0 : Math.PI;
      root.add(scr);
    }
    if (env.addBlocker) env.addBlocker(x, z, yaw, W / 2 + 0.1, 0.25, y + Y0 + H + 0.3);
    sites.push({ x, z, r: 4 });
    boards.push({ spot, x, y, z, g, tex, root, next: 0 });
  }

  let t = 0;
  const clockText = () => {
    const now = ops ? ops.now : 0, h = Math.floor(now / 3600) % 24, m = Math.floor(now / 60) % 60;
    return `Railroad time ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}  ·  a train leaves when the line ahead is clear`;
  };
  function refresh(b) {
    let rows = [];
    try { rows = ops ? ops.forecast(3600) : []; } catch (e) { rows = []; }
    // this station's own departures first, then the rest of the railroad, each soonest first
    const mine = rows.filter((r) => r.from === b.spot.name), rest = rows.filter((r) => r.from !== b.spot.name);
    drawBoard(b.g, b.spot, [...mine.slice(0, 4), ...rest].slice(0, 7).sort((p, q) => p.inSec - q.inSec), clockText());
    b.tex.needsUpdate = true;
  }
  for (const b of boards) refresh(b);
  return {
    group, boards, sites,
    refresh: () => { for (const b of boards) refresh(b); },
    update(dt, viewer) {
      t += dt || 0;
      for (const b of boards) {
        const d2 = (b.x - viewer.x) ** 2 + (b.z - viewer.z) ** 2, near = d2 < 400 * 400;
        if (b.root.visible !== near) b.root.visible = near;
        if (near && d2 < 150 * 150 && t >= b.next) { b.next = t + 5; refresh(b); }
      }
    },
  };
}
