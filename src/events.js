// events.js — auto seasonal special events (~10 days each).
// Each festival has many missions; finish a mission → train and/or accessory unlock.
// Completing all missions also unlocks the festival plane.
// First pack: Nova Futures Festival (futuristic), Summer Splash, Stars & Stripes.

// Shared fairgrounds near Bandera Junction (east of the station).
// World mesh is built in eventgrounds.js; coords used for visit missions.
export const EVENT_GROUNDS = { x: 1780, z: -220, r: 52, name: 'Event Fairgrounds' };

// month is 1–12. Ranges are inclusive. No year wrap in this pack.
// Mission types:
//   grounds     — visit the Bandera event fairgrounds (goal usually 1)
//   drive       — drive previous mission train for `goal` game-units
//   drive_event — drive ANY train from this event for `goal` units
//   drive_any   — drive ANY train (not only event) for `goal` units
//   stations    — visit `goal` unique stations (drive/ride)
//   station     — visit station named `stationName` once
//   coins       — earn `goal` coins (positive gains only)
//   jobs        — complete `goal` freight jobs
//   heli        — fly the helicopter `goal` distance
//   spy         — finish `goal` Shadow Key spy deliveries
//   mine        — mine `goal` ore blocks (needs pickaxe item)
//
// Rewards (any combination):
//   trainId / trainName     — permanent roster unlock
//   accessoryId / accessoryName — permanent Character hat style unlock
//   itemId / itemName       — permanent inventory item (hold while walking)

