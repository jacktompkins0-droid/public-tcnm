// dev/ny/audit.mjs — the places a player sees in New York, by day and at night. Steps for shoot.mjs.
//   node dev/ny/shoot.mjs --steps dev/ny/audit.mjs --out <dir> [--only name1,name2]   (--only is read here)
// A view is [name, [walk to x, z], [camera x, y, z, look-at x, y, z, field of view]], all in local metres.
const V = (name, go, view, extra = '') => ({ name, js: `NYS.go(${go.join(',')}); ${extra} NYS.hud(false); NYS.view(${view.join(',')}); return NYS.info();` });
export const VIEWS = [
  ['penn-front', [-70, 40], [-74, 5.5, 66, -93, 8, 30, 68]],
  ['penn-portico', [-92, 20], [-89.6, 4.2, 15, -93.5, 6.5, 52, 70]],
  ['penn-hall', [-100, 35], [-97, 4.3, 38, -122, 7.5, 33, 78]],
  ['penn-vault', [-100, 35], [-99, 4.2, 52, -113, 15, 24, 75]],
  ['penn-platform', [-124, 30], [-123.6, 4.3, 13.5, -128.6, 3.7, 46, 72]],
  ['penn-west', [-140, 60], [-162, 6, 76, -134, 8, 34, 62]],
  ['times-square', [4, 48], [2, 4.2, 91.5, -4, 14, 40]],
  ['grand-central', [72, 60], [71.5, 3.9, 72, 92, 13, 45, 80]],
  ['gct-clock', [72, 48], [74, 14, 48, 89, 27, 48, 55]],
  ['gct-above', [72, 60], [70, 34, 104, 100, 14, 44, 60]],
  ['gct-east', [140, 40], [147, 5, 16, 133, 9, 52, 68]],
  ['harbour-statue', [176, 20], [178, 4.5, 30, 285, 30, 45, 60]],
  ['harbour-quay', [176, -10], [178.5, 5, 2, 173, 3.5, -62, 62]],
  ['cruise-terminal', [166, -40], [162.5, 4, -38, 172, 4.2, -64, 66]],
  ['pier', [186, 45], [184, 4.3, 45.6, 280, 22, 45, 66]],
  ['statue-close', [252, 45], [236, 9, 66, 285, 31, 45, 70]],
  ['statue-face', [252, 45], [246, 47, 45, 285, 47.5, 45, 50]],
  ['subway-elevated', [0, -130], [-34, 15.2, -134, 20, 13, -139]],
  ['subway-el-street', [-40, -132], [-52, 4, -133, 10, 9, -138, 70]],
  ['subway-el-stair', [10, -131], [28, 4, -128, 4, 9, -134, 70]],
  ['subway-underground', [0, 107], [-22, -2.2, 109.6, 20, -2.6, 112, 75]],
  ['subway-ramp', [140, 20], [137, 7, 44, 151, 1, -30, 65]],
  ['subway-portal', [140, 0], [146.4, 4.6, -2, 150.4, -2.5, 30, 62]],
  ['subway-cut', [140, -10], [150, 11, -24, 150, -2, 28, 58]],
  ['subway-cut-side', [140, 10], [145.4, 5, 20, 151.6, -1.5, 31, 64]],
  ['subway-cut-train', [140, 10], [150, 0.4, 2, 150, -1.6, 34, 62]],
  ['subway-ground', [-30, 250], [-64, 5, 255, -20, 3.5, 262, 65]],
  ['film-set', [-105, 100], [-92, 6, 108, -116, 6, 84]],
  ['street-park-av', [140, -60], [142, 3.8, -100, 146, 6, 20, 65]],
  ['street-125', [-60, -172], [-100, 3.9, -170.4, 60, 9, -178, 66]],
  ['street-42', [60, 107], [90, 3.8, 107, -60, 8, 113, 65]],
  ['street-8av', [-71, 0], [-71.5, 3.8, 6, -78, 7, -80, 65]],
  ['street-corner', [-70, 104], [-65.5, 4.4, 101.5, -84.5, 5.2, 108.5, 60]],
  ['west-side', [-205, 40], [-212, 4, 70, -196, 9, -60, 65]],
  ['park', [0, -40], [-40, 5, -20, 10, 4, -55]],
  ['airport-side', [20, 120], [-10, 9, 122, 80, 3, 150]],
];
// the stair down to an underground station, seen from the street (the station's own frame says where it is)
const ENTRANCE = `{ const st = TCNM.newYorkFx.allStops.find((s) => s.name === 'Times Square'), F = st.F, lt = st.def.lat || 6.8;
  const a = F.P(18.5, lt + 1.3), b = F.P(6, lt); NYS.go(a[0] - NYS.NY.x, a[1] - NYS.NY.z); NYS.hud(false);
  NYS.view(a[0] - NYS.NY.x, 4.2, a[1] - NYS.NY.z, b[0] - NYS.NY.x, 0, b[1] - NYS.NY.z, 62); return NYS.info(); }`;
const NIGHT = /penn-front|penn-hall|penn-platform|times|grand-central|gct-clock|harbour-statue|harbour-quay|pier|statue-close|subway-elevated|subway-underground|street-42|street-125|street-corner/;
const only = (() => { const i = process.argv.indexOf('--only'); return i < 0 ? null : process.argv[i + 1].split(','); })();
const want = (n) => !only || only.some((o) => n.startsWith(o));
export default [
  { js: `NYS.sky('day'); TCNM.weatherFx.holdDry(true);` },
  { name: want('top-city') ? 'top-city' : null, js: `NYS.go(0, 20, 60); NYS.hud(false); ${want('top-city') ? 'NYS.top(0, 34, 330);' : ''}` },
  ...(want('top-centre') ? [{ name: 'top-centre', js: `NYS.top(0, 20, 150);` }] : []),
  ...(want('aerial') ? [{ name: 'aerial', js: `NYS.view(-300, 230, 380, 30, 0, 10, 50); return NYS.info();` }] : []),
  ...VIEWS.filter(([n]) => want(n)).map(([n, go, view]) => V(n, go, view)),
  ...(want('subway-entrance') ? [{ name: 'subway-entrance', js: ENTRANCE }] : []),
  { js: `NYS.sky('night');` },
  ...VIEWS.filter(([n]) => NIGHT.test(n) && want(n)).map(([n, go, view]) => V(n + '-night', go, view)),
  ...(want('aerial') ? [{ name: 'aerial-night', js: `NYS.view(-300, 230, 380, 30, 0, 10, 50);` }] : []),
];
