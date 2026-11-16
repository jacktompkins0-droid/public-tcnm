// multiplayer.js — room codes, username allowlist, live player position sync.
// Uses Firebase Realtime Database. Shared world only — never touches solo saves.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getDatabase, ref, set, update, get, onValue, onDisconnect, remove, push,
  query, limitToLast, runTransaction,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { firebaseConfig } from './firebase-config.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 4;
const PUBLISH_MS = 100;
const STALE_MS = 12000;
const CHAT_MAX_LEN = 140;
const CHAT_LIMIT = 50;
const CHAT_COOLDOWN_MS = 400;
const TRAIN_PUBLISH_MS = 120;
const TRAIN_STALE_MS = 15000;

let app = null;
let db = null;
let roomCode = null;
let playerId = null;
let profileName = null;
let isHost = false;
let unsubPlayers = null;
let unsubChat = null;
let unsubTrains = null;
let unsubTag = null;
let serverOffset = 0;
let offsetArmed = false;
let publishTimer = null;
let remoteHandler = null;
let lastPublished = 0;
let lastChatSend = 0;
let lastTrainPublish = 0;

function ensureFirebase() {
  if (db) return db;
  app = initializeApp(firebaseConfig);
  db = getDatabase(app);
  return db;
}

export function normalizeName(name) {
  return String(name || '').trim().slice(0, 20);
}

export function nameKey(name) {
  return normalizeName(name).toLowerCase();
}

function randomCode(len = 5) {
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
  return s;
}

function randomPlayerId() {
  return 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function loadProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem('tcnm_mp_profile') || '{}');
    const name = normalizeName(raw.name);
    if (name) return { name };
  } catch (e) { /* ignore */ }
  return { name: '' };
}

export function saveProfile(name) {
  const n = normalizeName(name);
  if (!n) throw new Error('Pick a profile name (1–20 letters).');
  try {
    localStorage.setItem('tcnm_mp_profile', JSON.stringify({ name: n }));
  } catch (e) { /* blocked */ }
  return n;
}

function roomRef(code) {
  return ref(ensureFirebase(), `rooms/${code}`);
}

function playersRef(code) {
  return ref(ensureFirebase(), `rooms/${code}/players`);
}

function playerRef(code, pid) {
  return ref(ensureFirebase(), `rooms/${code}/players/${pid}`);
}

function chatRef(code) {
  return ref(ensureFirebase(), `rooms/${code}/chat`);
}

function netTrainsOwnerRef(code, ownerId) {
  return ref(ensureFirebase(), `rooms/${code}/netTrains/${ownerId}`);
}

function netTrainRef(code, ownerId, trainId) {
  return ref(ensureFirebase(), `rooms/${code}/netTrains/${ownerId}/${trainId}`);
}

/** Create a private multiplayer room. Host chooses which usernames may join. */
function friendlyFirebaseError(err, action) {
  const code = err && (err.code || err.message) || '';
  const raw = String((err && err.message) || err || 'unknown error');
  if (/PERMISSION_DENIED|permission_denied/i.test(code + raw)) {
    return `${action} was blocked by the game server (permission). Try again in a few seconds, or hard-refresh (Ctrl+Shift+R).`;
  }
  if (/network|offline|Failed to fetch|unavailable/i.test(raw)) {
    return `${action} needs internet. Check your connection and try again.`;
  }
  return `${action} failed: ${raw}`;
}