export const EVENTS = [
  {
    id: 'future',
    name: 'Nova Futures Festival',
    emoji: '🚀',
    // July 22 → Aug 1 (~10 days) — first event, futuristic
    start: { m: 7, d: 22 },
    end: { m: 8, d: 1 },
    desc: 'The future is on the rails! Finish missions at the fairgrounds near Bandera to unlock up to 10 special trains — and a Star Jet.',
    planeId: 'starjet',
    planeName: 'Star Jet',
    theme: 'future',
    missions: [
      {
        id: 'future-1', trainId: 'quantum', trainName: 'Quantum Express',
        type: 'grounds', goal: 1,
        goalText: 'Visit the Futures Fairgrounds near Bandera',
      },
      {
        id: 'future-2', trainId: 'photon', trainName: 'Photon Flyer',
        type: 'drive', goal: 400,
        goalText: 'Drive the Quantum Express about 1 mile',
      },
      {
        id: 'future-3', trainId: 'neonrail', trainName: 'Neon Nightliner',
        type: 'stations', goal: 3,
        goalText: 'Stop at 3 different stations',
      },
      {
        id: 'future-4', trainId: 'creditx', trainName: 'Credit Express',
        type: 'coins', goal: 40,
        goalText: 'Earn 40 coins during the festival',
      },
      {
        id: 'future-5', trainId: 'capsule', trainName: 'Cargo Capsule',
        type: 'jobs', goal: 1,
        goalText: 'Finish 1 freight job',
      },
      {
        id: 'future-6', trainId: 'warprail', trainName: 'Warp Rail',
        type: 'drive_event', goal: 900,
        goalText: 'Drive any Futures train about 2 miles',
      },
      {
        id: 'future-7', trainId: 'junctionh', trainName: 'Junction Hopper',
        type: 'station', stationName: 'Bandera Junction', goal: 1,
        goalText: 'Arrive at Bandera Junction by train',
      },
      {
        id: 'future-8', trainId: 'summitstar', trainName: 'Summit Star',
        type: 'station', stationName: 'Eagle Pass Summit', goal: 1,
        goalText: 'Ride a train to Eagle Pass Summit',
      },
      {
        id: 'future-9', trainId: 'orbital', trainName: 'Orbital Limited',
        type: 'stations', goal: 6,
        goalText: 'Visit 6 different stations',
      },
      {
        id: 'future-10', trainId: 'apexmag', trainName: 'Apex Maglev',
        type: 'drive_event', goal: 2000,
        goalText: 'Drive Futures trains about 5 miles total',
      },
      // --- bonus tasks: more trains + accessories ---
      {
        id: 'future-11', trainId: 'pulsar', trainName: 'Pulsar Local',
        type: 'drive_any', goal: 1200,
        goalText: 'Drive any train about 3 miles during the festival',
      },
      {
        id: 'future-12', trainId: 'cometracer', trainName: 'Comet Racer',
        type: 'heli', goal: 600,
        goalText: 'Fly the helicopter about 1.5 miles',
      },
      {
        id: 'future-13',
        accessoryId: 'neonvisor', accessoryName: 'Neon Visor',
        type: 'spy', goal: 1,
        goalText: 'Finish 1 Shadow Key spy mission',
      },
      {
        id: 'future-14',
        accessoryId: 'cyberheadset', accessoryName: 'Cyber Headset',
        type: 'jobs', goal: 3,
        goalText: 'Finish 3 freight jobs during the festival',
      },
      {
        id: 'future-15', trainId: 'novaflag', trainName: 'Nova Flagship',
        accessoryId: 'partyhat', accessoryName: 'Party Hat',
        type: 'drive_event', goal: 3200,
        goalText: 'Drive Futures trains about 8 miles total',
      },
    ],
  },
  {
    id: 'summer',
    name: 'Summer Splash',
    emoji: '☀️',
    // June 5 → June 15
    start: { m: 6, d: 5 },
    end: { m: 6, d: 15 },
    desc: 'Beach vibes at the Bandera fairgrounds! Complete missions for up to 10 sunny trains + the Sun Jet.',
    planeId: 'sunjet',
    planeName: 'Sun Jet',
    theme: 'summer',
    missions: [
      {
        id: 'summer-1', trainId: 'splash', trainName: 'Splash Express',
        type: 'grounds', goal: 1,
        goalText: 'Visit the Splash Fairgrounds near Bandera',
      },
      {
        id: 'summer-2', trainId: 'suntide', trainName: 'Sun Tide Local',
        type: 'drive', goal: 400,
        goalText: 'Drive the Splash Express about 1 mile',
      },
      {
        id: 'summer-3', trainId: 'canopyrun', trainName: 'Canopy Runner',
        type: 'stations', goal: 3,
        goalText: 'Stop at 3 different stations',
      },
      {
        id: 'summer-4', trainId: 'boardwalk', trainName: 'Boardwalk Flyer',
        type: 'coins', goal: 40,
        goalText: 'Earn 40 coins during the festival',
      },
      {
        id: 'summer-5', trainId: 'icecream', trainName: 'Ice Cream Special',
        type: 'jobs', goal: 1,
        goalText: 'Finish 1 freight job',
      },
      {
        id: 'summer-6', trainId: 'wavefront', trainName: 'Wavefront Express',
        type: 'drive_event', goal: 900,
        goalText: 'Drive any Splash train about 2 miles',
      },
      {
        id: 'summer-7', trainId: 'harborhop', trainName: 'Harbor Hopper',
        type: 'station', stationName: 'Bandera Junction', goal: 1,
        goalText: 'Arrive at Bandera Junction by train',
      },
      {
        id: 'summer-8', trainId: 'gulfglider', trainName: 'Gulf Glider',
        type: 'station', stationName: 'Galveston', goal: 1,
        goalText: 'Ride a train to Galveston',
      },
      {
        id: 'summer-9', trainId: 'palmliner', trainName: 'Palm Liner',
        type: 'stations', goal: 6,
        goalText: 'Visit 6 different stations',
      },
      {
        id: 'summer-10', trainId: 'solstice', trainName: 'Solstice Limited',
        type: 'drive_event', goal: 2000,
        goalText: 'Drive Splash trains about 5 miles total',
      },
      {
        id: 'summer-11', trainId: 'tiki', trainName: 'Tiki Shuttle',
        type: 'drive_any', goal: 1200,
        goalText: 'Drive any train about 3 miles during the festival',
      },
      {
        id: 'summer-12', trainId: 'surfline', trainName: 'Surf Line Express',
        type: 'heli', goal: 600,
        goalText: 'Fly the helicopter about 1.5 miles',
      },
      {
        id: 'summer-13',
        accessoryId: 'sunhat', accessoryName: 'Sun Hat',
        type: 'spy', goal: 1,
        goalText: 'Finish 1 Shadow Key spy mission',
      },
      {
        id: 'summer-14',
        accessoryId: 'shades', accessoryName: 'Cool Shades',
        type: 'stations', goal: 8,
        goalText: 'Visit 8 different stations',
      },
      {
        id: 'summer-15', trainId: 'sunsetlim', trainName: 'Sunset Limited',
        accessoryId: 'flowercrown', accessoryName: 'Flower Crown',
        type: 'drive_event', goal: 3200,
        goalText: 'Drive Splash trains about 8 miles total',
      },
    ],
  },
  {
    id: 'july4',
    name: 'Stars & Stripes Week',
    emoji: '🇺🇸',
    // July 1 → July 10 (covers Independence Day)
    start: { m: 7, d: 1 },
    end: { m: 7, d: 10 },
    desc: 'Red, white & blue at the Bandera fairgrounds! Complete missions for up to 10 parade trains + a Patriot Jet.',
    planeId: 'patriot',
    planeName: 'Patriot Jet',
    theme: 'july4',
    missions: [
      {
        id: 'july4-1', trainId: 'liberty', trainName: 'Liberty Special',
        type: 'grounds', goal: 1,
        goalText: 'Visit the Stars & Stripes Fairgrounds near Bandera',
      },
      {
        id: 'july4-2', trainId: 'eagleflag', trainName: 'Eagle Flag Express',
        type: 'drive', goal: 400,
        goalText: 'Drive the Liberty Special about 1 mile',
      },
      {
        id: 'july4-3', trainId: 'parade', trainName: 'Parade Local',
        type: 'stations', goal: 3,
        goalText: 'Stop at 3 different stations',
      },
      {
        id: 'july4-4', trainId: 'firework', trainName: 'Fireworks Flyer',
        type: 'coins', goal: 40,
        goalText: 'Earn 40 coins during the festival',
      },
      {
        id: 'july4-5', trainId: 'mailrun', trainName: 'Freedom Mail Run',
        type: 'jobs', goal: 1,
        goalText: 'Finish 1 freight job',
      },
      {
        id: 'july4-6', trainId: 'patrail', trainName: 'Patriot Rail',
        type: 'drive_event', goal: 900,
        goalText: 'Drive any Stars & Stripes train about 2 miles',
      },
      {
        id: 'july4-7', trainId: 'banderaflag', trainName: 'Bandera Banner',
        type: 'station', stationName: 'Bandera Junction', goal: 1,
        goalText: 'Arrive at Bandera Junction by train',
      },
      {
        id: 'july4-8', trainId: 'summitred', trainName: 'Summit Red-White-Blue',
        type: 'station', stationName: 'Eagle Pass Summit', goal: 1,
        goalText: 'Ride a train to Eagle Pass Summit',
      },
      {
        id: 'july4-9', trainId: 'starliner', trainName: 'Star Liner',
        type: 'stations', goal: 6,
        goalText: 'Visit 6 different stations',
      },
      {
        id: 'july4-10', trainId: 'grandold', trainName: 'Grand Old Limited',
        type: 'drive_event', goal: 2000,
        goalText: 'Drive parade trains about 5 miles total',
      },
      {
        id: 'july4-11', trainId: 'sparklocal', trainName: 'Sparkler Local',
        type: 'drive_any', goal: 1200,
        goalText: 'Drive any train about 3 miles during the festival',
      },
      {
        id: 'july4-12', trainId: 'rocketrail', trainName: 'Rocket Rail',
        type: 'heli', goal: 600,
        goalText: 'Fly the helicopter about 1.5 miles',
      },
      {
        id: 'july4-13',
        accessoryId: 'libertyhat', accessoryName: 'Liberty Hat',
        type: 'spy', goal: 1,
        goalText: 'Finish 1 Shadow Key spy mission',
      },
      {
        id: 'july4-14',
        accessoryId: 'starcap', accessoryName: 'Star Cap',
        type: 'coins', goal: 100,
        goalText: 'Earn 100 coins during the festival',
      },
      {
        id: 'july4-15', trainId: 'freedomx', trainName: 'Freedom Express',
        accessoryId: 'partyhat', accessoryName: 'Party Hat',
        type: 'drive_event', goal: 3200,
        goalText: 'Drive parade trains about 8 miles total',
      },
    ],
  },
  {
    id: 'minecraft',
    name: "Crafter's Festival",
    emoji: '⛏',
    // Aug 3, 2:00 PM → Aug 18 — blocky mining event after Futures
    start: { m: 8, d: 3, h: 14 },
    end: { m: 8, d: 18 },
    desc: 'A Minecraft-style festival! Do event jobs, grab a pickaxe, mine ores near the caves, and unlock the green Mining Subway!',
    theme: 'minecraft',
    missions: [
      {
        id: 'mc-1', trainId: 'dirtlocal', trainName: 'Dirt Local',
        type: 'grounds', goal: 1,
        goalText: 'Visit the Crafter fairgrounds near Bandera',
      },
      {
        id: 'mc-2', trainId: 'cobblehop', trainName: 'Cobble Hopper',
        type: 'jobs', goal: 1,
        goalText: 'Finish 1 freight job (event work shift)',
      },
      {
        id: 'mc-3', trainId: 'woodcart', trainName: 'Woodcart Express',
        type: 'jobs', goal: 2,
        goalText: 'Finish 2 freight jobs during the festival',
      },
      {
        id: 'mc-4',
        itemId: 'pickaxe', itemName: 'Iron Pickaxe',
        type: 'jobs', goal: 3,
        goalText: 'Finish 3 freight jobs — unlock your pickaxe!',
      },
      {
        id: 'mc-5', trainId: 'railcraft', trainName: 'Railcraft Special',
        type: 'mine', goal: 3,
        goalText: 'Mine 3 ore blocks with your pickaxe',
      },
      {
        id: 'mc-6', trainId: 'redstone', trainName: 'Redstone Runner',
        type: 'mine', goal: 6,
        goalText: 'Mine 6 ore blocks total',
      },
      {
        id: 'mc-7', trainId: 'creeper', trainName: 'Creeper Freight',
        type: 'stations', goal: 4,
        goalText: 'Stop at 4 different stations',
      },
      {
        id: 'mc-8',
        itemId: 'torch', itemName: 'Torch',
        accessoryId: 'hardhat', accessoryName: 'Hard Hat',
        type: 'mine', goal: 8,
        goalText: 'Mine 8 ore blocks',
      },
      {
        id: 'mc-9', trainId: 'nether', trainName: 'Nether Express',
        type: 'drive_any', goal: 1500,
        goalText: 'Drive any train about 4 miles',
      },
      {
        id: 'mc-10', trainId: 'enderman', trainName: 'Enderman Limited',
        type: 'station', stationName: 'Eagle Pass Summit', goal: 1,
        goalText: 'Ride a train to Eagle Pass Summit',
      },
      {
        id: 'mc-11',
        itemId: 'craft_table', itemName: 'Crafting Table',
        type: 'mine', goal: 12,
        goalText: 'Mine 12 ore blocks',
      },
      {
        id: 'mc-12', trainId: 'diamondrail', trainName: 'Diamond Rail',
        type: 'heli', goal: 500,
        goalText: 'Fly the helicopter about 1.2 miles',
      },
      {
        id: 'mc-13',
        itemId: 'diamond_pick', itemName: 'Diamond Pickaxe',
        type: 'mine', goal: 16,
        goalText: 'Mine 16 ore blocks total',
      },
      {
        id: 'mc-14',
        accessoryId: 'partyhat', accessoryName: 'Party Hat',
        type: 'coins', goal: 80,
        goalText: 'Earn 80 coins during the festival',
      },
      {
        id: 'mc-15', trainId: 'minesubway', trainName: 'Mining Subway',
        itemId: 'diamond', itemName: 'Diamond',
        type: 'mine', goal: 20,
        goalText: 'Mine 20 ores — unlock the green Mining Subway!',
      },
    ],
  },
];

