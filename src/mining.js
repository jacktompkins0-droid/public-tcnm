// mining.js — blocky ore nodes you can mine with a pickaxe (Block World event).
// Walk up with a pickaxe equipped, hold/press E to mine, get ores as inventory items.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const ORE_TYPES = [
  { id: 'coal', color: 0x2a2a2e, speck: 0x111114, item: 'coal', weight: 40 },
  { id: 'iron', color: 0x8a9098, speck: 0xc9cdd4, item: 'iron', weight: 30 },
  { id: 'gold', color: 0xb8860b, speck: 0xf2c12e, item: 'gold', weight: 18 },
  { id: 'diamond', color: 0x2a6a8a, speck: 0x3de0ff, item: 'diamond', weight: 8 },
  { id: 'emerald', color: 0x1a5a3a, speck: 0x2ecc71, item: 'emerald', weight: 4 },
];

// Ore clusters near existing mines / hills (in-world, walkable)
const ORE_SPOTS = [
  // Old mine area
  [-920, -500], [-940, -530], [-900, -480], [-961, -512.5], [-880, -520],
  // Gold mine hill
  [-680, 420], [-720, 440], [-700, 400], [-740, 410], [-660, 450],
  // Near big mine / desert edge
  [-780, 200], [-820, 180], [-760, 220],
  // Hill country rocky bits
  [100, 1000], [140, 1040], [80, 980],
  // Northwoods rocky
  [-200, -1150], [-150, -1100], [-250, -1200],
];

function oreMesh(type) {
  const parts = [
    { geo: B(1.4, 1.4, 1.4), color: type.color, y: 0.7 },
    { geo: B(0.35, 0.35, 0.35), color: type.speck, y: 1.1, x: 0.35, z: 0.3 },
    { geo: B(0.3, 0.3, 0.3), color: type.speck, y: 0.5, x: -0.4, z: -0.3 },
    { geo: B(0.28, 0.28, 0.28), color: type.speck, y: 0.9, x: -0.2, z: 0.45 },
  ];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function pickOreType(rng) {
  const total = ORE_TYPES.reduce((s, t) => s + t.weight, 0);
  let r = rng() * total;
  for (const t of ORE_TYPES) {
    r -= t.weight;
    if (r <= 0) return t;
  }
  return ORE_TYPES[0];
}

/**
 * @returns {{ update, nearestNode, tryMine, nodes }}
 */
export function buildMining(scene) {
  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  const nodes = [];
  const group = new THREE.Group();
  scene.add(group);

  ORE_SPOTS.forEach(([x, z], i) => {
    const type = pickOreType(rng);
    const mesh = oreMesh(type);
    const y = heightAt(x, z);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rng() * Math.PI * 2;
    group.add(mesh);
    addBlocker(x, z, 0, 0.9, 0.9, y + 1.5);
    nodes.push({
      x, z, y, type, mesh,
      hp: 1,
      maxHp: 1,
      respawn: 0,
      phase: i * 0.7,
    });
  });

  let t = 0;
  let mining = null; // { node, progress }

  return {
    nodes,
    nearestNode(px, pz, maxD = 4.5) {
      let best = null, bestD = maxD;
      for (const n of nodes) {
        if (n.respawn > 0) continue;
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d < bestD) { bestD = d; best = n; }
      }
      return best;
    },
    /**
     * Call each frame while player holds mine action near a node with pickaxe.
     * @returns {null|{item:string, name:string, emoji:string}} when a block is finished
     */
    tickMine(dt, node, hasDiamondPick) {
      if (!node || node.respawn > 0) { mining = null; return null; }
      if (!mining || mining.node !== node) {
        mining = { node, progress: 0 };
      }
      const speed = hasDiamondPick ? 1.6 : 1.0;
      mining.progress += dt * speed;
      // pulse while mining
      node.mesh.scale.setScalar(1 - 0.08 * Math.sin(t * 12));
      if (mining.progress >= 1.1) {
        const item = node.type.item;
        const emoji = item === 'diamond' || item === 'emerald' ? '💎' : (item === 'gold' ? '🟨' : (item === 'coal' ? '⬛' : '⬜'));
        // respawn later with maybe different ore
        node.respawn = 45 + rng() * 40;
        node.mesh.visible = false;
        mining = null;
        // roll new type for respawn
        node.type = pickOreType(rng);
        return { item, name: node.type.id, emoji };
      }
      return null;
    },
    cancelMine() { mining = null; },
    getMineProgress(node) {
      if (!mining || mining.node !== node) return 0;
      return Math.min(1, mining.progress / 1.1);
    },
    update(dt) {
      t += dt;
      for (const n of nodes) {
        if (n.respawn > 0) {
          n.respawn -= dt;
          if (n.respawn <= 0) {
            // rebuild mesh look for new type
            n.mesh.visible = false;
            group.remove(n.mesh);
            n.mesh = oreMesh(n.type);
            n.y = heightAt(n.x, n.z);
            n.mesh.position.set(n.x, n.y, n.z);
            group.add(n.mesh);
            n.mesh.visible = true;
            n.mesh.scale.setScalar(1);
          }
        } else {
          n.mesh.position.y = n.y + Math.abs(Math.sin(t * 1.5 + n.phase)) * 0.04;
        }
      }
    },
  };
}
