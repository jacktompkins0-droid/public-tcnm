// gfx/pixfont.js — a 5 x 7 dot letter set, for lettering made of little painted rectangles instead of a texture:
// number plates, POLICE on a door, a bus's destination, a racing driver's three letters. No picture to load, no extra
// material, no extra draw call: the letters are a few dozen triangles in the mesh they sit on.
//   pixRuns('TAXI') -> { w: columns, list: [[col0, col1, row], ...] }   (row 0 is the top; a run covers col0 <= c < col1)
const G = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010',
  G: '0E11101711110F', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211',
  S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '1111111515 1B11'.replace(' ', ''),
  X: '11110A040A1111', Y: '11110A04040404', Z: '1F01020408101F',
  0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E', 4: '02060A121F0202', 5: '1F101E0101110E',
  6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C',
  '-': '0000001F000000', '.': '0000000000000C0C'.slice(0, 14), '/': '01010204081010', '&': '0C12140815120D', '!': '04040404040004', ' ': '00000000000000',
};
const _cache = new Map();
export function pixRuns(str) {
  str = String(str).toUpperCase();
  if (_cache.has(str)) return _cache.get(str);
  const list = [];
  let col = 0;
  for (const ch of str) {
    const g = G[ch] || G[' '];
    for (let r = 0; r < 7; r++) {
      const bits = parseInt(g.slice(r * 2, r * 2 + 2), 16);
      let start = -1;
      for (let c = 0; c <= 5; c++) {
        const on = c < 5 && (bits >> (4 - c)) & 1;
        if (on && start < 0) start = c;
        if (!on && start >= 0) { list.push([col + start, col + c, r]); start = -1; }
      }
    }
    col += ch === ' ' ? 4 : 6;
  }
  const out = { w: Math.max(1, col - 1), list };
  _cache.set(str, out);
  return out;
}