export async function createRoom({ hostName, allowedNames, maxPlayers = MAX_PLAYERS }) {
  const name = normalizeName(hostName);
  if (!name) throw new Error('Create a profile name first.');
  const allowed = {};
  allowed[nameKey(name)] = name;
  for (const n of allowedNames || []) {
    const nn = normalizeName(n);
    if (nn) allowed[nameKey(nn)] = nn;
  }
  const cap = Math.min(4, Math.max(2, maxPlayers | 0 || MAX_PLAYERS));
  ensureFirebase();
  let code = randomCode();
  try {
    for (let tries = 0; tries < 8; tries++) {
      const snap = await get(roomRef(code));
      if (!snap.exists()) break;
      code = randomCode();
    }
  } catch (e) {
    // Still try to create with a fresh code if the pre-check is blocked
    code = randomCode();
  }
  const pid = randomPlayerId();
  const now = Date.now();
  try {
    await set(roomRef(code), {
      createdAt: now,
      hostName: name,
      hostId: pid,
      maxPlayers: cap,
      allowed,
      players: {
        [pid]: {
          name,
          x: 0, y: 0, z: 0, yaw: 0,
          mode: 'walk',
          updatedAt: now,
          isHost: true,
        },
      },
    });
  } catch (e) {
    throw new Error(friendlyFirebaseError(e, 'Creating the room'));
  }
  roomCode = code;
  playerId = pid;
  profileName = name;
  isHost = true;
  await armDisconnectCleanup(code, pid);
  postSystemChat(`${name} created the room`).catch(() => {});
  return { code, playerId: pid, isHost: true, profileName: name };
}

/** Join with room code. Profile name must be on the host allowlist. */
export async function joinRoom({ code, profileName: pname }) {
  const name = normalizeName(pname);
  if (!name) throw new Error('Create a profile name first.');
  const c = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 4) throw new Error('Enter the full room code.');
  ensureFirebase();
  const snap = await get(roomRef(c));
  if (!snap.exists()) throw new Error('No room with that code. Check with your friend.');
  const room = snap.val();
  const allowed = room.allowed || {};
  if (!allowed[nameKey(name)]) {
    const list = Object.values(allowed).join(', ') || '(none)';
    throw new Error(`“${name}” is not allowed in this room. Host allowed: ${list}`);
  }
  // One live seat per username (reconnect replaces old seat)
  const players = room.players || {};
  let existingId = null;
  for (const [id, p] of Object.entries(players)) {
    if (nameKey(p.name) === nameKey(name)) existingId = id;
  }
  const others = Object.values(players).filter((p) => nameKey(p.name) !== nameKey(name));
  const cap = room.maxPlayers || MAX_PLAYERS;
  if (!existingId && others.length >= cap) {
    throw new Error(`Room is full (${cap} players).`);
  }
  const pid = existingId || randomPlayerId();
  const now = Date.now();
  try {
    await set(playerRef(c, pid), {
      name,
      x: 0, y: 0, z: 0, yaw: 0,
      mode: 'walk',
      updatedAt: now,
      isHost: !!room.hostId && room.hostId === pid,
    });
  } catch (e) {
    throw new Error(friendlyFirebaseError(e, 'Joining the room'));
  }
  roomCode = c;
  playerId = pid;
  profileName = name;
  isHost = !!(room.hostId && room.hostId === pid) || nameKey(room.hostName) === nameKey(name);
  await armDisconnectCleanup(c, pid);
  postSystemChat(`${name} joined`).catch(() => {});
  return { code: c, playerId: pid, isHost, profileName: name, allowed: room.allowed };
}

/** Mark player offline when the tab closes. Never block create/join if this fails. */
async function armDisconnectCleanup(code, pid) {
  try {
    // Prefer clear (set null) — some rule setups reject remove()/onDisconnect.remove()
    await onDisconnect(playerRef(code, pid)).set(null);
  } catch (e1) {
    try {
      await onDisconnect(playerRef(code, pid)).remove();
    } catch (e2) {
      console.warn('[TCNM multiplayer] onDisconnect not armed:', e2?.message || e2);
    }
  }
  // Drop this player's shared trains when the tab closes
  try {
    await onDisconnect(netTrainsOwnerRef(code, pid)).set(null);
  } catch (e) {
    console.warn('[TCNM multiplayer] train disconnect not armed:', e?.message || e);
  }
}

