// cotatv.js — Race TV: watch the TX Speedway Grand Prix's battles from your grandstand seat (the owner's ask, 9 Dec 2026: "I want
// there to be some crazy battles that you can watch happen").
//
// Sitting in a grandstand during the race, C switches the TV on and steps through its cameras:
//   BATTLE CAM  behind the closest fight near the front (cotarace.js R.battle), both cars in view
//   ONBOARD     just behind the attacking car's driver, looking down the track
//   TRACKSIDE   a camera by the track ahead of the fight, panning as the cars go by
// and then off again (back to your seat). It only moves the camera; the race runs on as it was.
import * as THREE from 'three';

const CAMS = ['BATTLE CAM', 'ONBOARD', 'TRACKSIDE'];

export function createRaceTv(getRace) {
  let on = false, cam = 0, pair = null, holdT = 0, side = null;
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), _e = new THREE.Vector3(), _l = new THREE.Vector3();
  let fresh = true;
  // the fight to follow: the race's closest battle near the front; else the leader and whoever is second
  function pick(R) {
    // the Safety Car is out: follow it with the leader right behind
    if (R.sc && R.sc.state === 'out' && !R.sc.inPit) { const ld = R.order().find((c) => !c.out && !c.gone && !c.inPit && !c.gar); if (ld) return { a: R.sc, b: ld, pos: 'sc' }; }
    if (R.battle && R.battle.a && R.battle.b && !R.battle.a.inPit && !R.battle.b.inPit) return { a: R.battle.a, b: R.battle.b, pos: R.battle.pos };
    const ord = R.order().filter((c) => !c.out && !c.gone && !c.inPit && !c.gar);
    return ord.length > 1 ? { a: ord[0], b: ord[1], pos: 1 } : ord.length ? { a: ord[0], b: ord[0], pos: 1 } : null;
  }
  const fwd = (c) => [Math.sin(c.yaw), Math.cos(c.yaw)];
  const tv = {
    get on() { return on; },
    get camName() { return CAMS[cam]; },
    get pair() { return pair; },                                // (tests: the two cars on screen)
    // can the TV be used now? (a race on track)
    live() { const R = getRace(); return !!R && (R.state === 'race' || R.state === 'finish' || R.state === 'lights' || R.state === 'grid'); },
    // C: off -> battle -> onboard -> trackside -> off
    next() { if (!on) { on = true; cam = 0; } else if (cam < CAMS.length - 1) cam++; else on = false; fresh = true; side = null; return on; },
    off() { on = false; },
    // what the screen says
    caption() {
      if (!pair) return '📺 Race TV';
      const { a, b, pos } = pair;
      if (pos === 'sc') return `📺 ${CAMS[cam]} · 🚨 Safety Car leads ${b.code} and the field`;
      return a === b ? `📺 ${CAMS[cam]} · ${a.code} leads` : `📺 ${CAMS[cam]} · ${pos === 1 ? 'for the lead' : 'for P' + pos}: ${b.code} chasing ${a.code}`;
    },
    update(dt, camera, focus) {
      const R = getRace(); if (!R) return;
      // stay on a fight a few seconds at least, so the picture does not jump about
      holdT -= dt;
      const p = pick(R);
      if (!pair || holdT <= 0 || pair.a.out || pair.b.out || pair.a.inPit || pair.b.inPit) { if (p && (!pair || p.a !== pair.a || p.b !== pair.b)) { pair = p; holdT = 8; fresh = true; side = null; } }
      if (pair && p && p.a === pair.a && p.b === pair.b) pair.pos = p.pos;
      if (pair && pair.pos === 'sc' && !(R.sc && R.sc.state === 'out')) holdT = 0;   // (the Safety Car went in: back to the racing)
      if (!pair) return;
      const { a, b } = pair, [fx, fz] = fwd(b);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2, span = Math.hypot(a.x - b.x, a.z - b.z);
      if (cam === 0) {               // behind the attacker, high enough to see both
        const back = 14 + Math.min(30, span * 0.6);
        _e.set(b.x - fx * back, b.y + 5 + span * 0.08, b.z - fz * back); _l.set(mx, my + 0.8, mz);
      } else if (cam === 1) {        // over the driver's shoulder
        _e.set(b.x - fx * 2.6, b.y + 1.35, b.z - fz * 2.6); _l.set(b.x + fx * 25, b.y + 0.6, b.z + fz * 25);
      } else {                       // a camera beside the track ahead of them (left or right by turns); a new one once they have gone past
        const ahead = side ? (side.x - b.x) * fx + (side.z - b.z) * fz : -1;
        if (!side || ahead < -35) { const lat = (Math.floor(R.clock / 7) % 2 ? 1 : -1) * 16; side = { x: b.x + fx * 70 + fz * lat, y: b.y + 3.5, z: b.z + fz * 70 - fx * lat }; fresh = true; }
        _e.set(side.x, side.y, side.z); _l.set(mx, my + 0.6, mz);
      }
      if (eye.distanceToSquared(_e) > 150 * 150) fresh = true;   // the fight has jumped away (a new pair, or the race catching up): cut, don't fly
      const k = fresh ? 1 : Math.min(1, dt * (cam === 1 ? 14 : 4));
      eye.lerp(_e, k); look.lerp(_l, fresh ? 1 : Math.min(1, dt * 8)); fresh = false;
      camera.position.copy(eye); camera.lookAt(look); focus.copy(look);
    },
  };
  return tv;
}
