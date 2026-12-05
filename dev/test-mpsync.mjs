// node dev/test-mpsync.mjs — multiplayer: the packed outfit / vehicle (src/mplook.js), and how much one player
// sends to the room (src/multiplayer.js publishPose and publishNetTrain, with Firebase swapped for a recorder).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodeLook, decodeLook, vehicleFor, tagText } from '../src/mplook.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n     ', e.message); } };

// ---------------------------------------------------------------- the packed look
const DEFAULT = { shirt: 0x2563c9, pants: 0x35415c, hatStyle: 'cap', hatColor: 0xb33927, outfit: 'pants' };
t('a plain look packs small and has no undefined', () => {
  const lk = encodeLook(DEFAULT);
  assert.deepEqual(lk, { s: 0x2563c9, p: 0x35415c, hs: 'cap', hc: 0xb33927 });
  assert.ok(JSON.stringify(lk).length < 60);
});
t('jacket, cap badge, print, held item, suitcase and size round-trip', () => {
  const look = { ...DEFAULT, print: 'shop:f1_tee', layer: { kind: 'jacket' }, layerItem: 'teamwear_mclaren_jacket', outfit: 'dress' };
  const lk = encodeLook(look, { scale: 0.8, held: 'camera', bag: true, hatLogo: 'cap_x' });
  for (const v of Object.values(lk)) assert.notEqual(v, undefined);
  const yes = () => true;
  const { look: L, extra: X } = decodeLook(JSON.parse(JSON.stringify(lk)), DEFAULT, { shirt: yes, shopItem: yes, layerItem: yes, heldItem: yes });
  assert.equal(L.outfit, 'dress');
  assert.equal(X.layerItem, 'teamwear_mclaren_jacket');
  assert.equal(X.print, 'shop:f1_tee');
  assert.equal(X.hatLogo, 'cap_x');
  assert.equal(X.held, 'camera');
  assert.equal(X.bag, true);
  assert.equal(X.scale, 0.8);
});
t('lights-out shirt wins over a print', () => {
  const lk = encodeLook({ ...DEFAULT, lightsOut: true, print: 'sc16' });
  assert.equal(lk.lo, 1); assert.equal(lk.pr, undefined);
});
t('ids this copy does not know are dropped, bad values ignored', () => {
  const no = () => false;
  const { look: L, extra: X } = decodeLook({ s: 'red', p: 0x111111, hs: 'x'.repeat(99), ly: 'nope', h: 'nope', sc: 99, pr: 5 }, DEFAULT, { shirt: no, layerItem: no, heldItem: no });
  assert.equal(L.shirt, DEFAULT.shirt); assert.equal(L.pants, 0x111111); assert.equal(L.hatStyle, 'cap');
  assert.equal(X.layerItem, null); assert.equal(X.held, null); assert.equal(X.print, null); assert.equal(X.scale, 2);
});
t('decodeLook of nothing is the default', () => {
  assert.deepEqual(decodeLook(null, DEFAULT).look, DEFAULT);
});
// ---------------------------------------------------------------- the vehicle
t('on foot: no vehicle', () => { assert.equal(vehicleFor({ mode: 'walk' }), null); });
t('street car', () => {
  const v = vehicleFor({ mode: 'car', kind: 'car', model: 'tesla', color: 0xe82127, name: 'a Red Tesla' });
  assert.deepEqual(v, { k: 'car', e: '🚗', n: 'a Red Tesla', m: 'tesla', c: 0xe82127 });
});
t('Cybercab carries the seat, sits', () => {
  const v = vehicleFor({ mode: 'fairride', kind: 'cybercab', emoji: '🚕', name: 'riding a Cybercab', seat: { x: 0.4123, y: 0.55, z: -0.2 } });
  assert.deepEqual(v.st, [0.41, 0.55, -0.2]); assert.equal(v.sit, 1); assert.equal(v.k, 'cybercab');
});
t('kart sits, train drive hidden with its train id', () => {
  assert.equal(vehicleFor({ mode: 'kart', kind: 'kart', seat: { x: 0, y: 0.5, z: -0.1 } }).sit, 1);
  const d = vehicleFor({ mode: 'drive', name: 'driving the Super Chief', hidden: true, train: 't3' });
  assert.equal(d.hid, 1); assert.equal(d.t, 't3'); assert.equal(d.e, '🚂');
});
t('a ride you lie on does not also sit', () => {
  const v = vehicleFor({ mode: 'fairride', lie: true }); assert.equal(v.lie, 1); assert.equal(v.sit, undefined);
});
t('name tag', () => {
  assert.deepEqual(tagText('Jack', null), { main: 'Jack', sub: '' });
  assert.deepEqual(tagText('Jack', { e: '🚁', n: 'flying a helicopter' }), { main: '🚁 Jack', sub: 'flying a helicopter' });
});

