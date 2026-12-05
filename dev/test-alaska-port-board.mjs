// dev/test-alaska-port-board.mjs — the port schedule when the road freight is held for a long time.
//
//   node dev/test-alaska-port-board.mjs
//
// The main line to Anchorage is taken away for good after 4,000 s, so the road freight stands held at Whittier.
// No train row on the schedule may then show a time already past, and the next arrival must read "Delayed".
// (Before this test the arrival row went on showing its planned time, hours past, as "Scheduled".)
import assert from 'node:assert/strict';
import { createPort, nominalLayout } from '../src/alaska-portops.js';

let t = 0, rows = 0, delayed = 0;
const port = createPort(nominalLayout(), { seed: 907, line: { free: () => t < 4000, take() {}, release() {} } });
for (; t < 20000; t += 0.5) {
  port.step(0.5);
  if (t % 300 !== 0) continue;
  const sc = port.schedule();
  for (const r of sc.trains) {
    rows++;
    assert.ok(r.when >= sc.t - 1, `at ${sc.clock} the ${r.verb} row shows ${r.time}, which is past (${r.status})`);
    if (t > 9000 && r.verb === 'arr') { assert.match(r.status, /Delayed/, `at ${sc.clock} the next arrival reads "${r.status}"`); delayed++; }
  }
}
console.log(`ok  ${rows} train rows with the main line blocked: none shows a past time; ${delayed} late arrivals read Delayed`);