// legacy single-goal fields (kept so older call sites still work if referenced)
for (const ev of EVENTS) {
  const m0 = ev.missions && ev.missions[0];
  if (m0) {
    ev.trainId = m0.trainId;
    ev.goalText = m0.goalText;
    ev.goalDist = m0.type === 'drive' || m0.type === 'drive_event' ? m0.goal : 800;
  }
}

function dayKey(m, d) {
  return m * 100 + d;
}

export function isEventActive(ev, date = new Date()) {
  const now = dayKey(date.getMonth() + 1, date.getDate());
  const a = dayKey(ev.start.m, ev.start.d);
  const b = dayKey(ev.end.m, ev.end.d);
  // an optional start.h holds the doors shut until that hour on opening day
  if (now === a && ev.start.h != null && date.getHours() < ev.start.h) return false;
  if (a <= b) return now >= a && now <= b;
  // wraps year (e.g. Dec 28 → Jan 6)
  return now >= a || now <= b;
}

export function getActiveEvent(date = new Date()) {
  return EVENTS.find((ev) => isEventActive(ev, date)) || null;
}

// next upcoming event after `date` (for the “coming soon” banner)
export function getNextEvent(date = new Date()) {
  const y = date.getFullYear();
  const now = date.getTime();
  let best = null;
  let bestT = Infinity;
  for (const ev of EVENTS) {
    // try this year, then next year
    for (const yy of [y, y + 1]) {
      // start.h shifts the opening bell off midnight
      const starts = new Date(yy, ev.start.m - 1, ev.start.d, ev.start.h || 0);
      const t = starts.getTime();
      if (t > now && t < bestT) {
        bestT = t;
        best = { event: ev, starts };
      }
    }
  }
  return best;
}

