// node dev/test-agentjob.mjs — the Secret Agent job's rules (src/agentlevels.js), no browser.
import assert from 'node:assert/strict';
import { LEVELS, GADGETS, GADGET_ORDER, AGENT_TRAINS, planLevel, sees, pickStunTarget, levelPay, unlockedLevels, segDist } from '../src/agentlevels.js';

let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };

ok('five levels, numbered 1..5, each with a new gadget in order', () => {
  assert.equal(LEVELS.length, 5);
  LEVELS.forEach((L, i) => { assert.equal(L.n, i + 1); assert.equal(L.gadget, GADGET_ORDER[i]); assert.ok(GADGETS[L.gadget]); });
});
ok('levels get harder', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    const a = LEVELS[i - 1], b = LEVELS[i];
    assert.ok(b.baddies >= a.baddies && b.view >= a.view && b.speed >= a.speed && b.reward > a.reward, `level ${b.n}`);
  }
});
ok('special trains are real ids', () => {
  for (const L of LEVELS) if (L.train) assert.ok(AGENT_TRAINS[L.train]);
  assert.equal(LEVELS.filter((L) => L.train).length, 3);
});
ok('plans are the same every time (seeded) and inside the site', () => {
  for (const L of LEVELS) {
    const a = JSON.stringify(planLevel(L)), b = JSON.stringify(planLevel(L));
    assert.equal(a, b);
    const p = planLevel(L);
    assert.equal(p.devices.length, L.devices);
    assert.equal(p.baddies.length, L.baddies);
    for (const d of p.devices) assert.ok(Math.hypot(d.dx, d.dz) <= L.r, `device in level ${L.n}`);
    for (let i = 0; i < p.devices.length; i++) for (let j = i + 1; j < p.devices.length; j++) {
      assert.ok(Math.hypot(p.devices[i].dx - p.devices[j].dx, p.devices[i].dz - p.devices[j].dz) >= 5);
    }
    assert.equal(!!p.boss, !!L.boss);
    assert.equal(p.cameras.length, L.cameras || 0);
    assert.ok(Math.hypot(L.entry.x - L.site.x, L.entry.z - L.site.z) > L.r + 8, `entry outside level ${L.n}`);
  }
});
ok('the vault device sits inside the lasers on level 5', () => {
  const p = planLevel(LEVELS[4]);
  const v = p.devices.find((d) => d.vault);
  assert.ok(v && v.dx === 0 && v.dz === 0);
  assert.ok(p.lasers.length === 3 && p.lasers[0].r > 2);
});
ok('vision: in front sees, behind does not, close always does, cloak shrinks it', () => {
  assert.equal(sees(0, 0, 0, 0, 10, 15, 0.5), true);
  assert.equal(sees(0, 0, 0, 0, -10, 15, 0.5), false);
  assert.equal(sees(0, 0, 0, 0, -1, 15, 0.5, 1.5), true);
  assert.equal(sees(0, 0, 0, 0, 20, 15, 0.5), false);
  assert.equal(sees(0, 0, 0, 10, 2, 15, 0.5), false);
  assert.equal(sees(0, 0, 0, 0, 8, 15, 0.5, 1.5, true), false);
  assert.equal(sees(0, 0, 0, 0, 3, 15, 0.5, 1.5, true), true);
});
ok('stun aim: the camera looks along -z at yaw 0', () => {
  const list = [{ x: 0, z: -10, awake: true, id: 'ahead' }, { x: 0, z: 10, awake: true, id: 'behind' }, { x: 3, z: 0, awake: true, id: 'close' }];
  assert.equal(pickStunTarget(list.slice(0, 2), 0, 0, 0).id, 'ahead');
  assert.equal(pickStunTarget([list[1]], 0, 0, 0), null);
  assert.equal(pickStunTarget(list, 0, 0, 0).id, 'close');            // the nearest within 5 m wins
  assert.equal(pickStunTarget([{ x: 0, z: -30, awake: true }], 0, 0, 0), null);
  assert.equal(pickStunTarget([{ x: 0, z: -10, awake: false }], 0, 0, 0), null);
  assert.equal(pickStunTarget([list[1]], 0, 0, Math.PI).id, 'behind');
});
ok('pay and stars', () => {
  const L = LEVELS[1];
  assert.deepEqual([levelPay(L, { arrested: 0, total: 4, caught: 2 }).coins, levelPay(L, { arrested: 0, total: 4, caught: 2 }).stars], [300, 1]);
  const full = levelPay(L, { arrested: 4, total: 4, caught: 0 });
  assert.equal(full.stars, 3); assert.equal(full.coins, 300 + 75 + 60);
});
ok('levels open one after another', () => {
  assert.deepEqual(unlockedLevels([]), [1]);
  assert.deepEqual(unlockedLevels([1]), [1, 2]);
  assert.deepEqual(unlockedLevels([1, 2, 3, 4, 5]), [1, 2, 3, 4, 5]);
});
ok('laser distance', () => {
  assert.equal(segDist(0, 1, -1, 0, 1, 0), 1);
  assert.equal(segDist(3, 0, -1, 0, 1, 0), 2);
});
ok('no snakes', () => { assert.ok(!/snake/i.test(JSON.stringify({ LEVELS, GADGETS }))); });
console.log(`all ${n} passed`);
