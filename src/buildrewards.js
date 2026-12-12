// buildrewards.js — BUILDING PRIZES (asked for on 12 Dec 2026): a new kind of event reward. Next to trains, hats,
// items and planes, a festival mission can now give a special building or a piece of building decor. Winning one does
// not drop it into the world: The Tool and Lumber crew builds it for you, free, on a lot you pick at the Design Center in the
// Houston Tool and Lumber (homedepot.js), exactly like a house you buy, and the 🏡 Home Builder app follows the build.
//
// A prize is one line in BUILDING_REWARDS:
//   { id, name, emoji, kind: 'house' | 'decor', design, eventId, blurb }
//     kind 'house'  design is a house design in gfx/house.js that is only offered to players who own the prize
//                   (its `exclusive` names the prize). The first: the New Year Sky House (New Year's Rail).
//     kind 'decor'  (for later events) a thing added to a house you already have; it names the extra it switches on.
// A mission gives one with buildingId / buildingName (events.js). Each prize is built once; if its build is ever
// removed the prize can be built again.
//
// Pure: no three.js, no DOM. Saved in localStorage 'tcnm_building_rewards' as a list of ids (in multiplayer SOLO_KEYS).
export const BUILDING_KEY = 'tcnm_building_rewards';

export const BUILDING_REWARDS = [
  {
    id: 'nyskyhouse', name: 'New Year Sky House', emoji: '🎆', kind: 'house', design: 'nyskyhouse', eventId: 'newyear',
    blurb: 'A futuristic two-storey house in pearl white, silver and gold: glass all round, glowing light lines, a glass sky dome on the roof and a fireworks launcher that puts on a show every night.',
  },
];
export const rewardById = (id) => BUILDING_REWARDS.find((r) => r.id === id) || null;

// the store of owned prizes; `ls` is anything with getItem / setItem (localStorage in the game, a map in tests)
export function createBuildingRewards(ls = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  let owned = new Set();
  try { const a = JSON.parse((ls && ls.getItem(BUILDING_KEY)) || '[]'); if (Array.isArray(a)) owned = new Set(a.filter((id) => rewardById(id))); } catch (e) { /* new */ }
  const save = () => { try { if (ls) ls.setItem(BUILDING_KEY, JSON.stringify([...owned])); } catch (e) { /* this visit only */ } };
  const listeners = [];
  return {
    has: (id) => owned.has(id),
    owned: () => [...owned],
    // true when it is new (so the game can say so once)
    grant(id) {
      if (!rewardById(id) || owned.has(id)) return false;
      owned.add(id); save();
      for (const f of listeners) try { f(id); } catch (e) { /* keep going */ }
      return true;
    },
    // a house design is offered when it is not exclusive, or when its prize is owned
    designOpen: (design) => !design || !design.exclusive || owned.has(design.exclusive),
    onGrant(f) { listeners.push(f); },
    reset() { owned.clear(); save(); },
  };
}

// shared, so the event code (main.js) and The Tool and Lumber read the same list
export const buildingRewards = createBuildingRewards();
if (typeof globalThis !== 'undefined') globalThis.__tcnmBuildingRewards = buildingRewards;