/** Closing bell: 11:59:59 PM on the event's end day (handles year wrap). */
export function getEventEndDate(ev, date = new Date()) {
  const y = date.getFullYear();
  const a = dayKey(ev.start.m, ev.start.d);
  const b = dayKey(ev.end.m, ev.end.d);
  if (a <= b) {
    let end = new Date(y, ev.end.m - 1, ev.end.d, 23, 59, 59);
    if (date > end) end = new Date(y + 1, ev.end.m - 1, ev.end.d, 23, 59, 59);
    return end;
  }
  // wraps year (e.g. Dec 28 → Jan 6)
  const now = dayKey(date.getMonth() + 1, date.getDate());
  if (now >= a) return new Date(y + 1, ev.end.m - 1, ev.end.d, 23, 59, 59);
  return new Date(y, ev.end.m - 1, ev.end.d, 23, 59, 59);
}

/** Opening bell for the occurrence that ends at getEventEndDate. */
export function getEventStartDate(ev, date = new Date()) {
  const end = getEventEndDate(ev, date);
  const a = dayKey(ev.start.m, ev.start.d);
  const b = dayKey(ev.end.m, ev.end.d);
  const startYear = a <= b ? end.getFullYear() : end.getFullYear() - 1;
  return new Date(startYear, ev.start.m - 1, ev.start.d, ev.start.h || 0, 0, 0);
}