/**
 * Publish (or update) one of YOUR trains so friends can see it.
 * state should be a plain JSON object (track key, s, v, car recipes, …).
 */
export function publishNetTrain(localTrainId, state) {
  if (!roomCode || !playerId || !localTrainId || !state) return;
  const now = performance.now();
  // full publishes (first spawn) skip throttle via state._force
  if (!state._force && now - lastTrainPublish < TRAIN_PUBLISH_MS) {
    // still allow; caller may batch — use soft throttle only for high-rate pose
  }
  lastTrainPublish = now;
  const payload = { ...state, ownerId: playerId, ownerName: profileName, at: Date.now() };
  delete payload._force;
  set(netTrainRef(roomCode, playerId, localTrainId), payload).catch(() => {});
}

export function removeNetTrain(localTrainId) {
  if (!roomCode || !playerId || !localTrainId) return;
  set(netTrainRef(roomCode, playerId, localTrainId), null).catch(() => {});
}

export async function clearMyNetTrains() {
  if (!roomCode || !playerId) return;
  try { await set(netTrainsOwnerRef(roomCode, playerId), null); } catch (e) { /* ignore */ }
}

/** Live list of every shared train in the room (including yours). */
export function watchNetTrains(handler) {
  if (!roomCode) return () => {};
  if (unsubTrains) {
    unsubTrains();
    unsubTrains = null;
  }
  const r = ref(ensureFirebase(), `rooms/${roomCode}/netTrains`);
  unsubTrains = onValue(r, (snap) => {
    const val = snap.val() || {};
    const list = [];
    const now = Date.now();
    for (const [ownerId, bag] of Object.entries(val)) {
      if (!bag || typeof bag !== 'object') continue;
      for (const [tid, t] of Object.entries(bag)) {
        if (!t || !t.def) continue;
        if (now - (t.at || 0) > TRAIN_STALE_MS) continue;
        list.push({
          netId: `${ownerId}/${tid}`,
          ownerId,
          localId: tid,
          ...t,
        });
      }
    }
    if (handler) handler(list);
  });
  return () => {
    if (unsubTrains) unsubTrains();
    unsubTrains = null;
  };
}

export function getPlayerId() { return playerId; }

/** Host: update which profile names may join (always includes host). */
export async function setAllowedNames(names) {
  if (!isHost || !roomCode) throw new Error('Only the host can change the allowlist.');
  const allowed = {};
  allowed[nameKey(profileName)] = profileName;
  for (const n of names || []) {
    const nn = normalizeName(n);
    if (nn) allowed[nameKey(nn)] = nn;
  }
  await update(roomRef(roomCode), { allowed });
  return allowed;
}

export function getSession() {
  return {
    mode: roomCode ? 'multiplayer' : 'solo',
    code: roomCode,
    playerId,
    profileName,
    isHost,
  };
}

export function isMultiplayerActive() {
  return !!(roomCode && playerId);
}

/** Start listening for other players. handler(playersArray) each update. */
export function watchPlayers(handler) {
  remoteHandler = handler;
  if (!roomCode) return () => {};
  if (unsubPlayers) unsubPlayers();
  unsubPlayers = onValue(playersRef(roomCode), (snap) => {
    const val = snap.val() || {};
    const now = Date.now();
    const list = [];
    for (const [id, p] of Object.entries(val)) {
      if (!p || !p.name) continue;
      if (now - (p.updatedAt || 0) > STALE_MS) continue;
      list.push({ id, ...p });
    }
    if (remoteHandler) remoteHandler(list);
  });
  return () => {
    if (unsubPlayers) unsubPlayers();
    unsubPlayers = null;
  };
}

/** Publish local pose. Call from the game loop (throttled inside).
 *  Optional `car: { model, color, name, v }` when driving a street car so friends see it. */
