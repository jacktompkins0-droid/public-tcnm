// Red "OUT OF STOCK" tags on shop shelves. A shop thing whose material is still on a late ship (or whose shelf you
// emptied) gets a small red tag hanging over its place for as long as it is out; the tag goes when the goods are
// really back. main.js shows every shop thing near the player to see(); a pool of tags is moved to the ones that are out.
//   const tags = createStockTags({ scene, inStock })     inStock(item) -> true / false (supplyworks.js)
//   tags.begin(); tags.see(amenity, feetY); tags.end();  tags.out(item) -> true when it is out (asked every 2 s)
import * as THREE from 'three';

const POOL = 28, REACH = 15, ASK_MS = 2000;
let _mat = null;
function tagMat() {
  if (_mat) return _mat;
  const c = document.createElement('canvas'); c.width = 384; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d62a20'; g.beginPath(); g.roundRect(4, 4, 376, 120, 22); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.roundRect(12, 12, 360, 104, 16); g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 44px "Segoe UI", Verdana, sans-serif';
  g.fillText('OUT OF STOCK', 192, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  _mat = new THREE.SpriteMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false });
  return _mat;
}

export function createStockTags({ scene, inStock }) {
  const group = new THREE.Group(); group.name = 'stock-tags'; scene.add(group);
  const pool = [], known = new Map();
  let used = 0, count = 0;
  const tag = (i) => { while (pool.length <= i) { const s = new THREE.Sprite(tagMat()); s.scale.set(0.54, 0.18, 1); s.visible = false; s.renderOrder = 5; group.add(s); pool.push(s); } return pool[i]; };
  function out(item) {
    if (!item || !item.id) return false;
    const now = performance.now(); let k = known.get(item.id);
    if (!k || now - k.t > ASK_MS) { let o = false; try { o = !inStock(item); } catch (e) { o = false; } k = { t: now, out: o }; known.set(item.id, k); }
    return k.out;
  }
  return {
    out,
    begin() { used = 0; },
    // a: a shop amenity { x, z, y?, item }; feetY: the floor the player stands on (for shops that give no height)
    see(a, feetY, d) {
      if (used >= POOL || d > REACH || !out(a.item)) return;
      const s = tag(used++); s.position.set(a.x, (a.y != null ? a.y : feetY) + 1.78, a.z); s.visible = true;
    },
    end() { for (let i = used; i < pool.length; i++) pool[i].visible = false; count = used; },
    forget() { known.clear(); },
    state: () => ({ shown: count, known: known.size, out: [...known].filter(([, k]) => k.out).map(([id]) => id) }),
  };
}