/**
 * Live vs upcoming timing for one festival.
 * kind 'live' → ms until it ends; kind 'soon' → ms until it starts.
 */
export function getEventTiming(ev, date = new Date()) {
  if (isEventActive(ev, date)) {
    const start = getEventStartDate(ev, date);
    const end = getEventEndDate(ev, date);
    return { kind: 'live', start, end, ms: Math.max(0, end.getTime() - date.getTime()) };
  }
  const y = date.getFullYear();
  let start = new Date(y, ev.start.m - 1, ev.start.d, ev.start.h || 0, 0, 0);
  if (start.getTime() <= date.getTime()) {
    start = new Date(y + 1, ev.start.m - 1, ev.start.d, ev.start.h || 0, 0, 0);
  }
  const a = dayKey(ev.start.m, ev.start.d);
  const b = dayKey(ev.end.m, ev.end.d);
  const endY = start.getFullYear() + (a > b ? 1 : 0);
  const end = new Date(endY, ev.end.m - 1, ev.end.d, 23, 59, 59);
  return { kind: 'soon', start, end, ms: Math.max(0, start.getTime() - date.getTime()) };
}

export function daysLeftInEvent(ev, date = new Date()) {
  if (!ev) return 0;
  const ms = getEventEndDate(ev, date).getTime() - date.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/** Kid-friendly span: "3 days 4 hours", "5 hours 12 min", "about 9 months". */
export function formatDuration(ms) {
  if (ms <= 0) return 'now';
  const totalMin = Math.round(ms / 60000);
  const d = Math.floor(totalMin / (60 * 24));
  const h = Math.floor((totalMin - d * 60 * 24) / 60);
  const m = totalMin - d * 60 * 24 - h * 60;
  if (d >= 60) {
    const months = Math.max(1, Math.round(d / 30.44));
    return `about ${months} month${months === 1 ? '' : 's'}`;
  }
  if (d >= 14) return `${d} days`;
  if (d >= 2) return h ? `${d} days ${h} hour${h === 1 ? '' : 's'}` : `${d} days`;
  if (d === 1) return h ? `1 day ${h} hour${h === 1 ? '' : 's'}` : '1 day';
  if (h >= 2) return m ? `${h} hours ${m} min` : `${h} hours`;
  if (h === 1) return m ? `1 hour ${m} min` : '1 hour';
  if (m >= 2) return `${m} minutes`;
  if (m === 1) return '1 minute';
  return 'less than a minute';
}

export function formatEventCountdown(ms, { live = false } = {}) {
  if (ms <= 0) return live ? 'Ending now' : 'Starting now';
  const dur = formatDuration(ms);
  if (live) return ms < 60 * 60 * 1000 ? `Ends in ${dur}` : `${dur} left`;
  return `Starts in ${dur}`;
}

export function formatEventRange(ev, atDate = null) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const h = ev.start.h;
  // "Aug 3 2 PM – Aug 18" when the event opens partway through its first day
  const at = h == null ? '' : ` ${((h + 11) % 12) + 1}${h < 12 ? ' AM' : ' PM'}`;
  let year = '';
  if (atDate) {
    const y = atDate.getFullYear();
    if (y !== new Date().getFullYear()) year = `, ${y}`;
  }
  return `${months[ev.start.m - 1]} ${ev.start.d}${at} – ${months[ev.end.m - 1]} ${ev.end.d}${year}`;
}

