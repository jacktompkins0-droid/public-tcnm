// cotaseries.js — the support series at the TX Speedway race weekend: who races in F2, F3, GT3 and the Le Mans
// endurance race, and how fast each class is. Pure (no drawing): cotasupport.js draws them, cotarace.js races them,
// cotaweekend.js runs them on the game's clock (SUPPORT_SCHEDULE there).
//
// Teams and makes are the real ones (the owner's choice for F1 was real teams and liveries); the colours are close to
// their usual liveries. The F2 and F3 drivers are made-up names. Le Mans and GT3 cars go by make, model and number.
// k: how fast a class is next to a 2026 F1 car (cotarace.js scales the F1 car's speed everywhere by it): a lap of this
// TX Speedway is 9.8 km, about 2 min 43 s for an F1 car, so an F2 car does about 2:54, F3 3:05, a Hypercar 3:01, LMP2 3:10, GT3 3:24.

export const CLASS = {
  f2: { name: 'F2', k: 0.94, model: 'f2', len: 5.22 },
  f3: { name: 'F3', k: 0.88, model: 'f3', len: 4.97 },
  hyper: { name: 'Hypercar', k: 0.9, model: 'hypercar', len: 5.0 },
  lmp2: { name: 'LMP2', k: 0.86, model: 'lmp2', len: 4.75 },
  gt3: { name: 'GT3', k: 0.8, model: 'gt3', len: 4.62 },
};

// ---- F2 and F3: ten teams of two (the junior teams run both) ----
const JUNIOR_TEAMS = [
  ['Prema', 'PRE', 0xd4141e, 0xf2f2f2, 0], ['Rodin Motorsport', 'ROD', 0x15171a, 0x2ec4ff, 1], ['ART Grand Prix', 'ART', 0x101418, 0xf2f2f2, 2],
  ['Hitech', 'HIT', 0xe8e8e8, 0x1d2a44, 1], ['Campos Racing', 'CAM', 0xf2f2f2, 0xff6a00, 0], ['DAMS', 'DAM', 0x1f3fa8, 0xf2f2f2, 2],
  ['MP Motorsport', 'MPM', 0xff6a13, 0x101418, 1], ['Invicta Racing', 'INV', 0x15171a, 0xd9b13b, 0], ['Van Amersfoort', 'VAR', 0x0d2b5c, 0xff7a00, 2],
  ['Trident', 'TRI', 0x0b1f4d, 0xc9ccd2, 1],
];
// made-up drivers (first name, last name, three letters)
const F2_DRIVERS = [
  ['Luca', 'Moretti', 'MOR'], ['Jonas', 'Weber', 'WEB'], ['Theo', 'Laurent', 'LAU'], ['Kai', 'Nakamura', 'NAK'], ['Mateo', 'Ruiz', 'RUI'], ['Oliver', 'Grant', 'GRA'],
  ['Felix', 'Brandt', 'BRA'], ['Hugo', 'Marchand', 'MAR'], ['Rafael', 'Costa', 'COS'], ['Elias', 'Lindqvist', 'LIN'], ['Noah', 'Fischer', 'FIS'], ['Leo', 'Dubois', 'DUB'],
  ['Arjun', 'Mehta', 'MEH'], ['Diego', 'Alvarez', 'ALV'], ['Finn', 'O\'Connor', 'OCO'], ['Sami', 'Haddad', 'HAD'], ['Tomas', 'Novak', 'NOV'], ['Max', 'Keller', 'KEL'],
  ['Ethan', 'Brooks', 'BRO'], ['Ren', 'Takeda', 'TAK'],
];
const F3_DRIVERS = [
  ['Alex', 'Romano', 'ROM'], ['Nils', 'Berg', 'BER'], ['Jules', 'Petit', 'PET'], ['Yuki', 'Sato', 'SAT'], ['Pablo', 'Herrera', 'HER'], ['Charlie', 'Hayes', 'HAY'],
  ['Emil', 'Krause', 'KRA'], ['Louis', 'Girard', 'GIR'], ['Tiago', 'Silva', 'SIL'], ['Oskar', 'Nyberg', 'NYB'], ['Ben', 'Wagner', 'WAG'], ['Victor', 'Leroy', 'LER'],
  ['Ravi', 'Kapoor', 'KAP'], ['Marco', 'Bianchi', 'BIA'], ['Sean', 'Murphy', 'MUR'], ['Omar', 'Farouk', 'FAR'], ['Jan', 'Dvorak', 'DVO'], ['Lukas', 'Vogel', 'VOG'],
  ['Mason', 'Reid', 'REI'], ['Haru', 'Ito', 'ITO'],
];
function junior(cls, drivers, num0) {
  return JUNIOR_TEAMS.flatMap(([team, , base, accent, style], t) => [0, 1].map((m) => {
    const [fn, ln, code] = drivers[t * 2 + m], num = num0 + t * 2 + m;
    return { name: `${fn} ${ln}`, code, num, team, teamIndex: t, mate: m, colors: [base, accent], style, cls, k: CLASS[cls].k, skill: 0.988 + ((t * 7 + m * 3) % 13) * 0.001 };
  }));
}
export const F2_ENTRY = junior('f2', F2_DRIVERS, 1);
export const F3_ENTRY = junior('f3', F3_DRIVERS, 1);

