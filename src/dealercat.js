// dealercat.js — the road cars you can buy (Porsche, Lamborghini, Papaya Racing), and what you own. Pure: no three.js, tested
// by dev/test-cardealers.mjs. Asked for by Michael on 10 Dec 2026: "add Porsche cars that I can buy. Whenever I buy a
// Porsche car, one of them gets delivered to a mansion, and then I can spawn as many as I want from the car menu." and
// then "Please make it so that I can also drive a Lamborghini or a Papaya Racing. These work just like the Porsche."
//
//   BRANDS                   { porsche, lamborghini, mclaren }: { id, name, app, icon, bg, accent, ink, dealer, truck, deck, paints }
//   DEALER_CARS              every car: { id, brand, model (cars.js MODELS key = roadcar type), name, short, price, blurb, specs }
//   CAR_BY_ID, PAINTS, PAINT_BY_ID (paint ids are unique across the brands)
//   createGarage(store)      what you own and where each delivered car stands; store = { get(), set(obj) } (localStorage)
//     .buy(id, paint, home) -> order { n, id, paint, home }       (the car is on its way; nothing is unlocked yet)
//     .delivered(n, slot)    -> the car stands at its home: that model is now yours to drive from the Drive menu
//     .owned()               -> [{ id, paint }] models delivered at least once (in the last paint you bought it in)
//     .parked(home)          -> [{ n, id, paint, home, slot }] cars standing at that home now
//     .pending()             -> orders not delivered yet;   .drop(n) takes a car off its home;  .nextSlot(home, n)
export const BRANDS = {
  porsche: { id: 'porsche', name: 'Porsche', app: 'porsche', icon: '🏁', bg: 'linear-gradient(160deg,#2a2c31,#0d0e10)', accent: '#c9a227', ink: '#17181b',
    dealer: 'Porsche Centre Texas', truck: 0x15161a, trim: 0xc9a227, deck: 'PORSCHE · CENTRE TEXAS', door: 'PORSCHE CLASSIC DELIVERY',
    paints: [['guards', 'Guards Red', 0xc8102e], ['racingyellow', 'Racing Yellow', 0xf5c400], ['miami', 'Miami Blue', 0x1fa3c8], ['gentian', 'Gentian Blue', 0x1d3b8a],
      ['lava', 'Lava Orange', 0xe2561c], ['gtsilver', 'GT Silver', 0xb9bcbf], ['carrara', 'Carrara White', 0xeeeeea], ['jet', 'Jet Black', 0x15161a]] },
  lamborghini: { id: 'lamborghini', name: 'Lamborghini', app: 'lamborghini', icon: '🐂', bg: 'linear-gradient(160deg,#3a3010,#0d0d0b)', accent: '#d8b54a', ink: '#141414',
    dealer: 'Lamborghini Texas', truck: 0x141414, trim: 0xd8b54a, deck: 'AUTOMOBILI LAMBORGHINI', door: 'LAMBORGHINI DELIVERY',
    paints: [['mantis', 'Verde Mantis', 0x7ccf1f], ['orion', 'Giallo Orion', 0xf2c500], ['borealis', 'Arancio Borealis', 0xff6a00], ['pasifae', 'Viola Pasifae', 0x6b2f9e],
      ['cepheus', 'Blu Cepheus', 0x1f4fbf], ['mars', 'Rosso Mars', 0xc4161c], ['monocerus', 'Bianco Monocerus', 0xf0f0ec], ['noctis', 'Nero Noctis', 0x0f1012]] },
  mclaren: { id: 'mclaren', name: 'Papaya Racing', app: 'mclarencars', icon: '🟠', bg: 'linear-gradient(160deg,#ff8000,#7a3a00)', accent: '#ff8000', ink: '#17181b',
    dealer: 'Papaya Racing Texas', truck: 0x2b2d31, trim: 0xff8000, deck: 'McLAREN · TEXAS', door: 'McLAREN DELIVERY',
    paints: [['papaya', 'Papaya Spark', 0xff8000], ['volcano', 'Volcano Yellow', 0xf3d100], ['ludus', 'Ludus Blue', 0x2b6ccf], ['amaranth', 'Amaranth Red', 0xa3122a],
      ['flux', 'Flux Green', 0x0e7a5a], ['silica', 'Silica White', 0xeeeeea], ['silver', 'Supernova Silver', 0xa9adb2], ['onyx', 'Onyx Black', 0x141518]] },
};
export const BRAND_IDS = Object.keys(BRANDS);
export const PAINTS = BRAND_IDS.flatMap((b) => BRANDS[b].paints.map(([id, name, c]) => ({ id, name, c, brand: b })));
export const PAINT_BY_ID = Object.fromEntries(PAINTS.map((p) => [p.id, p]));
const car = (brand, id, name, short, price, emoji, blurb, specs) => ({ id, brand, model: id, name, short, price, emoji, blurb, specs });
export const DEALER_CARS = [
  car('porsche', 'p911', 'Porsche 911 Carrera S', '911 Carrera S', 25000, '🏁', 'The classic. Engine in the back, round lamps on the wings.', '473 hp · 0-60 mph in 3.3 s · 191 mph'),
  car('porsche', 'gt3rs', 'Porsche 911 GT3 RS', '911 GT3 RS', 40000, '🏎️', 'A race car for the road, with a wing taller than the roof.', '518 hp · 0-60 mph in 3.0 s · 184 mph'),
  car('porsche', 'p918', 'Porsche 918 Spyder', '918 Spyder', 75000, '⚡', 'The hybrid hypercar: a V8 and two electric motors.', '887 hp · 0-60 mph in 2.5 s · 214 mph'),
  car('porsche', 'taycan', 'Porsche Taycan Turbo S', 'Taycan Turbo S', 22000, '🔋', 'All electric, four doors, very quiet and very fast.', '938 hp with launch control · 0-60 mph in 2.3 s'),
  car('porsche', 'cayenne', 'Porsche Cayenne', 'Cayenne', 18000, '🚙', 'The big one: five seats, room for luggage, still a Porsche.', '348 hp · 0-60 mph in 5.7 s · 155 mph'),
  car('lamborghini', 'temerario', 'Lamborghini Temerario', 'Temerario', 35000, '🐂', 'A twin-turbo V8 hybrid that revs to 10,000.', '907 hp · 0-62 mph in 2.7 s · 213 mph'),
  car('lamborghini', 'revuelto', 'Lamborghini Revuelto', 'Revuelto', 70000, '👑', 'The flagship: a V12 and three electric motors, doors that open upwards.', '1,001 hp · 0-62 mph in 2.5 s · 217 mph'),
  car('lamborghini', 'urus', 'Lamborghini Urus SE', 'Urus SE', 30000, '🚙', 'The super SUV: room for four and a hybrid V8.', '789 hp · 0-62 mph in 3.4 s · 194 mph'),
  car('mclaren', 'artura', 'Papaya Racing Artura', 'Artura', 30000, '🔋', 'A light hybrid supercar with a V6.', '690 hp · 0-62 mph in 3.0 s · 205 mph'),
  car('mclaren', 'm750s', 'Papaya Racing 750S', '750S', 45000, '🟠', 'Doors that swing up and forward, and an air brake on the tail.', '740 hp · 0-62 mph in 2.8 s · 206 mph'),
  car('mclaren', 'w1', 'Papaya Racing W1', 'W1', 90000, '🏆', 'The hypercar with a wing that slides out at speed.', '1,258 hp · 0-62 mph in 2.7 s · 217 mph'),
];
export const CAR_BY_ID = Object.fromEntries(DEALER_CARS.map((c) => [c.id, c]));
export const carsOf = (brand) => DEALER_CARS.filter((c) => c.brand === brand);
export const paintsOf = (brand) => PAINTS.filter((p) => p.brand === brand);
export const SLOTS_PER_HOME = 4;           // cars that stand at one home; one more takes the oldest one's place