export function publishPose({ x, y, z, yaw, mode = 'walk', car = null }) {
  if (!roomCode || !playerId) return;
  const now = performance.now();
  if (now - lastPublished < PUBLISH_MS) return;
  lastPublished = now;
  const payload = {
    name: profileName,
    x: +x || 0,
    y: +y || 0,
    z: +z || 0,
    yaw: +yaw || 0,
    mode: mode || 'walk',
    updatedAt: Date.now(),
    isHost: !!isHost,
  };
  if (car && car.model) {
    payload.car = {
      model: String(car.model).slice(0, 20),
      color: (car.color | 0) >>> 0,
      name: String(car.name || 'car').slice(0, 40),
      v: +car.v || 0,
    };
  } else {
    // clear car when you hop out (null write removes the field in update? use empty)
    payload.car = null;
  }
  update(playerRef(roomCode, playerId), payload).catch(() => { /* transient network blip */ });
}

function sanitizeChatText(text) {
  return String(text || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MAX_LEN);
}

async function postSystemChat(text) {
  if (!roomCode) return;
  const t = sanitizeChatText(text);
  if (!t) return;
  await push(chatRef(roomCode), {
    name: 'System',
    text: t,
    at: Date.now(),
    system: true,
  });
}

/** Send a chat line to everyone in the room. */
export async function sendChatMessage(text) {
  if (!roomCode || !playerId || !profileName) throw new Error('Not in a multiplayer room.');
  const t = sanitizeChatText(text);
  if (!t) return false;
  const now = Date.now();
  if (now - lastChatSend < CHAT_COOLDOWN_MS) return false;
  lastChatSend = now;
  await push(chatRef(roomCode), {
    name: profileName,
    pid: playerId,
    text: t,
    at: now,
    system: false,
  });
  return true;
}

/** Listen for chat messages (newest last). Returns unsubscribe. */
export function watchChat(handler) {
  if (!roomCode) return () => {};
  if (unsubChat) {
    unsubChat();
    unsubChat = null;
  }
  const q = query(chatRef(roomCode), limitToLast(CHAT_LIMIT));
  unsubChat = onValue(q, (snap) => {
    const val = snap.val() || {};
    const list = Object.entries(val)
      .map(([id, m]) => ({
        id,
        name: String((m && m.name) || '???').slice(0, 20),
        text: sanitizeChatText((m && m.text) || ''),
        at: (m && m.at) || 0,
        system: !!(m && m.system),
        pid: m && m.pid,
      }))
      .filter((m) => m.text)
      .sort((a, b) => a.at - b.at);
    if (handler) handler(list);
  });
  return () => {
    if (unsubChat) unsubChat();
    unsubChat = null;
  };
}

/** Is the player currently typing in the room chat box? */
export function isChatFocused() {
  const el = document.activeElement;
  return !!(el && el.id === 'mp-chat-input');
}

/**
 * Build the floating room chat panel (multiplayer only).
 * Enter focuses the box; Enter again sends; Esc unfocuses.
 */