// ---- the Le Mans race: Hypercars and LMP2s (car: name on the screens; team) ----
const LM = [
  // [team, car, number, base, accent, class]
  ['Rosso Racing AF Corse', 'Rosso Racing 499P', 50, 0xd40000, 0xf2c300, 'hyper'], ['Rosso Racing AF Corse', 'Rosso Racing 499P', 51, 0xd40000, 0xf2c300, 'hyper'],
  ['Toyota Gazoo Racing', 'Toyota GR010', 7, 0x16181b, 0xd4141e, 'hyper'], ['Toyota Gazoo Racing', 'Toyota GR010', 8, 0x16181b, 0xd4141e, 'hyper'],
  ['Porsche Penske', 'Porsche 963', 5, 0xf2f2f2, 0xd4141e, 'hyper'], ['Porsche Penske', 'Porsche 963', 6, 0xf2f2f2, 0xd4141e, 'hyper'],
  ['Luxury American Hertz Jota', 'Luxury American V-Series.R', 12, 0x13213f, 0xd9b13b, 'hyper'], ['Luxury American Hertz Jota', 'Luxury American V-Series.R', 38, 0x13213f, 0xd9b13b, 'hyper'],
  ['BMW M Team WRT', 'BMW M Hybrid V8', 15, 0x0a3fb5, 0xf2f2f2, 'hyper'], ['BMW M Team WRT', 'BMW M Hybrid V8', 20, 0x0a3fb5, 0xf2f2f2, 'hyper'],
  ['Blue Pink Racing Endurance', 'Blue Pink Racing A424', 35, 0x0090ff, 0xff87bc, 'hyper'], ['Blue Pink Racing Endurance', 'Blue Pink Racing A424', 36, 0x0090ff, 0xff87bc, 'hyper'],
  ['Peugeot TotalEnergies', 'Peugeot 9X8', 93, 0x16181b, 0xc6ff00, 'hyper'], ['Peugeot TotalEnergies', 'Peugeot 9X8', 94, 0x16181b, 0xc6ff00, 'hyper'],
  ['United Autosports', 'Oreca 07', 22, 0xff6a00, 0x0d2b5c, 'lmp2'], ['IDEC Sport', 'Oreca 07', 28, 0x1f3fa8, 0xf2f2f2, 'lmp2'],
  ['Inter Europol', 'Oreca 07', 43, 0xf2f2f2, 0xd4141e, 'lmp2'], ['VDS Panis', 'Oreca 07', 48, 0x0b1f4d, 0xf2c300, 'lmp2'],
  ['AF Corse', 'Oreca 07', 183, 0xd40000, 0xf2f2f2, 'lmp2'], ['Cool Racing', 'Oreca 07', 37, 0x2e2e2e, 0xff5ab4, 'lmp2'],
];
// ---- GT3: eight makes, two cars each ----
const GT = [
  ['Manthey', 'Porsche 911 GT3 R', 92, 0x6fbf2c, 0xf2c300], ['Manthey', 'Porsche 911 GT3 R', 91, 0x6fbf2c, 0xf2c300],
  ['Vista AF Corse', 'Rosso Racing 296 GT3', 21, 0xd40000, 0xf2f2f2], ['Vista AF Corse', 'Rosso Racing 296 GT3', 54, 0xd40000, 0xf2f2f2],
  ['Corvette Racing', 'Corvette Z06 GT3.R', 33, 0xf2c300, 0x16181b], ['Corvette Racing', 'Corvette Z06 GT3.R', 81, 0xf2c300, 0x16181b],
  ['Team WRT', 'BMW M4 GT3', 46, 0xf2e600, 0x1f3fa8], ['Team WRT', 'BMW M4 GT3', 31, 0xf2e600, 0x1f3fa8],
  ['Iron Lynx', 'Silver Arrow-AMG GT3', 60, 0xc8ccd0, 0x00a19b], ['Iron Lynx', 'Silver Arrow-AMG GT3', 61, 0xc8ccd0, 0x00a19b],
  ['Heart of Racing', 'British Green Vantage GT3', 27, 0x00594f, 0xcedc00], ['Heart of Racing', 'British Green Vantage GT3', 23, 0x00594f, 0xcedc00],
  ['United Autosports', 'Papaya Racing 720S GT3', 59, 0xff8000, 0x17181b], ['United Autosports', 'Papaya Racing 720S GT3', 95, 0xff8000, 0x17181b],
  ['Proton Racing', 'Ford Mustang GT3', 88, 0x1c3f94, 0xf2f2f2], ['Proton Racing', 'Ford Mustang GT3', 77, 0x1c3f94, 0xf2f2f2],
];
const carEntry = (rows, cls0) => {
  const teams = [];
  return rows.map(([team, car, num, base, accent, cls = cls0], i) => {
    let t = teams.indexOf(team); if (t < 0) { teams.push(team); t = teams.length - 1; }
    const mate = rows.slice(0, i).filter((r) => r[0] === team).length;
    const c = CLASS[cls];
    return { name: `${car} #${num}`, code: '#' + num, num, team, car, teamIndex: t, mate, colors: [base, accent], cls, k: c.k, skill: 0.99 + ((i * 5) % 9) * 0.001 };
  });
};
export const LEMANS_ENTRY = carEntry(LM, 'hyper');
export const GT3_ENTRY = carEntry(GT, 'gt3');