export function createGarage(store = { get: () => null, set: () => {} }) {
  let S = null;
  try { S = store.get(); } catch (e) { S = null; }
  if (!S || typeof S !== 'object') S = {};
  S.n = S.n | 0; S.owned = S.owned && typeof S.owned === 'object' ? S.owned : {}; S.cars = Array.isArray(S.cars) ? S.cars : [];
  S.cars = S.cars.filter((c) => c && CAR_BY_ID[c.id] && PAINT_BY_ID[c.paint] && c.home);
  for (const k of Object.keys(S.owned)) if (!CAR_BY_ID[k] || !PAINT_BY_ID[S.owned[k]]) delete S.owned[k];
  const save = () => { try { store.set(S); } catch (e) { /* this visit only */ } };
  const paintOk = (id, paint) => PAINT_BY_ID[paint] && PAINT_BY_ID[paint].brand === CAR_BY_ID[id].brand;

  function buy(id, paint, home) {
    if (!CAR_BY_ID[id] || !paintOk(id, paint) || !home) return null;
    const o = { n: ++S.n, id, paint, home, slot: -1 };
    S.cars.push(o); save();
    return { ...o };
  }
  // the car stands in slot `slot` of its home; any older car in that slot leaves
  function delivered(n, slot) {
    const c = S.cars.find((x) => x.n === n);
    if (!c) return null;
    const gone = S.cars.filter((x) => x !== c && x.home === c.home && x.slot === slot);
    S.cars = S.cars.filter((x) => !gone.includes(x));
    c.slot = slot;
    S.owned[c.id] = c.paint;
    save();
    return { car: { ...c }, gone: gone.map((x) => ({ ...x })) };
  }
  // which slot the next car for a home goes in: the first free one, else the oldest car's
  function nextSlot(home, nSlots = SLOTS_PER_HOME) {
    const here = S.cars.filter((x) => x.home === home && x.slot >= 0);
    for (let k = 0; k < nSlots; k++) if (!here.some((x) => x.slot === k)) return k;
    return here.filter((x) => x.slot < nSlots).sort((a, b) => a.n - b.n)[0]?.slot ?? 0;
  }
  return {
    buy, delivered, nextSlot,
    owned: (brand) => DEALER_CARS.filter((c) => S.owned[c.id] && (!brand || c.brand === brand)).map((c) => ({ id: c.id, paint: S.owned[c.id] })),
    owns: (id) => !!S.owned[id],
    parked: (home) => S.cars.filter((x) => x.slot >= 0 && (!home || x.home === home)).map((x) => ({ ...x })),
    pending: () => S.cars.filter((x) => x.slot < 0).map((x) => ({ ...x })),
    drop: (n) => { const k = S.cars.length; S.cars = S.cars.filter((x) => x.n !== n); if (S.cars.length !== k) save(); },
    state: () => JSON.parse(JSON.stringify(S)),
  };
}