// ---------------------------------------------------------------- traffic: what one player sends
// multiplayer.js imports Firebase from the web; load a copy that uses a recorder instead.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tcnm-mp-'));
const writes = [];
fs.writeFileSync(path.join(tmp, 'fb-app.mjs'), 'export const initializeApp = () => ({});\n');
fs.writeFileSync(path.join(tmp, 'fb-db.mjs'), `
export const writes = globalThis.__mpWrites;
export const getDatabase = () => ({});
export const ref = (db, p) => p;
const rec = (op) => (r, v) => { writes.push({ op, path: r, bytes: JSON.stringify(v === undefined ? null : v).length, v }); return Promise.resolve(); };
export const set = rec('set'); export const update = rec('update'); export const push = rec('push');
export const get = () => Promise.resolve({ exists: () => false, val: () => null });
export const onValue = () => () => {}; export const onDisconnect = () => ({ set: () => Promise.resolve(), remove: () => Promise.resolve() });
export const remove = () => Promise.resolve(); export const query = (r) => r; export const limitToLast = () => null; export const runTransaction = () => Promise.resolve({ committed: true });
`);
fs.writeFileSync(path.join(tmp, 'firebase-config.js'), 'export const firebaseConfig = {};\n');
globalThis.__mpWrites = writes;
let src = fs.readFileSync(path.join(here, '../src/multiplayer.js'), 'utf8')
  .replace(/'https:\/\/www\.gstatic\.com\/firebasejs\/[^']*firebase-app\.js'/, "'./fb-app.mjs'")
  .replace(/'https:\/\/www\.gstatic\.com\/firebasejs\/[^']*firebase-database\.js'/, "'./fb-db.mjs'");
fs.writeFileSync(path.join(tmp, 'mp.mjs'), src);
const mp = await import(pathToFileURL(path.join(tmp, 'mp.mjs')).href);

// a fake clock: performance.now and Date.now both step with it
let clock = 1e6;
globalThis.performance = { now: () => clock };
const realDateNow = Date.now; Date.now = () => clock;
mp.attachSessionFromBoot({ mode: 'multiplayer', code: 'ABCDE', playerId: 'p_test', profileName: 'Jack', isHost: true });
writes.length = 0;

const look = encodeLook({ ...DEFAULT, layer: { kind: 'jacket' }, layerItem: 'teamwear_mclaren_jacket' }, { held: 'camera' });
function run(secs, fn) {
  const before = writes.length, b0 = writes.reduce((a, w) => a + w.bytes, 0);
  for (let f = 0; f < secs * 60; f++) { clock += 1000 / 60; fn(f / 60); }
  const n = writes.length - before, b = writes.reduce((a, w) => a + w.bytes, 0) - b0;
  return { writes: n, bytes: b, perSec: Math.round(b / secs) };
}
const standing = run(60, () => mp.publishPose({ x: 100, y: 2, z: 50, yaw: 1, mode: 'walk', look, veh: null }));
const walking = run(60, (s) => mp.publishPose({ x: 100 + s * 1.4, y: 2, z: 50, yaw: 1, mode: 'walk', look, veh: null }));
const driving = run(60, (s) => mp.publishPose({ x: 100 + s * 20, y: 2, z: 50, yaw: 1, mode: 'car', look, car: { model: 'tesla', color: 0xe82127, name: 'a Red Tesla' }, veh: vehicleFor({ mode: 'car', kind: 'car', model: 'tesla', color: 0xe82127, name: 'a Red Tesla' }) }));
console.log('pose  standing 60 s:', standing, '\n      walking  60 s:', walking, '\n      driving  60 s:', driving);
t('standing still sends only a small heartbeat (< 30 B/s)', () => { assert.ok(standing.perSec < 30, JSON.stringify(standing)); });
t('look is not re-sent while walking', () => {
  const lkWrites = writes.filter((w) => w.op === 'update' && w.v && 'lk' in w.v).length;
  assert.equal(lkWrites, 1);
});
t('no undefined in any write', () => { for (const w of writes) assert.ok(!JSON.stringify(w.v).includes('undefined')); });

// trains: one full record, then only the position
const cars = Array.from({ length: 6 }, (_, i) => ({ kind: 'consist', group: 'roster', id: 'superchief', i }));
const def = { id: 'superchief', name: 'Super Chief', color: '#c33', mainOnly: false, isBirthday: false };
const opts = { maxAccel: 0.5, maxBrake: 1, maxSpeed: 40 };
let s = 0;
const trainMoving = run(60, (sec) => { s = sec * 20; if (Math.round(sec * 60) % 7 === 0) mp.publishNetTrain('t1', { tk: 'main', s, v: 20, def, cars, opts, rev: false, flip: false, thr: 4, der: 0, driving: true, riding: false }); });
const trainStill = run(60, (sec) => { if (Math.round(sec * 60) % 7 === 0) mp.publishNetTrain('t1', { tk: 'main', s, v: 0, def, cars, opts, rev: false, flip: false, thr: 0, der: 0, driving: false, riding: false }); });
console.log('train moving 60 s:', trainMoving, '\n      still  60 s:', trainStill);
t('a train standing still sends almost nothing (< 10 B/s)', () => { assert.ok(trainStill.perSec < 10, JSON.stringify(trainStill)); });
t('a moving train sends its cars only once', () => {
  assert.equal(writes.filter((w) => w.op === 'set' && w.path.includes('netTrains') && w.v && w.v.cars).length, 1);
});
console.log('stats', mp.getNetStats());
Date.now = realDateNow;
fs.rmSync(tmp, { recursive: true, force: true });
if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nall passed');