// every series, in the order its garages stand along the support pit lane (from the pit entry)
export const SERIES = {
  f3: { id: 'f3', name: 'FIA Formula 3', short: 'F3', entry: F3_ENTRY, color: '#1b9be0', perf: null },
  f2: { id: 'f2', name: 'FIA Formula 2', short: 'F2', entry: F2_ENTRY, color: '#0b2a6b', perf: null },
  gt3: { id: 'gt3', name: 'GT3 Challenge', short: 'GT3', entry: GT3_ENTRY, color: '#d4141e', perf: null },
  lemans: { id: 'lemans', name: 'Le Mans Endurance', short: 'LE MANS', entry: LEMANS_ENTRY, color: '#00305f', perf: null, stintLaps: 4 },
};
export const SERIES_ORDER = ['f3', 'f2', 'gt3', 'lemans'];

// ---- the support pit lane and garages, outside the back straight (s along the lap from the start line) ----
// Cars come off the track just after the Turn 11 hairpin, slow to the limit, pass the garages (F3, F2, GT3, Le Mans,
// an 8 m bay each, a 6 m wall between series) and rejoin halfway down the straight. lane < 0: to the left of the cars,
// outside the circuit. The garage floors are 44 to 64 m out from the middle of the track, as in the F1 pit building.
export const BAY = 8, SERIES_GAP = 6;
export const SUPPORT_PIT_BASE = { in0: 4200, in1: 4320, lim0: 4270, lim1: 5100, out0: 5110, out1: 5240, lane: -27, boxSide: -6, garage: -53, g0: 4392, n0: -44, n1: -64 };
export const SUPPORT_BAYS = (() => {
  const out = {}; let s = SUPPORT_PIT_BASE.g0;
  for (const id of SERIES_ORDER) {
    const n = SERIES[id].entry.length, s0 = s;
    SERIES[id].entry.forEach((c, i) => { c.boxS = s0 + i * BAY + BAY / 2; });
    s += n * BAY; out[id] = { s0, s1: s }; s += SERIES_GAP;
  }
  out.g1 = s - SERIES_GAP;
  return out;
})();
export function supportPit() { return { ...SUPPORT_PIT_BASE, box: (t, m, c) => c.boxS }; }
