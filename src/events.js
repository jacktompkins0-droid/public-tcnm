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
//   buildingId / buildingName — a building prize (buildrewards.js): an exclusive house or building decor that
//                             The Tool and Lumber crew builds for you, free, on a lot you pick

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
    desc: 'A Block World-style festival! Do event jobs, grab a pickaxe, mine ores near the caves, and unlock the green Mining Subway!',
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

// More festivals through the year. About 10 days each, no overlaps, no Halloween.
function packFestival(s) {
  const st = s.station || 'Bandera Junction';
  const trains = s.trains;
  return {
    id: s.id,
    name: s.name,
    emoji: s.emoji,
    start: s.start,
    end: s.end,
    desc: s.desc,
    planeId: s.planeId,
    planeName: s.planeName,
    theme: s.theme,
    missions: [
      {
        id: s.id + '-1', trainId: trains[0][0], trainName: trains[0][1],
        type: 'grounds', goal: 1,
        goalText: 'Visit the fairgrounds near Bandera',
      },
      {
        id: s.id + '-2', trainId: trains[1][0], trainName: trains[1][1],
        type: 'drive', goal: 400,
        goalText: `Drive the ${trains[0][1]} about 1 mile`,
      },
      {
        id: s.id + '-3', trainId: trains[2][0], trainName: trains[2][1],
        type: 'stations', goal: 3,
        goalText: 'Stop at 3 different stations',
      },
      {
        id: s.id + '-4', trainId: trains[3][0], trainName: trains[3][1],
        type: 'station', stationName: st, goal: 1,
        goalText: `Arrive at ${st} by train`,
      },
      {
        id: s.id + '-5', trainId: trains[4][0], trainName: trains[4][1],
        type: 'drive_event', goal: 900,
        goalText: `Drive any ${s.name} train about 2 miles`,
      },
    ],
  };
}

