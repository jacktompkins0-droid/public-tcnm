// dsrail.js — the rails of the Durango & Silverton: one winding single line with
//   Durango     a turning loop; inside it a yard of dead-end tracks, beside it the engine house tracks
//   three halts each with a passing track and a short siding for the town's supplies
//   Silverton   a wye (a triangle of track for turning a whole train in three moves), three tracks that
//               end side by side in the street, and three freight tracks with their own switcher
// Everything is laid out here as plain lists of points. Two kinds of track come out of it:
//   lay     the rails that are really there, each laid once (drawn, and the ground shaped to them)
//   route() a path for a train to follow: any run of those rails joined end to end. A route lies exactly
//           on the rails, so a train can be counted on one route or another wherever they share rails.
import * as THREE from 'three';
import { DS_POINTS } from './route.js';
import { OpenTrack, TrackTable } from './track.js';

const STEP = 3;
export const LOOP_R = 54;
const RAIL = { x: -4281.4, z: -1055.2 };          // a fixed point on the Durango loop (its east side)
const SWITCH_BACK = 300;                          // Durango's loop switch, metres up the surveyed line from its old end
export const PLAT_IN = 62, PLAT_OUT = 132;        // Durango platform: where an engine's nose stands arriving / leaving, metres up the line from the switch
export const DS_PLATFORM = (PLAT_IN + PLAT_OUT) / 2;
const GAUGE_GAP = 5;                              // parallel tracks are this far apart

const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };   // eased step, gentle at both ends
const dist = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
const lenOf = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return L; };
const rev = (pts) => pts.slice().reverse();
// join runs of points end to end (dropping a point that repeats the one before)
function join(...runs) {
  const out = [];
  for (const r of runs) for (const p of r) { if (out.length && dist(out[out.length - 1], p) < 0.05) continue; out.push(p); }
  return out;
}

// --- a turning loop (Durango's): in by one leg, round the circle, out by the other -----------------------
function turningLoop(S, ux, uz, end, rail, yL) {
  const C = { x: rail.x + LOOP_R * ux, z: rail.z + LOOP_R * uz };
  const dSC = Math.hypot(S.x - C.x, S.z - C.z), al = Math.asin(LOOP_R / dSC), ph = Math.atan2(S.z - C.z, S.x - C.x);
  const tangent = (sgn) => { const a = ph + sgn * (Math.PI / 2 - al); return { a, x: C.x + LOOP_R * Math.cos(a), z: C.z + LOOP_R * Math.sin(a) }; };
  let T1 = tangent(1), T2 = tangent(-1);          // T2: where the arriving leg meets the circle (the side nearer the old end)
  if (Math.hypot(T1.x - end.x, T1.z - end.z) < Math.hypot(T2.x - end.x, T2.z - end.z)) [T1, T2] = [T2, T1];
  const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; };
  const aSt = Math.atan2(rail.z - C.z, rail.x - C.x);
  const sg = Math.sign(wrapA(aSt - T2.a));        // the way round: T2 -> rail -> T1
  let sweep = wrapA(T1.a - T2.a);
  if (Math.sign(sweep) !== sg) sweep += sg * Math.PI * 2;
  const round = [];
  { const n = Math.max(2, Math.round(Math.abs(sweep) * LOOP_R / STEP)); for (let k = 0; k <= n; k++) { const a = T2.a + sweep * k / n; round.push([C.x + LOOP_R * Math.cos(a), yL, C.z + LOOP_R * Math.sin(a)]); } }
  // a leg: straight from the circle toward the switch, then onto the line on a curve of radius r
  const leg = (T, r) => {
    const len = Math.hypot(S.x - T.x, S.z - T.z), ex = (S.x - T.x) / len, ez = (S.z - T.z) / len;
    const beta = Math.acos(Math.max(-1, Math.min(1, ex * ux + ez * uz))), t = r * Math.tan(beta / 2);
    const sgn = ex * uz - ez * ux > 0 ? 1 : -1;
    const A = { x: S.x - ex * t, z: S.z - ez * t };
    const cx = A.x - ez * sgn * r, cz = A.z + ex * sgn * r, a0 = Math.atan2(A.z - cz, A.x - cx);
    const fillet = [];
    const nC = Math.max(4, Math.round(beta * r / STEP));
    for (let k = 0; k <= nC; k++) { const a = a0 + sgn * beta * k / nC; fillet.push([cx + r * Math.cos(a), yL, cz + r * Math.sin(a)]); }
    return { len, t, fillet };                      // fillet: from the end of the straight (t short of the switch) onto the line (t beyond it)
  };
  return { C, S, T1, T2, round, out: leg(T1, 150), inn: leg(T2, 250) };
}