export function mountRoomChatUI() {
  if (!roomCode || document.getElementById('mp-chat')) return null;

  const root = document.createElement('div');
  root.id = 'mp-chat';
  root.innerHTML = `
    <div id="mp-chat-head">
      <span>💬 Room chat</span>
      <button type="button" id="mp-chat-toggle" title="Hide / show">−</button>
    </div>
    <div id="mp-chat-log" aria-live="polite"></div>
    <form id="mp-chat-form" autocomplete="off">
      <input id="mp-chat-input" type="text" maxlength="${CHAT_MAX_LEN}"
        placeholder="Message friends… (Enter)" autocomplete="off" spellcheck="true" />
      <button type="submit" id="mp-chat-send">Send</button>
    </form>
  `;
  document.body.appendChild(root);

  // Top-of-screen popup stack — new messages flash here, then stay in the log
  let popupHost = document.getElementById('mp-chat-popups');
  if (!popupHost) {
    popupHost = document.createElement('div');
    popupHost.id = 'mp-chat-popups';
    document.body.appendChild(popupHost);
  }

  const log = root.querySelector('#mp-chat-log');
  const form = root.querySelector('#mp-chat-form');
  const input = root.querySelector('#mp-chat-input');
  const toggle = root.querySelector('#mp-chat-toggle');
  let collapsed = false;
  const seenIds = new Set();
  let chatPrimed = false; // first snapshot = history only, no popups

  function showChatPopup(m) {
    if (!m || !m.text) return;
    const el = document.createElement('div');
    el.className = m.system ? 'mp-chat-popup system' : 'mp-chat-popup';
    if (m.system) {
      el.textContent = m.text;
    } else {
      const who = document.createElement('span');
      who.className = 'mp-chat-popup-who';
      who.textContent = m.name || '???';
      const body = document.createElement('span');
      body.className = 'mp-chat-popup-text';
      body.textContent = m.text;
      el.appendChild(who);
      el.appendChild(document.createTextNode(' '));
      el.appendChild(body);
    }
    popupHost.appendChild(el);
    // animate in
    requestAnimationFrame(() => { el.classList.add('show'); });
    // hold, then fade out and remove (message already lives in the log)
    const holdMs = m.system ? 2800 : 4200;
    setTimeout(() => {
      el.classList.remove('show');
      el.classList.add('hide');
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 450);
    }, holdMs);
    // keep stack short
    while (popupHost.children.length > 4) {
      popupHost.removeChild(popupHost.firstChild);
    }
  }

  function render(messages) {
    const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 24;
    log.innerHTML = '';
    for (const m of messages) {
      const row = document.createElement('div');
      row.className = m.system ? 'mp-chat-row system' : 'mp-chat-row';
      if (m.system) {
        row.textContent = m.text;
      } else {
        const who = document.createElement('span');
        who.className = 'mp-chat-who';
        who.textContent = m.name;
        const body = document.createElement('span');
        body.className = 'mp-chat-text';
        body.textContent = m.text;
        row.appendChild(who);
        row.appendChild(document.createTextNode(' '));
        row.appendChild(body);
      }
      log.appendChild(row);

      // New messages: pop at the top of the screen, then they live in the holder
      const mid = m.id || `${m.at}|${m.name}|${m.text}`;
      if (!seenIds.has(mid)) {
        seenIds.add(mid);
        if (chatPrimed) showChatPopup(m);
      }
    }
    // After first full list is applied, further updates are "new"
    if (!chatPrimed) chatPrimed = true;
    if (atBottom || messages.length < 3) log.scrollTop = log.scrollHeight;
  }

  const stop = watchChat(render);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value;
    input.value = '';
    try {
      await sendChatMessage(text);
    } catch (err) {
      const row = document.createElement('div');
      row.className = 'mp-chat-row system';
      row.textContent = 'Could not send — check internet.';
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
    }
    // keep focus so kids can keep typing
    input.focus();
  });

  toggle.addEventListener('click', () => {
    collapsed = !collapsed;
    root.classList.toggle('collapsed', collapsed);
    toggle.textContent = collapsed ? '+' : '−';
  });

  // Enter opens chat when not typing; Esc leaves the box
  window.addEventListener('keydown', (e) => {
    if (!roomCode) return;
    if (e.code === 'Enter' && !isChatFocused()
        && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) {
      // don't steal Enter from menus
      if (document.getElementById('spawn-menu') && !document.getElementById('spawn-menu').hidden) return;
      e.preventDefault();
      if (collapsed) {
        collapsed = false;
        root.classList.remove('collapsed');
        toggle.textContent = '−';
      }
      input.focus();
      return;
    }
    if (e.code === 'Escape' && isChatFocused()) {
      e.preventDefault();
      input.blur();
    }
  }, true);

  return {
    focus: () => input.focus(),
    destroy: () => {
      stop();
      if (root.parentNode) root.parentNode.removeChild(root);
    },
  };
}

