// subwayplan.js — the plan of the Austin Metro (subway.js builds it): the loop's points and its stations.
// Pure numbers, no three.js, so node can test it (dev/test-subway.mjs).
export const RAIL_Y = -10.5;

// 90° clothoid-eased corner: spiral(Le) -> circular arc(r) -> spiral(Le), so
// the curvature ramps continuously instead of jumping at the straight/arc
// joints (a Catmull-Rom through plain circle points overshoots ~35% there and
// dipped below the 35 m minimum radius). Sampled every ~5.5 m; the first and
// last emitted points land exactly on the adjoining straights. (vx, vz) is the
// corner vertex (where the two straights would meet), d1 the incoming travel
// direction; the corner always turns right (the loop runs clockwise from above).
function clothoidCorner(vx, vz, d1x, d1z, r, Le) {
  const nx = -d1z, nz = d1x;                       // right of travel = turn side
  const thS = Le / (2 * r);                        // heading swept by one spiral
  const total = 2 * Le + r * (Math.PI / 2 - 2 * thS);
  const phiAt = (t) => t < Le
    ? (t * t) / (2 * r * Le)
    : t < total - Le
      ? thS + (t - Le) / r
      : Math.PI / 2 - ((total - t) * (total - t)) / (2 * r * Le);
  const step = 0.05;
  let sx = 0, sy = 0;                              // spiral-end offset (local)
  for (let t = 0; t < Le; t += step) {
    const p = phiAt(t + step / 2);
    sx += step * Math.cos(p); sy += step * Math.sin(p);
  }
  const Ts = sx - r * Math.sin(thS) + sy + r * Math.cos(thS); // vertex->tangent point
  const ox = vx - d1x * Ts, oz = vz - d1z * Ts;
  const pts = [];
  let x = 0, y = 0, nextEmit = 0;
  for (let t = 0; t <= total - 2.5; t += step) {   // stop short of the exit point
    if (t >= nextEmit - 1e-9) {
      pts.push([ox + d1x * x + nx * y, RAIL_Y, oz + d1z * x + nz * y]);
      nextEmit += 5.5;
    }
    const p = phiAt(t + step / 2);
    x += step * Math.cos(p); y += step * Math.sin(p);
  }
  pts.push([vx + nx * Ts, RAIL_Y, vz + nz * Ts]);  // exact exit tangent point
  return pts;
}

// (9 Dec 2026, Michael: "stop at most of the main places in Austin such as the edges of town, the Capitol, by the
// Four Seasons, and at the train station") The loop was reshaped: its north side moved from z 470 up to z 455, so it
// runs under the station forecourt, the Capitol grounds and the Robotaxi Garage. The other three sides are where they
// were (the east side keeps the platform with the Shadow Vault's secret door, secretmetro.js PUBLIC_DOOR).
// The loop: four clothoid corners joined by dead-straight runs of points every 5.5 m (Catmull-Rom through evenly
// spaced collinear points stays straight, so the 36 m station rooms sit on straight track). Minimum radius ~40 m
// (>= 35 m required; dev/test-subway.mjs checks it).
export const P = (x, z) => [x, RAIL_Y, z];
const CORNERS = [
  [1448, 455, 0, -1, 56, 14],                      // NW corner -> east along z 455 (north side)
  [2060, 455, 1, 0, 58, 14],                       // NE corner -> south along x 2060 (east side)
  [2060, 660, 0, 1, 48, 12],                       // SE corner -> west along z 660 (south side)
  [1448, 660, -1, 0, 56, 14],                      // SW corner -> north along x 1448 (west side)
];
function loopPoints() {
  const arcs = CORNERS.map((c) => clothoidCorner(...c));
  const out = [];
  arcs.forEach((arc, i) => {
    out.push(...arc);
    const a = arc[arc.length - 1], b = arcs[(i + 1) % arcs.length][0];
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 5.5));
    for (let k = 1; k < n; k++) out.push(P(a[0] + (b[0] - a[0]) * k / n, a[2] + (b[2] - a[2]) * k / n));
  });
  return out;
}
export const SUBWAY_POINTS = loopPoints();

// The stops, in running order (the loop runs clockwise seen from above: east along the north side first).
// anchor: the point on the line the 36 m platform room is centred on. kiosk: the street entrance (a canopy and a straight
// stair of 12 steps, 30.8 m long, down to platform level). dir: which way the stair runs from the kiosk, when it is not
// simply toward the platform. walkFrom (instead of a kiosk): the room's door is joined by a flat walkway to that point,
// at platform level (the Robotaxi Garage's B4 floor). Every kiosk stands on ground no building uses (austin.js KEEP or
// OWN_BLOCKS), and each was checked clear of trees, lamps and rails.
export const STATIONS = [
  { name: 'Union Station', short: 'Union Stn', anchor: [1660, 455], kiosk: [1653, 410], dir: [0, 1], accent: 0x8a3b9e, css: '#8a3b9e', sub: 'Trains · station forecourt' },
  { name: 'Capitol', short: 'Capitol', anchor: [1878, 455], kiosk: [1878, 404], dir: [0, 1], accent: 0x3558b0, css: '#3558b0', sub: 'Texas State Capitol' },
  { name: 'Robotaxi Garage', short: 'Garage', anchor: [1955, 455], walkFrom: [1955, 430.3], accent: 0xc8102e, css: '#c8102e', sub: 'Cybercab home base' },
  { name: 'East End', short: 'East End', anchor: [2060, 583], kiosk: [2010, 583], accent: 0x1f8a8d, css: '#1f8a8d', sub: 'TX Speedway road · airport road' },
  { name: 'Four Seasons', short: 'Four Seasons', anchor: [1955, 660], kiosk: [1947, 648], dir: [1, 0], accent: 0xb08d3c, css: '#b08d3c', sub: 'Hotel · Grand Prix Plaza' },
  { name: 'Congress Avenue', short: 'Congress', anchor: [1850, 660], kiosk: [1850, 640], accent: 0xd97a32, css: '#d97a32', sub: 'Rosso Racing Lounge · church' },
  { name: 'West End', short: 'West End', anchor: [1448, 560], kiosk: [1466, 584], accent: 0x46963c, css: '#46963c', sub: 'Stadium · west side' },
];
