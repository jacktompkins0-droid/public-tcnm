// triangles and draw calls per frame (average of 12 frames; shadow maps are not all redrawn every frame)
const SPOTS = [['times-square', 4, 48], ['penn', -81, 40], ['grand-central', 115, 76], ['harbour', 176, 20], ['north-el', 0, -90], ['statue-island', 254, 45]];
export default [
  { name: 'tri', noshot: true, js: `
if (TCNM.newYorkFx && TCNM.newYorkFx.build) TCNM.newYorkFx.build();
const r = TCNM.renderer.info, root = TCNM.scene.getObjectByName('newyork');
const count = () => { const ar = r.autoReset; r.autoReset = false; r.reset(); for (let i = 0; i < 12; i++) TCNM.step(); const o = Math.round(r.render.triangles / 12000) + 'k tris, ' + Math.round(r.render.calls / 12) + ' calls'; r.autoReset = ar; return o; };
const out = {};
window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
for (const [n, x, z] of ${JSON.stringify(SPOTS)}) { NYS.go(x, z, 90); for (let i = 0; i < 40; i++) TCNM.step(); out[n] = count(); }
NYS.go(4, 48, 90); for (let i = 0; i < 40; i++) TCNM.step();
const par = root.parent; par.remove(root); out['times-square, New York taken out'] = count(); par.add(root);
window.__tcnmDt = 0;
return out;` },
];