// the High Line: between Rockwood and Cascade the line climbs onto a ledge cut into a cliff, the river far below
const smH = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const HIGH_LINE = { s0: 4000, s1: 5450, k: (s) => smH(4000, 4420, s) * (1 - smH(5150, 5450, s)) };
export function buildDsRail() {
  const ruler = new OpenTrack(DS_POINTS, 8192);     // the surveyed line: a ruler, laid in pieces below
  TrackTable.allOpen.pop();
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const at = (s) => { ruler.posAt(s, v); return [v.x, v.y, v.z]; };
  const dirAt = (s) => { ruler.tanAt(s, w); const il = 1 / (Math.hypot(w.x, w.z) || 1); return { x: w.x * il, z: w.z * il }; };
  // points along the surveyed line from s0 to s1 (either way), moved `off(s)` metres to the side (+ = right of the way up)
  const along = (s0, s1, off) => {
    const out = [], n = Math.max(1, Math.round(Math.abs(s1 - s0) / STEP));
    for (let i = 0; i <= n; i++) {
      const s = lerp(s0, s1, i / n), p = at(s);
      if (off) { const d = dirAt(s), o = off(s); p[0] += -d.z * o; p[2] += d.x * o; }
      out.push(p);
    }
    return out;
  };
  const lay = {};                                   // name -> points of a track that is really there
  const place = {};                                 // name -> { x, z } spots the timetable and the scenery need

  // ============================== Durango ==============================
  const p0 = DS_POINTS[0];
  const dU = dirAt(SWITCH_BACK);                    // up the line at the switch
  const Sd = at(SWITCH_BACK), yD = Sd[1];
  const dur = turningLoop({ x: Sd[0], z: Sd[2] }, dU.x, dU.z, { x: p0[0], z: p0[2] }, RAIL, yD);
  const sOutD = SWITCH_BACK + dur.out.t, sInD = SWITCH_BACK + dur.inn.t;   // where each leg has joined the line
  // the lead (the loop's leaving leg) as a ruler of its own: x metres from the switch toward the circle, o metres inward
  const eL = { x: (dur.T1.x - dur.S.x) / dur.out.len, z: (dur.T1.z - dur.S.z) / dur.out.len };
  let mL = { x: -eL.z, z: eL.x };
  if (mL.x * (dur.T2.x - dur.S.x) + mL.z * (dur.T2.z - dur.S.z) < 0) mL = { x: -mL.x, z: -mL.z };   // inward: toward the arriving leg
  const leadAt = (x, o = 0) => [dur.S.x + eL.x * x + mL.x * o, yD, dur.S.z + eL.z * x + mL.z * o];
  const xT1 = dur.out.len;
  const leadRun = (x0, x1) => { const out = [], n = Math.max(1, Math.round(Math.abs(x1 - x0) / STEP)); for (let i = 0; i <= n; i++) out.push(leadAt(lerp(x0, x1, i / n))); return out; };
  // ease the height of a run of points from y0 to y1
  const level = (pts, y0, y1) => pts.map((q, i) => [q[0], lerp(y0, y1, i / Math.max(1, pts.length - 1)), q[2]]);
  const arrLeg = join(level(rev(dur.inn.fillet), at(sInD)[1], yD), (() => {      // off the line, down the arriving leg to the circle
    const A = dur.inn.fillet[0], T = dur.T2, n = Math.round(Math.hypot(A[0] - T.x, A[2] - T.z) / STEP), out = [];
    for (let i = 0; i <= n; i++) out.push([lerp(A[0], T.x, i / n), yD, lerp(A[2], T.z, i / n)]);
    return out;
  })());
  const leadOut = join(leadRun(xT1, dur.out.t), level(dur.out.fillet, yD, at(sOutD)[1]));   // circle -> switch -> onto the line
  lay['d-loop'] = join(arrLeg, dur.round, leadOut);

  // The yard: dead-end tracks inside the loop, fanning off the lead at the circle end and running back
  // toward the switch (so a switcher shoves cars in and can get out again), numbered from the lead inward.
  // The engine house tracks do the same on the outside of the lead.
  const LAD = { m: 0.2, a: 24, b: 24 };             // the ladder track's angle and the length of its curves
  const ladder = (u) => (u <= 0 ? 0 : u < LAD.a ? LAD.m * u * u / (2 * LAD.a) : LAD.m * (u - LAD.a / 2));
  const fanOff = (k) => (u) => {                    // track k: follows the ladder, then curves off it to run GAUGE_GAP * k from the lead
    const uk = 25 * k;
    if (u <= uk) return ladder(u);
    if (u <= uk + LAD.b) return ladder(uk) + LAD.m * (u - uk) - LAD.m * (u - uk) * (u - uk) / (2 * LAD.b);
    return GAUGE_GAP * k;
  };
  const fanTrack = (xTh, k, side, xEnd) => {        // from its buffer stop (at xEnd, nearer the switch) to the throat (at xTh, by the circle)
    const off = fanOff(k), out = [], n = Math.round((xTh - xEnd) / STEP);
    for (let i = 0; i <= n; i++) { const x = lerp(xEnd, xTh, i / n); out.push(leadAt(x, side * off(xTh - x))); }
    return out;
  };
  const X_IN = xT1 - 6, X_OUT = xT1 - 16;           // the two throats on the lead, measured from the switch
  const yard = { tracks: {}, xIn: X_IN, xOut: X_OUT, xT1 };
  const slope2 = Math.tan(2 * Math.asin(LOOP_R / Math.hypot(dur.S.x - dur.C.x, dur.S.z - dur.C.z)));   // how fast the two legs draw apart
  for (let k = 1; k <= 5; k++) {
    const xEnd = Math.ceil((GAUGE_GAP * k + 7) / slope2) + 3;                 // as near the switch as the narrowing loop allows
    lay['d-k' + k] = fanTrack(X_IN, k, 1, xEnd);
    yard.tracks['k' + k] = { xEnd, xClear: X_IN - (25 * k + 30), side: 1, off: GAUGE_GAP * k, throat: X_IN };
  }
  const X_HOUSE = 122;                              // the engine house tracks all end here, under its roof
  for (let k = 1; k <= 4; k++) {
    lay['d-e' + k] = fanTrack(X_OUT, k, -1, X_HOUSE);
    yard.tracks['e' + k] = { xEnd: X_HOUSE, xClear: X_OUT - (25 * k + 30), side: -1, off: GAUGE_GAP * k, throat: X_OUT };
  }
  place.durango = {
    sw: { x: dur.S.x, z: dur.S.z }, centre: dur.C, up: dU, lead: eL, inward: mL, y: yD,
    plat: { x: at(SWITCH_BACK + DS_PLATFORM)[0], z: at(SWITCH_BACK + DS_PLATFORM)[2] },
    legIn: at(sInD),                                 // where the arriving leg leaves the line
    circleIn: [dur.T2.x, yD, dur.T2.z],              // where the arriving leg meets the circle
  };

  // ============================== the halts ==============================
  // Each has a passing track (220 m, on the right going up) and a siding for the town's supplies: a
  // short dead-end track on the left whose switch is at its upper end, so a train going up pulls past
  // and backs its cars in.
  const HALTS = [
    { id: 'rockwood', name: 'Rockwood', near: [-7300, -2350] },
    { id: 'cascade', name: 'Cascade', near: [-9925, -2382] },
    { id: 'needleton', name: 'Needleton', near: [-11700, -3180] },
  ];
  const PASS_HALF = 115, RAMP = 50, SPUR_SW = -15, SPUR_RAMP = 45, SPUR_LEN = 110;
  for (const h of HALTS) {
    // where the line runs straightest within 250 m of the named spot
    const s0 = ruler.closestS(h.near[0], h.near[1]);
    let best = s0, bend = 1e9;
    for (let s = s0 - 250; s <= s0 + 250; s += 10) {
      const a = dirAt(s - PASS_HALF), b = dirAt(s + PASS_HALF), c = dirAt(s);
      const turn = Math.acos(Math.min(1, a.x * c.x + a.z * c.z)) + Math.acos(Math.min(1, b.x * c.x + b.z * c.z)) + Math.abs(s - s0) * 0.0004;
      if (turn < bend) { bend = turn; best = s; }
    }
    h.s = best;
    const passOff = (s) => GAUGE_GAP * sm(h.s - PASS_HALF, h.s - PASS_HALF + RAMP, s) * (1 - sm(h.s + PASS_HALF - RAMP, h.s + PASS_HALF, s));
    lay[h.id + '-pass'] = along(h.s - PASS_HALF, h.s + PASS_HALF, passOff);
    const sw = h.s + SPUR_SW;                       // the siding's switch; the siding runs back down from it
    const spurOff = (s) => -GAUGE_GAP * sm(sw, sw - SPUR_RAMP, s);
    lay[h.id + '-spur'] = along(sw - SPUR_LEN, sw, spurOff);
    h.sw = sw; h.spurEnd = sw - SPUR_LEN;
    const c = at(h.s), d = dirAt(h.s);
    place[h.id] = { x: c[0], y: c[1], z: c[2], up: d, s: h.s };
  }

  // ============================== Silverton ==============================
  // The line ends on a straight laid out from point A. Along it (a = metres from A):
  //   speeder spur, S1 and S2 (the two switches of the wye, whose tail runs off to the right), the throat
  //   of the two freight tracks (which run back down on the left), then a curve to the left into the
  //   street, where two tracks end side by side.
  const sA = ruler.L - 640;
  const A = at(sA), dA = dirAt(sA), ySil = DS_POINTS[DS_POINTS.length - 1][1];
  const rA = { x: -dA.z, z: dA.x };                 // to the right, looking into town
  const silAt = (a, lat = 0, y = ySil) => [A[0] + dA.x * a + rA.x * lat, y, A[2] + dA.z * a + rA.z * lat];
  const WYE_R = 75, A_S1 = 90, A_S2 = A_S1 + 2 * WYE_R, TAIL = 135;
  const A_THROAT = A_S2 + 64, A_CURVE = A_THROAT + 46, CURVE_R = 110, CURVE_TURN = 58 * Math.PI / 180, STREET = 200;
  const silMain = (a0, a1) => { const out = [], n = Math.max(1, Math.round(Math.abs(a1 - a0) / STEP)); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push(silAt(a, 0, lerp(A[1], ySil, sm(0, 70, a)))); } return out; };
  // the two legs of the wye, each from its switch round to the foot of the tail
  const wyeLeg = (aSw, sgn) => { const out = [], n = Math.round(Math.PI / 2 * WYE_R / STEP); for (let i = 0; i <= n; i++) { const t = Math.PI / 2 * i / n; out.push(silAt(aSw + sgn * WYE_R * Math.sin(t), WYE_R * (1 - Math.cos(t)))); } return out; };
  const legS = wyeLeg(A_S1, 1), legN = wyeLeg(A_S2, -1);
  const aTail = A_S1 + WYE_R;
  const tail = (() => { const out = [], n = Math.round(TAIL / STEP); for (let i = 0; i <= n; i++) out.push(silAt(aTail, WYE_R + TAIL * i / n)); return out; })();
  lay['s-wye-south'] = join(legS, tail);
  lay['s-wye-north'] = legN;
  // the curve into the street (to the left), then the two street tracks
  const curve = (() => { const out = [], n = Math.round(CURVE_TURN * CURVE_R / STEP); for (let i = 0; i <= n; i++) { const t = CURVE_TURN * i / n; out.push(silAt(A_CURVE + CURVE_R * Math.sin(t), -CURVE_R * (1 - Math.cos(t)))); } return out; })();
  const cEnd = curve[curve.length - 1];
  const dS = { x: dA.x * Math.cos(CURVE_TURN) - rA.x * Math.sin(CURVE_TURN), z: dA.z * Math.cos(CURVE_TURN) - rA.z * Math.sin(CURVE_TURN) };   // along the street, into town
  const rS = { x: -dS.z, z: dS.x };
  const street = (lat) => { const out = [], n = Math.round(STREET / STEP); for (let i = 0; i <= n; i++) { const t = STREET * i / n, o = lat(t); out.push([cEnd[0] + dS.x * t + rS.x * o, ySil, cEnd[2] + dS.z * t + rS.z * o]); } return out; };
  const st1 = street(() => 0), st2 = street((t) => GAUGE_GAP * sm(4, 48, t));
  const st3 = street((t) => GAUGE_GAP * (sm(4, 48, t) + sm(52, 96, t)));        // the third: off the second, further to the right
  const stOf = (k) => (k === 3 ? st3 : k === 2 ? st2 : st1);
  // the freight tracks: off the main at the throat, running back down beside it on the left
  const frTrack = (k, aEnd) => { const off = fanOff(k), out = [], n = Math.round((A_THROAT - aEnd) / STEP); for (let i = 0; i <= n; i++) { const a = lerp(aEnd, A_THROAT, i / n); out.push(silAt(a, -off(A_THROAT - a))); } return out; };
  const A_FEND = A_S1 + 12;
  lay['s-f1'] = frTrack(1, A_FEND);
  lay['s-f2'] = frTrack(2, A_FEND);
  lay['s-f3'] = frTrack(3, A_FEND);                 // the extra siding: spare engines and cars, and the switcher's own place
  lay['s-street2'] = st2;
  lay['s-street3'] = st3.slice(Math.floor(50 / STEP));   // laid from where it leaves the second
  // a little spur with a tiny turntable for the track cars, before the wye, on the left
  const A_SPD = 14;
  lay['s-speeder'] = (() => { const out = []; for (let i = 0; i <= 10; i++) { const t = i / 10; out.push(silAt(A_SPD + 26 * t, -6.5 * sm(0, 1, t), lerp(A[1], ySil, sm(0, 70, A_SPD + 26 * t)))); } return out; })();
  place.silverton = {
    A: { x: A[0], z: A[2] }, into: dA, right: rA, y: ySil, s1: silAt(A_S1), s2: silAt(A_S2), throat: silAt(A_THROAT),
    tailEnd: silAt(aTail, WYE_R + TAIL), streetFrom: { x: cEnd[0], z: cEnd[2] }, street: dS, streetRight: rS, streetLen: STREET,
    fEnd: silAt(A_FEND, -GAUGE_GAP), speeder: silAt(A_SPD + 26, -6.5), aS1: A_S1, aS2: A_S2, aThroat: A_THROAT, aCurve: A_CURVE, aFend: A_FEND,
    at: (a, lat) => { const q = silAt(a, lat); return { x: q[0], z: q[2] }; },
    // the town's own measure: x to the right of the street tracks (which end at 0, 0), z on up the street beyond their ends
    town: (x, z) => { const m = lay.main, O = m[m.length - 1]; return [O[0] + rS.x * x + dS.x * z, O[2] + rS.z * x + dS.z * z]; },
  };
  // Durango's own spur and tiny turntable for the track cars: off the line just above the town, on the side away from
  // it. Its switch is at the upper end, so a car coming down the line runs straight in (as one going up does at Silverton).
  const S_SPD = SWITCH_BACK + PLAT_OUT + 215;
  lay['d-speeder'] = along(S_SPD + 26, S_SPD, (s) => 6.5 * sm(S_SPD + 26, S_SPD, s));
  place.durango.speeder = (() => { const q = lay['d-speeder'][lay['d-speeder'].length - 1]; return { x: q[0], z: q[2] }; })();
  // the laid main as one ruler for the track cars: the surveyed line as far as A, then the straight into Silverton
  const mainAt = (s) => (s <= sA ? at(s) : silAt(s - sA, 0, lerp(A[1], ySil, sm(0, 70, s - sA))));
  const mainDir = (s) => (s <= sA ? dirAt(s) : dA);
  // where a point is along that ruler, and how far to the side of it (lo..hi: where to look on the surveyed part)
  const chainOf = (x, z, lo, hi) => {
    const a = (x - A[0]) * dA.x + (z - A[2]) * dA.z;
    if (a >= 0) return { s: sA + a, off: Math.abs((x - A[0]) * rA.x + (z - A[2]) * rA.z) };
    const sc = lo == null ? ruler.closestS(x, z) : ruler.closestSIn(x, z, Math.max(0, lo), Math.min(sA, hi));
    ruler.posAt(sc, v);
    return { s: sc, off: Math.hypot(v.x - x, v.z - z) };
  };
  const speeder = {
    durango: { sw: S_SPD + 26, spur: lay['d-speeder'], beside: at(S_SPD), out: 1 },
    silverton: { sw: sA + A_SPD, spur: lay['s-speeder'], beside: silAt(A_SPD + 26), out: -1 },
  };

  // ============================== the main line, laid once ==============================
  lay.main = join(along(sOutD, sA), silMain(0, A_CURVE), curve, st1);

  // ============================== routes ==============================
  // Pieces a route can be made of. Each is a run of points with a name; `rev:` runs it the other way.
  const mainUp = (s0, s1) => along(s0, s1);         // along the surveyed line (either direction)
  const piece = {
    // Durango
    'd-arr-leg': arrLeg, 'd-round': dur.round, 'd-lead': leadOut,
    // Silverton
    's-legS': legS, 's-legN': legN, 's-tail': tail, 's-curve': curve, 's-st1': st1, 's-st2': st2, 's-st3': st3, 's-f1': lay['s-f1'], 's-f2': lay['s-f2'], 's-f3': lay['s-f3'],
  };
  const cache = new Map();
  // make (once) the path that follows these runs of points joined end to end
  function path(key, pts) {
    let t = cache.get(key);
    if (!t) {
      const few = pts.filter((_, i) => i % 20 === 0 || i === pts.length - 1);
      t = new OpenTrack(few, Math.max(64, Math.min(8192, Math.round(lenOf(pts) / 2.5))), false, { polyline: { x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), z: pts.map((q) => q[2]) } });
      TrackTable.allOpen.pop();                     // a route is not a track: nothing to draw or grade
      t.name = 'ds:' + key;
      t.__dsRoute = true;
      cache.set(key, t);
    }
    return t;
  }
  const haltById = Object.fromEntries(HALTS.map((h) => [h.id, h]));
  // the main line between two chainages, taking each halt's passing track where `via` says so
  // (via: { rockwood: 'pass', ... }); either direction
  const lineRun = (s0, s1, via = {}) => {
    const up = s1 > s0, lo = Math.min(s0, s1), hi = Math.max(s0, s1), runs = [];
    let s = lo;
    for (const h of HALTS) {
      const a = h.s - PASS_HALF, b = h.s + PASS_HALF;
      if (via[h.id] !== 'pass' || b <= lo || a >= hi) continue;
      if (a > s) runs.push(mainUp(s, a));
      runs.push(lay[h.id + '-pass']);
      s = b;
    }
    if (hi > s) runs.push(mainUp(s, hi));
    const pts = join(...runs);
    return up ? pts : rev(pts);
  };
  const stationOf = { durango: SWITCH_BACK, silverton: sA };
  const sOf = (name) => (haltById[name] ? haltById[name].s : stationOf[name]);

  const R = {
    cliffK: HIGH_LINE.k, highLine: HIGH_LINE,
    jackS: ruler.closestS(-6506, -2114),          // Jack's Station: every passenger train stops here (jackmansion.js)
    HALTS, PASS_HALF, sA, sOutD, sInD, SWITCH_BACK, xT1, X_IN, X_OUT, yard, lay, place, ruler, at, dirAt, leadAt, silAt,
    sil: { A_S1, A_S2, A_THROAT, A_CURVE, A_FEND, STREET, TAIL, WYE_R, aTail, curveLen: CURVE_TURN * CURVE_R, LADDER: 25, LADDER_CURVE: LAD.b },
    platS: { in: SWITCH_BACK + PLAT_IN, out: SWITCH_BACK + PLAT_OUT, mid: SWITCH_BACK + DS_PLATFORM },
    speederS: S_SPD, speeder, mainAt, mainDir, chainOf,
    path,
    // --- Durango ---
    // coming in: down the line from `from` (a chainage), round the loop, along the lead to 20 m short of the switch
    durangoIn: (from, via) => path('din|' + Math.round(from) + '|' + JSON.stringify(via || {}), join(lineRun(from, sInD, via), arrLeg, dur.round, leadRun(xT1, 20))),
    // going out: from the foot of the arriving leg round the circle, down the lead, onto the line and up it to `to`
    durangoOut: (to, via) => path('dout|' + Math.round(to) + '|' + JSON.stringify(via || {}), join(arrLeg.slice(-40), dur.round, leadOut, lineRun(sOutD, to, via))),
    // a yard or engine-house track: from the arriving leg round the circle to the throat, then down the track to its buffer stop
    yardTrack: (id) => {
      const t = yard.tracks[id];
      return path('dy|' + id, join(arrLeg.slice(-60), dur.round, leadRun(xT1, t.throat), rev(lay['d-' + id])));
    },
    // --- a halt's siding: up the main from 260 m below the switch to 150 m past it is on `halt main`; this is the way in ---
    // from the siding's buffer stop out through its switch and on up the main for `beyond` metres
    spur: (id, beyond = 190) => { const h = haltById[id]; return path('spur|' + id + '|' + beyond, join(lay[id + '-spur'], mainUp(h.sw, h.sw + beyond))); },
    // --- the line between places ---
    // from chainage s0 to s1 (up or down), via = which halts' passing tracks to take
    line: (s0, s1, via) => path('ln|' + Math.round(s0) + '|' + Math.round(s1) + '|' + JSON.stringify(via || {}), lineRun(s0, s1, via)),
    // --- Silverton ---
    // coming in: up the line from `from`, through the wye's two switches, round the curve, up street track 1 or 2 to its end
    silvertonIn: (from, st, via) => path('sin|' + Math.round(from) + '|' + st + '|' + JSON.stringify(via || {}), join(lineRun(from, sA, via), silMain(0, A_CURVE), curve, stOf(st))),
    // the first move of the turn: up the main from 260 m below S1, off at S1, up the south leg, out along the tail
    wyeSouth: () => path('wyeS', join(along(sA - 160, sA), silMain(0, A_S1), legS, tail)),
    // the last move: from the end of a street track back down, off at S2, round the north leg, out along the tail
    wyeNorth: (st) => path('wyeN|' + st, join(rev(stOf(st)), rev(curve), silMain(A_CURVE, A_S2), legN, tail)),
    // the north leg on its own, for an engine by itself: from 150 m up the main above S2, down to S2, round the leg, out along the tail
    // leaving: from the end of a street track down through both switches and on down the line to `to`
    silvertonOut: (st, to, via) => path('sout|' + st + '|' + Math.round(to) + '|' + JSON.stringify(via || {}), join(rev(stOf(st)), rev(curve), silMain(A_CURVE, 0), lineRun(sA, to, via))),
    // a freight track: from the end of street track 1 back down the main to the throat, then down the freight track to its buffer stop
    freightTrack: (k) => path('sf|' + k, join(rev(st1), rev(curve), silMain(A_CURVE, A_THROAT), rev(lay['s-f' + k]))),
    // the main through Silverton on its own, from 400 m below A up to the end of street track 1 (for engines running light)
    silMainUp: () => path('smain', join(along(sA - 400, sA), silMain(0, A_CURVE), curve, st1)),
    sOf,
  };
  return R;
}

// The tracks to lay, as OpenTracks (drawn and graded by the game). Call once.
export function layDsTracks(rail) {
  const out = {};
  for (const [name, pts] of Object.entries(rail.lay)) {
    const few = pts.filter((_, i) => i % 20 === 0 || i === pts.length - 1);
    const t = new OpenTrack(few, Math.max(48, Math.min(8192, Math.round(lenOf(pts) / 2.5))), false, { polyline: { x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), z: pts.map((q) => q[2]) } });
    t.name = name === 'main' ? 'silverton' : 'ds-' + name;
    out[name] = t;
  }
  return out;
}
