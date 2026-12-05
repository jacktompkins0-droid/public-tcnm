// boot.js — mode select + multiplayer lobby BEFORE the big world loads.
// Private Game = your normal solo save. Multiplayer = separate shared room.
import {
  loadProfile, saveProfile, createRoom, joinRoom, normalizeName,
} from './multiplayer.js';

const STATUS = window.__loadStatus || function () {};

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function show(node) {
  const root = document.getElementById('boot-root');
  root.innerHTML = '';
  root.appendChild(node);
  root.hidden = false;
}

function hideBoot() {
  const root = document.getElementById('boot-root');
  if (root) root.hidden = true;
}

function card(title, bodyHtml) {
  return el(`
    <div class="boot-card">
      <div class="boot-brand">TCNM RAILWAY</div>
      <div class="boot-title">${title}</div>
      <div class="boot-body">${bodyHtml}</div>
    </div>
  `);
}

function modeSelect() {
  const node = card('How do you want to play?', `
    <p class="boot-lead">Your <b>Private Game</b> is only yours — friends can’t mess it up.
    <b>Multiplayer</b> is a separate shared world with room codes.</p>
    <div class="boot-actions">
      <button type="button" class="boot-btn primary" data-act="solo">🚂 Private Game</button>
      <button type="button" class="boot-btn gold" data-act="mp">👥 Multiplayer</button>
    </div>
    <p class="boot-hint">Multiplayer: 2–4 friends · room code · host picks who can join</p>
  `);
  node.querySelector('[data-act="solo"]').onclick = () => startSolo();
  node.querySelector('[data-act="mp"]').onclick = () => multiplayerHub();
  show(node);
}

function multiplayerHub() {
  const prof = loadProfile();
  const node = card('Multiplayer', `
    <label class="boot-label">Your profile name
      <input id="mp-name" class="boot-input" maxlength="20" placeholder="e.g. Jack"
        value="${escapeAttr(prof.name)}" autocomplete="nickname" />
    </label>
    <p class="boot-hint">Tell friends this exact name — the host must allow it.</p>
    <div class="boot-actions col">
      <button type="button" class="boot-btn gold" data-act="create">Create room (you’re host)</button>
      <button type="button" class="boot-btn primary" data-act="join">Join with room code</button>
      <button type="button" class="boot-btn ghost" data-act="back">← Back</button>
    </div>
    <p id="mp-err" class="boot-err" hidden></p>
  `);
  const err = node.querySelector('#mp-err');
  const nameInput = node.querySelector('#mp-name');
  function showErr(msg) {
    err.hidden = !msg;
    err.textContent = msg || '';
  }
  function getName() {
    try {
      return saveProfile(nameInput.value);
    } catch (e) {
      showErr(e.message || 'Need a profile name');
      return null;
    }
  }
  node.querySelector('[data-act="back"]').onclick = () => modeSelect();
  node.querySelector('[data-act="create"]').onclick = () => {
    const name = getName();
    if (!name) return;
    createRoomScreen(name);
  };
  node.querySelector('[data-act="join"]').onclick = () => {
    const name = getName();
    if (!name) return;
    joinRoomScreen(name);
  };
  show(node);
}

function createRoomScreen(hostName) {
  const node = card('Create multiplayer room', `
    <p class="boot-lead">You’re <b>${escapeHtml(hostName)}</b> (host). Add friends’ profile names — only they can join.</p>
    <label class="boot-label">Allowed usernames (one per line)
      <textarea id="mp-allow" class="boot-input boot-area" rows="4"
        placeholder="Sam&#10;Alex&#10;Riley">${escapeHtml(hostName)}</textarea>
    </label>
    <div class="boot-actions col">
      <button type="button" class="boot-btn gold" data-act="go">Create room & play</button>
      <button type="button" class="boot-btn ghost" data-act="back">← Back</button>
    </div>
    <p id="mp-err" class="boot-err" hidden></p>
    <p id="mp-status" class="boot-hint" hidden></p>
  `);
  const err = node.querySelector('#mp-err');
  const status = node.querySelector('#mp-status');
  node.querySelector('[data-act="back"]').onclick = () => multiplayerHub();
  node.querySelector('[data-act="go"]').onclick = async () => {
    err.hidden = true;
    status.hidden = false;
    status.textContent = 'Creating room…';
    const lines = node.querySelector('#mp-allow').value.split(/\r?\n|,/)
      .map((s) => normalizeName(s)).filter(Boolean);
    try {
      const session = await createRoom({ hostName, allowedNames: lines, maxPlayers: 4 });
      waitingRoom(session, lines);
    } catch (e) {
      status.hidden = true;
      err.hidden = false;
      err.textContent = e.message || 'Could not create room.';
    }
  };
  show(node);
}

