// dev/ny/audit.mjs — the places a player sees in New York, by day and at night. Steps for shoot.mjs.
const V = (name, go, view, extra = '') => ({ name, js: `NYS.go(${go.join(',')}); ${extra} NYS.hud(false); NYS.view(${view.join(',')}); return NYS.info();` });
export const VIEWS = [
  ['penn-front', [-81, 40], [-86, 5, 64, -85, 7, 20, 62]],
  ['penn-platform', [-105, 44], [-100, 5.2, 46, -112, 4, 14]],
  ['times-square', [4, 48], [4, 4.2, 96, -4, 14, 40]],
  ['grand-central', [115, 76], [108, 3.8, 81, 116, 13, 50, 78]],
  ['harbour-statue', [176, 20], [186, 5, 8, 250, 20, 40, 60]],
  ['harbour-quay', [176, -10], [176, 6, 20, 180, 5, -60]],
  ['subway-elevated', [0, -90], [22, 17, -84, -6, 13, -103]],
  ['subway-el-street', [-150, 60], [-128, 4, 70, -150, 9, 30]],
  ['subway-underground', [0, 115], [15, -8.0, 115.2, -10, -8.9, 117.5, 70]],
  ['subway-entrance', [0, 74], [10, 4.2, 80, -1, 2.5, 72]],
  ['film-set', [-50, 100], [-36, 6, 108, -62, 6, 82]],
  ['street-east', [150, 20], [150, 3.8, 40, 153, 8, -60]],
  ['street-north', [-60, -95], [-100, 3.8, -92, 60, 12, -98]],
  ['street-ramp-east', [150, 0], [140, 7, 24, 158, 2, -8]],
  ['airport-road', [20, 150], [0, 9, 150, 80, 3, 160]],
  ['park', [0, -40], [-40, 5, -20, 10, 4, -55]],
];
export default [
  { js: `NYS.sky('day'); TCNM.weatherFx.holdDry(true);` },
  { name: 'top-city', js: `NYS.go(0, 20, 60); NYS.hud(false); NYS.top(20, 20, 300);` },
  { name: 'top-centre', js: `NYS.top(0, 20, 150);` },
  { name: 'aerial', js: `NYS.view(-260, 190, 330, 30, 0, 10, 50); return NYS.info();` },
  ...VIEWS.map(([n, go, view]) => V(n, go, view)),
  { js: `NYS.sky('night');` },
  ...VIEWS.filter(([n]) => /penn-front|times|grand|harbour-statue|subway-elevated|subway-underground|street-east/.test(n)).map(([n, go, view]) => V(n + '-night', go, view)),
  { name: 'aerial-night', js: `NYS.view(-260, 190, 330, 30, 0, 10, 50);` },
];