// --- 🏃 tag mode (rules in tagrules.js, the game in tag.js) -------------------------
// One small record per room, rooms/<code>/tag, written only when a round starts, on each
// tag and when it stops. Positions already synced are reused: nothing is written per frame.
function tagRef(code) {
  return ref(ensureFirebase(), `rooms/${code}/tag`);
}

function armServerClock() {
  if (offsetArmed) return;
  offsetArmed = true;
  try {
    onValue(ref(ensureFirebase(), '.info/serverTimeOffset'), (snap) => { serverOffset = +snap.val() || 0; });
  } catch (e) { /* stay on the local clock */ }
}

/** The room's shared clock (ms): everyone times the round and the freeze against this. */
export function serverNow() {
  if (roomCode) armServerClock();
  return Date.now() + serverOffset;
}

/** Listen for the room's tag round. handler(record | null). Returns unsubscribe. */
export function watchTag(handler, onError) {
  if (!roomCode) return () => {};
  armServerClock();
  if (unsubTag) unsubTag();
  unsubTag = onValue(tagRef(roomCode), (snap) => handler(snap.val() || null), (err) => {
    console.warn('[TCNM multiplayer] tag listener refused:', err?.message || err);
    if (onError) onError(err);
  });
  return () => {
    if (unsubTag) unsubTag();
    unsubTag = null;
  };
}

/** Change the round only if it still looks the way this player last saw it.
 *  fn(current) returns the new record, or undefined to leave it alone. Resolves true if written. */
export async function tagTransaction(fn) {
  if (!roomCode) return false;
  try {
    const res = await runTransaction(tagRef(roomCode), fn);
    return !!res.committed;
  } catch (e) {
    console.warn('[TCNM multiplayer] tag write refused:', e?.message || e);
    return false;
  }
}

/** Small edits (join or leave the round, stop it). Keys may be paths such as 'ms/<playerId>'. */
export async function patchTag(fields) {
  if (!roomCode) return false;
  try {
    await update(tagRef(roomCode), fields);
    return true;
  } catch (e) {
    console.warn('[TCNM multiplayer] tag edit refused:', e?.message || e);
    return false;
  }
}

export async function leaveRoom() {
  if (publishTimer) {
    clearInterval(publishTimer);
    publishTimer = null;
  }
  if (unsubPlayers) {
    unsubPlayers();
    unsubPlayers = null;
  }
  if (unsubChat) {
    unsubChat();
    unsubChat = null;
  }
  if (unsubTrains) {
    unsubTrains();
    unsubTrains = null;
  }
  if (unsubTag) {
    unsubTag();
    unsubTag = null;
  }
  if (roomCode && playerId) {
    try {
      await postSystemChat(`${profileName || 'Someone'} left`);
    } catch (e) { /* ignore */ }
    try { await clearMyNetTrains(); } catch (e) { /* ignore */ }
    try { await set(playerRef(roomCode, playerId), null); } catch (e) {
      try { await remove(playerRef(roomCode, playerId)); } catch (e2) { /* ignore */ }
    }
    // Host leaving: if no players left, delete room (best-effort)
    if (isHost) {
      try {
        const snap = await get(playersRef(roomCode));
        const left = snap.val() || {};
        if (!Object.keys(left).length) await set(roomRef(roomCode), null);
      } catch (e) { /* ignore */ }
    }
  }
  roomCode = null;
  playerId = null;
  isHost = false;
}

export function attachSessionFromBoot(session) {
  if (!session || session.mode !== 'multiplayer') return null;
  roomCode = session.code;
  playerId = session.playerId;
  profileName = session.profileName;
  isHost = !!session.isHost;
  ensureFirebase();
  if (roomCode && playerId) {
    armDisconnectCleanup(roomCode, playerId);
  }
  return getSession();
}