const MORE_FESTIVALS = [
  {
    id: 'winter', name: 'Hill Country Winter', emoji: '❄️', theme: 'winter',
    start: { m: 1, d: 10 }, end: { m: 1, d: 19 },
    desc: 'Cold mornings and warm trains. Visit the fairgrounds for snowy Hill Country stock.',
    station: 'New Braunfels',
    trains: [['frostline', 'Frost Line'], ['cedarlocal', 'Cedar Local'], ['icycreek', 'Icy Creek Flyer'], ['quilt', 'Quilt Special'], ['winterlim', 'Winter Limited']],
  },
  {
    id: 'cabin', name: 'Cabin Days', emoji: '🏕️', theme: 'winter',
    start: { m: 1, d: 24 }, end: { m: 2, d: 2 },
    desc: 'A cozy cabin festival. Hot cocoa trains, no spooky stuff.',
    station: 'Wimberley',
    trains: [['cocoalocal', 'Cocoa Local'], ['blanket', 'Blanket Express'], ['lantern', 'Lantern Flyer'], ['hearth', 'Hearth Special'], ['cabinlim', 'Cabin Limited']],
  },
  {
    id: 'valentine', name: 'Valentine Express', emoji: '💗', theme: 'valentine',
    start: { m: 2, d: 8 }, end: { m: 2, d: 17 },
    planeId: 'heartjet', planeName: 'Heart Jet',
    desc: 'Pink trains for Valentine week. Finish every mission to unlock the Heart Jet.',
    station: 'San Antonio',
    trains: [['heartlocal', 'Heart Local'], ['roseexpress', 'Rose Express'], ['sweetheart', 'Sweetheart Flyer'], ['candymail', 'Candy Mail'], ['lovelim', 'Love Limited']],
  },
  {
    id: 'rodeo', name: 'Stock Show & Rodeo', emoji: '🤠', theme: 'rodeo',
    start: { m: 2, d: 21 }, end: { m: 3, d: 2 },
    planeId: 'rodeojet', planeName: 'Rodeo Jet',
    desc: 'Boots, hats, and rodeo trains at the fairgrounds. The Rodeo Jet is the grand prize.',
    station: 'San Antonio',
    trains: [['bronco', 'Bronco Local'], ['lasso', 'Lasso Express'], ['arena', 'Arena Flyer'], ['longhorn', 'Longhorn Special'], ['rodeolim', 'Rodeo Limited']],
  },
  {
    id: 'texasind', name: 'Texas Independence', emoji: '⭐', theme: 'texas',
    start: { m: 3, d: 6 }, end: { m: 3, d: 15 },
    desc: 'Celebrate Texas Independence Day with lone-star trains.',
    station: 'Houston Union Station',
    trains: [['lonestar', 'Lone Star Local'], ['alamo', 'Alamo Express'], ['republic', 'Republic Flyer'], ['bluebonnetrun', 'Bluebonnet Run'], ['texlim', 'Texas Limited']],
  },
  {
    id: 'springbrk', name: 'Spring Break', emoji: '🌸', theme: 'spring',
    start: { m: 3, d: 19 }, end: { m: 3, d: 28 },
    desc: 'School is out. Beach and blossom trains for spring break.',
    station: 'Galveston',
    trains: [['blossom', 'Blossom Local'], ['breakaway', 'Breakaway Express'], ['kite', 'Kite Flyer'], ['picnic', 'Picnic Special'], ['springlim', 'Spring Limited']],
  },
  {
    id: 'easter', name: 'Easter Egg Express', emoji: '🐰', theme: 'spring',
    start: { m: 3, d: 31 }, end: { m: 4, d: 9 },
    desc: 'An egg hunt on the rails. Pastel trains, no tricks.',
    station: 'New Braunfels',
    trains: [['egglocal', 'Egg Local'], ['bunnyhop', 'Bunny Hop'], ['pastel', 'Pastel Flyer'], ['basket', 'Basket Special'], ['easterlim', 'Easter Limited']],
  },
  {
    id: 'fiesta', name: 'Fiesta San Antonio', emoji: '🎉', theme: 'fiesta',
    start: { m: 4, d: 13 }, end: { m: 4, d: 22 },
    planeId: 'fiestajet', planeName: 'Fiesta Jet',
    desc: 'Confetti, cascarones, and bright Fiesta trains. Unlock the Fiesta Jet.',
    station: 'San Antonio',
    trains: [['cascaron', 'Cascaron Local'], ['riverwalk', 'River Walk Express'], ['pinata', 'Piñata Flyer'], ['confetti', 'Confetti Special'], ['fiestalim', 'Fiesta Limited']],
  },
  {
    id: 'bluebonnet', name: 'Bluebonnet Festival', emoji: '🪻', theme: 'texas',
    start: { m: 4, d: 26 }, end: { m: 5, d: 5 },
    planeId: 'bonnetjet', planeName: 'Bonnet Jet',
    desc: 'The hills turn purple. Bluebonnet trains plus the Bonnet Jet.',
    station: 'New Braunfels',
    trains: [['bonnetlocal', 'Bonnet Local'], ['wildflower', 'Wildflower Express'], ['hillpaint', 'Hill Paint Flyer'], ['purpleline', 'Purple Line'], ['bonnetlim', 'Bonnet Limited']],
  },
  {
    id: 'mothers', name: "Mother's Day", emoji: '🌷', theme: 'valentine',
    start: { m: 5, d: 9 }, end: { m: 5, d: 18 },
    desc: "A week for Mom. Flower trains and an easy ride to New Braunfels.",
    station: 'New Braunfels',
    trains: [['tulip', 'Tulip Local'], ['brunch', 'Brunch Express'], ['garden', 'Garden Flyer'], ['thankyou', 'Thank-You Special'], ['momlim', 'Mom Limited']],
  },
  {
    id: 'memorial', name: 'Memorial Day', emoji: '🇺🇸', theme: 'july4',
    start: { m: 5, d: 22 }, end: { m: 5, d: 31 },
    planeId: 'honorjet', planeName: 'Honor Jet',
    desc: 'A quiet, proud weekend. Parade trains and the Honor Jet.',
    station: 'Bandera Junction',
    trains: [['honorlocal', 'Honor Local'], ['flagday', 'Flag Day Express'], ['remember', 'Remember Flyer'], ['salute', 'Salute Special'], ['memlim', 'Memorial Limited']],
  },
  {
    id: 'fathers', name: "Father's Day Weekend", emoji: '🧢', theme: 'summer',
    start: { m: 6, d: 18 }, end: { m: 6, d: 27 },
    desc: "Grill trains and a trip with Dad. Right after Summer Splash.",
    station: 'Houston Union Station',
    trains: [['grill', 'Grill Local'], ['toolbox', 'Toolbox Express'], ['fishing', 'Fishing Flyer'], ['captrain', 'Cap Special'], ['dadlim', 'Dad Limited']],
  },
  {
    id: 'backschool', name: 'Back to School', emoji: '📚', theme: 'school',
    start: { m: 8, d: 22 }, end: { m: 8, d: 31 },
    desc: 'New year, new trains. Pencil boxes and yellow school specials.',
    station: 'New Braunfels',
    trains: [['pencillocal', 'Pencil Local'], ['busrail', 'School Bus Rail'], ['notebook', 'Notebook Flyer'], ['recess', 'Recess Special'], ['schoollim', 'School Limited']],
  },
  {
    id: 'labor', name: 'Labor Day Fair', emoji: '🛠️', theme: 'fair',
    start: { m: 9, d: 5 }, end: { m: 9, d: 14 },
    desc: 'Work trains for Labor Day. Finish a freight job vibe by driving the line.',
    station: 'Houston Union Station',
    trains: [['hardhatrun', 'Hard Hat Local'], ['shift', 'Shift Express'], ['union', 'Union Flyer'], ['lunchbox', 'Lunchbox Special'], ['laborlim', 'Labor Limited']],
  },
  {
    id: 'statefair', name: 'State Fair of Texas', emoji: '🎟️', theme: 'fair',
    start: { m: 10, d: 1 }, end: { m: 10, d: 6 },
    planeId: 'fairjet', planeName: 'Big Tex Jet',
    desc: 'Fletcher corny dogs and the big fair. Live in early October. Unlock the Big Tex Jet.',
    station: 'Houston Union Station',
    trains: [['corndog', 'Corny Dog Local'], ['midway', 'Midway Express'], ['bigtex', 'Big Tex Flyer'], ['ferris', 'Ferris Special'], ['fairlim', 'Fair Limited']],
  },
  {
    id: 'cota', name: 'TX Speedway Grand Prix', emoji: '🏎️', theme: 'racing',
    start: { m: 10, d: 16 }, end: { m: 10, d: 26 },
    planeId: 'racejet', planeName: 'Race Jet',
    desc: 'Race week at Texas Speedway! Practice, qualifying, and the Race Jet in Rosso Racing red.',
    station: 'San Antonio',
    trains: [['gridwalk', 'Grid Walk Local'], ['practice', 'Practice Flyer'], ['qualifying', 'Qualifying Express'], ['polepos', 'Pole Position'], ['checkered', 'Checkered Limited']],
  },
  {
    id: 'pecan', name: 'Pecan Harvest', emoji: '🌰', theme: 'harvest',
    start: { m: 11, d: 1 }, end: { m: 11, d: 8 },
    desc: 'Pecans, pies, and fall leaves. A harvest festival, not a spooky one.',
    station: 'New Braunfels',
    trains: [['pecanlocal', 'Pecan Local'], ['orchard', 'Orchard Express'], ['praline', 'Praline Flyer'], ['leaf', 'Leaf Special'], ['harvestlim', 'Harvest Limited']],
  },
  {
    id: 'veterans', name: 'Veterans Day', emoji: '🎖️', theme: 'july4',
    start: { m: 11, d: 9 }, end: { m: 11, d: 17 },
    desc: 'Thank-you trains for Veterans Day.',
    station: 'Bandera Junction',
    trains: [['thankvet', 'Thank-You Local'], ['service', 'Service Express'], ['homebound', 'Homebound Flyer'], ['banner', 'Banner Special'], ['vetlim', 'Veterans Limited']],
  },
  {
    id: 'thanksgiving', name: 'Thanksgiving', emoji: '🦃', theme: 'harvest',
    start: { m: 11, d: 20 }, end: { m: 11, d: 29 },
    planeId: 'feastjet', planeName: 'Feast Jet',
    desc: 'Family, pie, and gravy trains. Finish the week to unlock the Feast Jet.',
    station: 'New Braunfels',
    trains: [['familyspec', 'Family Special'], ['gravy', 'Gravy Local'], ['pieexpress', 'Pie Express'], ['wishbone', 'Wishbone Flyer'], ['feastlim', 'Feast Limited']],
  },
  {
    id: 'lights', name: 'Winter Lights', emoji: '✨', theme: 'winter',
    start: { m: 12, d: 4 }, end: { m: 12, d: 13 },
    desc: 'Strings of lights along the fairgrounds. Sparkly night trains.',
    station: 'Bandera Junction',
    trains: [['twinkle', 'Twinkle Local'], ['glowline', 'Glow Line'], ['icicle', 'Icicle Flyer'], ['starlight', 'Starlight Special'], ['lightlim', 'Lights Limited']],
  },
];

