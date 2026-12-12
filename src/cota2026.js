// cota2026.js — what the 2026 United States Grand Prix map has at TX Speedway that the game did not (the owner, 9 Dec 2026:
// "more things around TX Speedway", with the 2026 race preview and its map). One place that builds them all and that cota.js
// asks for E prompts, updates and finished rides:
//   cota-circuitclub.js   THE CIRCUIT members' clubhouse at Turn 1 + its gondola from the paddock, Turn 1 cabanas, the hat bar
//   cota-supportplaza.js  SUPPORT SERIES PLAZA in the support paddock: meet & greets (F1 Academy, F3, F2, GT3, Le Mans)
//                         and the support series show cars
//   cotaland.js           COTALAND (roller coaster, swing tower), the Germania Amphitheater, the historic F1 car display
import { buildCircuitClub } from './cota-circuitclub.js';
import { buildSupportPlaza } from './cota-supportplaza.js';
import { buildCotaland } from './cotaland.js';

export function buildCota2026(root, o = {}) {
  const parts = [];
  const add = (name, f) => { try { const p = f(); if (p) parts.push(p); return p; } catch (e) { console.error('[TX Speedway 2026] ' + name + ' failed:', e); return null; } };
  const club = add('The Circuit', () => buildCircuitClub(root, o));
  const plaza = add('Support Series Plaza', () => buildSupportPlaza(root));
  const land = add('COTALAND', () => buildCotaland(root));
  return {
    club, plaza, land, parts,
    near: (px, pz) => parts.flatMap((p) => (p.near ? p.near(px, pz) : [])),
    update(dt, cam, hour) { for (const p of parts) if (p.update) p.update(dt, cam, hour); },
    // a ride that has reached its stop (main.js steps you off)
    // something to tell the player (the gondola's views, Kimi's meet & greet starting): main.js shows it
    takeNews() { for (const p of parts) { const n = p.takeNews && p.takeNews(); if (n) return n; } return null; },
    takeArrived(ride) { for (const p of parts) if (p.takeArrived && p.takeArrived(ride)) return true; return false; },
  };
}