function joinRoomScreen(profileName) {
  const node = card('Join a room', `
    <p class="boot-lead">Joining as <b>${escapeHtml(profileName)}</b>. Ask the host for the room code — and make sure they added your name.</p>
    <label class="boot-label">Room code
      <input id="mp-code" class="boot-input code" maxlength="8" placeholder="e.g. A7K2M"
        autocomplete="off" spellcheck="false" />
    </label>
    <div class="boot-actions col">
      <button type="button" class="boot-btn gold" data-act="go">Join & play</button>
      <button type="button" class="boot-btn ghost" data-act="back">← Back</button>
    </div>
    <p id="mp-err" class="boot-err" hidden></p>
    <p id="mp-status" class="boot-hint" hidden></p>
  `);
  const err = node.querySelector('#mp-err');
  const status = node.querySelector('#mp-status');
  node.querySelector('[data-act="back"]').onclick = () => multiplayerHub();
  node.querySelector('[data-act="go"]').onclick = async () => {
    err.hidden = true;
    status.hidden = false;
    status.textContent = 'Joining room…';
    try {
      const session = await joinRoom({
        code: node.querySelector('#mp-code').value,
        profileName,
      });
      await startMultiplayer(session);
    } catch (e) {
      status.hidden = true;
      err.hidden = false;
      err.textContent = e.message || 'Could not join.';
    }
  };
  show(node);
}

function waitingRoom(session, allowedList) {
  const node = card('Room ready!', `
    <p class="boot-lead">Share this code with friends:</p>
    <div class="boot-code">${escapeHtml(session.code)}</div>
    <p class="boot-hint">Allowed names: <b>${escapeHtml((allowedList || []).join(', ') || session.profileName)}</b></p>
    <p class="boot-hint">They open Multiplayer → type their profile name → Join with this code.</p>
    <div class="boot-actions col">
      <button type="button" class="boot-btn gold" data-act="play">Enter multiplayer world</button>
      <button type="button" class="boot-btn ghost" data-act="copy">Copy code</button>
    </div>
  `);
  node.querySelector('[data-act="play"]').onclick = () => startMultiplayer(session);
  node.querySelector('[data-act="copy"]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(session.code);
      node.querySelector('[data-act="copy"]').textContent = 'Copied!';
    } catch (e) {
      /* ignore */
    }
  };
  show(node);
}

function startSolo() {
  window.__TCNM_SESSION__ = { mode: 'solo' };
  hideBoot();
  STATUS('Laying track across four states… preparing airports, trams & subways…');
  import('./main.js').then(() => import('./luggage.js')).then((m) => m.startLuggageTracker()).then(() => {
    import('./phone.js').then((p) => p.initPhone());
    import('./backpack.js').then((b) => b.initBackpack());
  }).catch((e) => {
    const msg = (e && e.message ? e.message : e) + (e && e.stack ? '\n' + e.stack.split('\n').slice(0, 4).join('\n') : '');
    STATUS('⚠ Could not start the game: ' + msg, true);
  });
}

async function startMultiplayer(session) {
  window.__TCNM_SESSION__ = {
    mode: 'multiplayer',
    code: session.code,
    playerId: session.playerId,
    profileName: session.profileName,
    isHost: session.isHost,
  };
  hideBoot();
  STATUS(`Multiplayer room ${session.code} — loading shared world…`);
  try {
    await import('./main.js');
    const luggage = await import('./luggage.js');
    luggage.startLuggageTracker();
    import('./phone.js').then((p) => p.initPhone());   // (the Flights app: without it nobody in a room can get a ticket, and no ticket is no boarding)
  } catch (e) {
    STATUS('⚠ Could not start multiplayer: ' + (e && e.message ? e.message : e), true);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;',
  }[c]));
}
function escapeAttr(s) {
  return escapeHtml(s);
}

// --- boot ---
STATUS('Choose Private Game or Multiplayer…');
modeSelect();
