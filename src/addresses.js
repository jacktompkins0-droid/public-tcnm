// addresses.js — every front door in the game that a parcel can come to (the owner, 9 Dec 2026: "all npcs can order
// amazon to their house or shop"). One plain list on globalThis, so any file can add to it without importing this one:
//   (globalThis.__tcnmAddresses ||= []).push({ id, kind: 'house' | 'shop', name, x, z, door: [x, z], out: [ox, oz], apts })
// id: the same every load; x, z: the middle of the building; door: the pavement just outside the door; out: the unit
// vector from the door toward the street; apts: an apartment block's number of flats (it orders for each).
// The River Shop app (amazon.js, amazonrules.js npcPlan) reads it; the vans park on the street in front of `door`.
export function addAddress(a) {
  const L = (globalThis.__tcnmAddresses ||= []);
  if (L.some((b) => b.id === a.id)) return null;           // (a building built twice: once is enough)
  L.push(a); return a;
}
export const addresses = () => globalThis.__tcnmAddresses || [];
// a building whose front (door) is its own +z, standing at x, z turned by yaw, halfL from its middle to the front wall
export function addressFacing(kind, name, x, z, yaw, halfL, idPre = kind) {
  const ox = Math.sin(yaw), oz = Math.cos(yaw), k = halfL + 1.2;
  return addAddress({ id: `${idPre}_${Math.round(x)}_${Math.round(z)}`, kind, name, x, z, door: [x + ox * k, z + oz * k], out: [ox, oz] });
}