EVENTS.push(...MORE_FESTIVALS.map(packFestival));

// Christmas on the Rails (16 to 26 December): six trains made for it (christmas.js). Four are won by missions, from
// the little shunter up to the big reindeer train; the other two are picked up inside Santa's Workshop in Austin and
// the Gingerbread House in Houston (xmasplaces.js), which stand all December. The Holly Jet comes with finishing.
EVENTS.push({
  id: 'christmas', name: 'Christmas on the Rails', emoji: '🎄', theme: 'holiday',
  start: { m: 12, d: 16 }, end: { m: 12, d: 26 },
  planeId: 'hollyjet', planeName: 'Holly Jet',
  desc: 'Six Christmas trains. Win four here, from the Jingle Shunter up to the Dasher Express, and collect two more inside Santa\'s Workshop in Austin and the Gingerbread House in Houston.',
  extraTrains: [['northpole', 'North Pole Freight'], ['gingerbread', 'Gingerbread Limited']],
  missions: [
    { id: 'christmas-1', trainId: 'jingleshunter', trainName: 'Jingle Shunter', type: 'grounds', goal: 1, goalText: 'Visit the fairgrounds near Bandera' },
    { id: 'christmas-2', trainId: 'yulehudson', trainName: 'Yuletide Hudson', type: 'drive', goal: 400, goalText: 'Drive the Jingle Shunter about 1 mile' },
    { id: 'christmas-3', trainId: 'santacharger', trainName: 'Santa Charger', type: 'stations', goal: 3, goalText: 'Stop at 3 different stations' },
    { id: 'christmas-4', trainId: 'dasher', trainName: 'Dasher Express', type: 'drive_event', goal: 1500, goalText: 'Drive any Christmas train about 3 miles' },
  ],
});