export function getEventMissions(ev) {
  return (ev && ev.missions) || [];
}

/** All train ids that belong to a festival (for drive_event missions). */
export function getEventTrainIds(ev) {
  return getEventMissions(ev).map((m) => m.trainId).filter(Boolean);
}

export function missionProgressLabel(mission, progress) {
  if (!mission) return '';
  const p = Math.max(0, progress || 0);
  const g = mission.goal || 1;
  if (mission.type === 'grounds' || mission.type === 'station') {
    return p >= g ? 'Done!' : 'Not yet';
  }
  if (mission.type === 'drive' || mission.type === 'drive_event' || mission.type === 'drive_any' || mission.type === 'heli') {
    const pct = Math.min(100, Math.round((p / g) * 100));
    return `${pct}%`;
  }
  return `${Math.min(g, Math.floor(p))}/${g}`;
}

/** Display name for the reward toast / banner. */
export function missionRewardLabel(mission) {
  if (!mission) return 'a reward';
  const bits = [];
  if (mission.trainName || mission.trainId) bits.push(mission.trainName || mission.trainId);
  if (mission.accessoryName || mission.accessoryId) bits.push(mission.accessoryName || mission.accessoryId);
  if (mission.itemName || mission.itemId) bits.push(mission.itemName || mission.itemId);
  return bits.length ? bits.join(' + ') : 'a reward';
}
