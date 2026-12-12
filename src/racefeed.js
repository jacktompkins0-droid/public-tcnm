// racefeed.js — the live race picture: one TV camera on the TX Speedway race drawn into one texture, for any screen in the game
// (the owner's ask, 9 Dec 2026: "a live race vid while riding" the TX Speedway Express monorail; the phone app, aeroplane seat
// screens and hotel/restaurant TVs use the same feed).
//
// It runs its own Race TV (cotatv.js: the same BATTLE CAM / ONBOARD / TRACKSIDE cameras as in the grandstands, on the
// race's closest fight), stepping to the next camera every CUT seconds, on its own camera, into a 512x288 render target.
// It only draws while some screen wants it: call want() every frame a screen showing it is in view; after HOLD seconds
// with no want() it stops (release() stops it at once). before(camera) / after(camera) run round each picture (main.js
// shows the support race cars, which are drawn by distance from the player, as seen from the feed's camera). Made once in main.js as TCNM.raceFeed; main.js calls update(dt).
//   raceFeed.texture   the picture (a THREE texture; a still card until the first frame is drawn)
//   raceFeed.live()    a race is on track (the same rule as Race TV)
//   raceFeed.caption() what is on screen ('📺 BATTLE CAM · for P3: NOR chasing LEC'), or the next race when off air
//   raceFeed.camera    its camera (where the picture is drawn from)
//   raceFeed.target, raceFeed.frames   the render target and how many pictures it has had (racescreen.js copies it to 2D)
import * as THREE from 'three';
import { createRaceTv } from './cotatv.js';
import { setCullBypass } from './gfx/cull.js';

const W = 512, H = 288, FPS = 12, CUT = 12, HOLD = 0.5;

export function createRaceFeed({ renderer, scene, getRace, offAir = () => '', before = null, after = null }) {
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(48, W / H, 0.3, 900);
  const focus = new THREE.Vector3();
  const tv = createRaceTv(getRace);
  // the card shown when nothing is drawn yet or the race is off air
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const card = new THREE.CanvasTexture(cv); card.colorSpace = THREE.SRGBColorSpace;
  let cardText = null;
  function drawCard(line) {
    if (line === cardText) return; cardText = line;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b0d12'); gr.addColorStop(1, '#1d2230'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, W, 10);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#111111'; g.fillRect(i * 32, H - 14, 32, 7); g.fillStyle = i % 2 ? '#111111' : '#ffffff'; g.fillRect(i * 32, H - 7, 32, 7); }
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 40px sans-serif'; g.fillText('TX Speedway RACE TV', W / 2, 108);
    g.fillStyle = '#ffb21e'; g.font = 'bold 22px sans-serif'; g.fillText('📺 LIVE WHEN THE CARS ARE ON TRACK', W / 2, 150);
    g.fillStyle = '#d7dbe2'; g.font = '22px sans-serif'; g.fillText(line || 'Next race: see the timetable', W / 2, 200);
    card.needsUpdate = true;
  }
  drawCard(offAir());
  let wantT = 0, clock = 0, drawT = 0, cutT = CUT, drawn = false, frames = 0;
  const feed = {
    camera,
    get target() { return rt; },                                  // (racescreen.js reads the picture back for 2D screens)
    get frames() { return drawn && feed.live() ? frames : 0; },    // pictures drawn so far (0 = none to show)
    get texture() { return drawn && feed.live() ? rt.texture : card; },
    live() { return tv.live(); },
    caption() { return feed.live() ? tv.caption() : '📺 TX Speedway Race TV · ' + (offAir() || 'off air'); },
    want() { wantT = HOLD; },
    release() { wantT = 0; },
    get watching() { return wantT > 0; },
    update(dt) {
      clock += dt; wantT -= dt;
      if (wantT <= 0) return;
      if (!feed.live()) { drawn = false; if (tv.on) tv.off(); if (Math.floor(clock) !== Math.floor(clock - dt)) drawCard(offAir()); return; }
      if (!tv.on) { tv.next(); cutT = CUT; }                           // on: the battle cam, on the race's closest fight
      cutT -= dt;
      if (cutT <= 0) { cutT = CUT; if (!tv.next()) tv.next(); }      // battle -> onboard -> trackside -> (off) -> battle ...
      tv.update(dt, camera, focus);
      drawT -= dt;
      if (drawT > 0 || window.__tcnmNoRender) return;
      drawT = 1 / FPS;
      camera.updateMatrixWorld();
      const old = renderer.getRenderTarget(), sm = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false; setCullBypass(true);
      try { if (before) before(camera); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); drawn = true; frames++; }
      finally { renderer.setRenderTarget(old); setCullBypass(false); renderer.shadowMap.autoUpdate = sm; if (after) after(camera); }
    },
  };
  return feed;
}