// New Year's Rail (28 December to 6 January): five trains made for it (newyear.js), from the red, silver and gold
// Countdown Freight up to the Golden Hudson, and the first building prize: the New Year Sky House, a futuristic house
// with a fireworks launcher on its roof that the Tool and Lumber crew builds for free on a lot you pick (buildrewards.js).
// Building prizes are a new kind of reward: a mission's buildingId / buildingName (see BUILDING_REWARDS).
EVENTS.push({
  id: 'newyear', name: "New Year's Rail", emoji: '🎆', theme: 'winter',
  start: { m: 12, d: 28 }, end: { m: 1, d: 6 },
  planeId: 'midnightjet', planeName: 'Midnight Jet',
  desc: 'Countdown at the Bandera fairgrounds! Win five red, silver and gold trains, from the Countdown Freight up to the Golden Hudson, and the New Year Sky House, a futuristic house with its own fireworks that The Tool and Lumber builds for you.',
  missions: [
    { id: 'newyear-1', trainId: 'nyfreight', trainName: 'Countdown Freight', type: 'grounds', goal: 1, goalText: 'Visit the fairgrounds near Bandera' },
    { id: 'newyear-2', trainId: 'nysparkler', trainName: 'Sparkler Charger', type: 'drive', goal: 400, goalText: 'Drive the Countdown Freight about 1 mile' },
    { id: 'newyear-3', trainId: 'nychief', trainName: 'Confetti Chief', type: 'stations', goal: 3, goalText: 'Stop at 3 different stations' },
    { id: 'newyear-4', trainId: 'nybullet', trainName: 'Midnight Bullet', type: 'station', stationName: 'Bandera Junction', goal: 1, goalText: 'Arrive at Bandera Junction by train' },
    { id: 'newyear-5', trainId: 'nyhudson', trainName: 'Golden Hudson', type: 'drive_event', goal: 1500, goalText: "Drive any New Year's train about 4 miles" },
    { id: 'newyear-6', buildingId: 'nyskyhouse', buildingName: 'New Year Sky House', type: 'drive_event', goal: 2600, goalText: "Drive New Year's trains about 6 miles in all" },
  ],
});

// Bakery Week: four prize trains. Keys still drop so the siding shop works.
EVENTS.push({
  id: 'bake',
  name: 'Bakery Week',
  emoji: '🍞',
  start: { m: 10, d: 7 },
  end: { m: 10, d: 31 },
  desc: 'Fresh bread at the Bandera fairgrounds. Five train shapes: Flour Local, Oven Express, Bun Local, Big Boy, and the Gold Castle.',
  theme: 'bake',
  missions: [
    {
      id: 'bake-8', trainId: 'flourlocal', trainName: 'Flour Local',
      keys: 2, type: 'grounds', goal: 1,
      goalText: 'Visit the bakery fairgrounds near Bandera',
    },
    {
      id: 'bake-9', trainId: 'ovenx', trainName: 'Oven Express',
      keys: 2, type: 'station', stationName: 'Bandera Junction', goal: 1,
      goalText: 'Arrive at Bandera Junction by train',
    },
    {
      id: 'bake-7', trainId: 'bakebigboy', trainName: 'Big Boy',
      keys: 3, type: 'jobs', goal: 2,
      goalText: 'Finish 2 freight jobs',
    },
    {
      id: 'bake-6', trainId: 'castleline', trainName: 'Gold Castle Express',
      keys: 3, type: 'drive_any', goal: 1200,
      goalText: 'Drive any train about 3 miles',
    },
    {
      id: 'bake-10', trainId: 'bunlocal', trainName: 'Bun Local',
      keys: 2, type: 'grounds', goal: 1,
      goalText: 'Visit the bakery fairgrounds again for the Bun Local',
    },
  ],
});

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
  if (mission.keys) bits.push(`${mission.keys} keys`);
  if (mission.accessoryName || mission.accessoryId) bits.push(mission.accessoryName || mission.accessoryId);
  if (mission.itemName || mission.itemId) bits.push(mission.itemName || mission.itemId);
  if (mission.buildingName || mission.buildingId) bits.push(`🏡 ${mission.buildingName || mission.buildingId}`);
  return bits.length ? bits.join(' + ') : 'a reward';
}
