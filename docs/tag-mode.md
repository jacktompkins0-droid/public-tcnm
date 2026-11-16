# Tag mode

A game of tag on foot: against a bot in a Private Game, or with friends in a Multiplayer room.
Press **T** while walking (the **🏃 TAG** button on touch screens) to open the Tag menu.

## The rules (as agreed)

- **Pass-it-on tag with a timer.** One player is "it". Touching someone makes them "it".
- **A round is 3 minutes.** The winner is whoever spent the least time as "it".
- **First "it":** in a Private Game you choose (the bot by default); in Multiplayer it is picked at random from the players inside the ring.
- **A tag counts** when the tagger is within 2 m on the flat and within 2 m of height (so nobody is tagged through a roof). There is no tag button: run into them.
- **No tag-backs:** the new "it" stands frozen for 3 seconds with a count on screen.
- **On screen:** a panel at the top (time left, who is "it", each player's time as "it"), a red arrow over the tagger, and a message on every tag. At the end the panel shows the table for a few seconds.

## Play area

- A ring of 60 m radius around the spot where the round is started, drawn as one thin orange band on the ground.
- The edge is a soft wall: you slide along it and cannot cross.

## No teleporting, no rides

While you are in a round you stay on foot and at standard size.

- These keys do nothing and show a short message: G (teleport menu, including "Go to friend"), Z (taxi), Y (Liberty Bullet), K (Birthday Train), R (roadster), H (call a ride), Q (time warp), E (boarding, doors, flights, lounges, berths), and `[` `]` `-` `=` (resizing).
- Resizing is locked because run speed goes with your size. Everyone is set to the standard size (0.66) for the round and gets their own size back afterwards.
- Safety net: if you still end up on a ride (for example from an on-screen button), you are out of the round (in a Private Game the round stops). If you end up outside the ring, you are put back at the edge.

## Multiplayer

- **Data:** one small record per room, `rooms/<code>/tag`. It is written when a round starts, on each tag, when someone joins or leaves the round, and when it is stopped. Nothing is written per frame; the player positions already synced are reused.
- **The record:** `{ on, id, startAt, endAt, cx, cz, r, it, itSince, freezeUntil, seq, ms: { playerId: msAsIt }, last, by }`. A key in `ms` means that player is in the round.
- **Clock:** everyone times the round against the Firebase server clock (`.info/serverTimeOffset`).
- **Who decides a tag:** the tagger's game, in a transaction that only goes through if the round is still at the step the tagger saw. Only the current "it" writes a tag.
- **Who can start or stop:** anyone in the room. A start is refused if a round is already on.
- **Who is in:** players on foot inside the ring when the round starts are in. Anyone else sees "press T to join"; joining brings them to just inside the ring (the one jump tag allows). A late joiner starts level with the best score so far.
- **The tagger leaves** (the room, or the round by getting on a ride): after 3 seconds the remaining player first in id order becomes "it".
- **The host leaves:** nothing special, the round carries on.
- **Bot:** single-player only for now.

## The bot

- **Body:** an ordinary `Player` moved by `Player.updateWalk`, so it has exactly a player's top speed, acceleration, jump, walls (`resolveBlockers`) and ground (`groundHeightAt`). It cannot cheat.
- **Brain** (`src/tagbot.js`), 20 decisions a second:
  - It probes a fan of headings 1.4, 3.2 and 5.5 m ahead against walls, the ring and steps a player could not take, and goes the most open way toward its goal.
  - When the way is shut it picks a side and follows the obstacle round, keeping it on one hand, until the way is open and it is nearer than where it started.
  - If it has not moved for 0.7 s it sidesteps and jumps.
  - Chasing: it aims at where you will be. Fleeing: it runs away, bends its run along the ring instead of into it, and the better levels dodge when you are close.

| Level | Top speed (share of a player's sprint) | Reacts to your turns after | Aims ahead | Mistakes |
|---|---|---|---|---|
| Easy | 75% | 0.7 s | no | stops to look around every 5 to 9 s; runs to the ring before turning |
| Medium | 90% | 0.35 s | half | a short stop every 14 to 22 s |
| Hard | 100% | 0.12 s | fully | none; dodges; never pinned on the ring |

## Where the code is

| File | What |
|---|---|
| `src/tagrules.js` | The rules as pure functions on one plain object. No three.js, DOM or network. |
| `src/tagbot.js` | The bot's steering. Pure. |
| `src/tag.js` | The game: ring, arrow, panel, menu, the bot's body, the key lock, the multiplayer hand-off. |
| `src/multiplayer.js` | Added `serverNow`, `watchTag`, `tagTransaction`, `patchTag`. |
| `src/main.js` | Wiring only: create it, pass keys to it, freeze the player, call `update`, expose `TCNM.tag`. |
| `src/touchui.js`, `index.html` | The 🏃 TAG touch button; T in the key list. |
| `dev/tag-test.mjs` | Node tests for the rules and the bot: `node dev/tag-test.mjs`. |

`src/hud.js` was not changed: the tag panel and menu are built by `src/tag.js` itself.

Cost: one extra person rig (the bot), one ring mesh of 192 triangles, one 16-sided cone, three DOM elements. Nothing is created until the first round.

## What was tested

Tested (15 November 2026, local copy of the branch):

- `node dev/tag-test.mjs`: 54 checks pass. Rules: start, freeze, reach, height, ring, tag, no tag-back, scores, end of round, successor, late join. Bot in a toy world: speed caps, reaching a player, going round a 28 m wall, getting out of a dead-end pocket, staying in the ring, and that the levels rank easy < medium < hard.
- In the game, Private Game, driven through `TCNM.tag` and `TCNM.step()` with scripted play at Bandera Junction:
  - A round at each level with the player standing, chasing and fleeing. No errors thrown, nobody left the ring.
  - Bot sustained speed over one second: easy 10.0 m/s, hard 13.2 m/s; the player's sprint is 13.2 m/s.
  - A fleeing scripted player sprinting round the ring was never caught in 60 s by easy or medium and was caught once (at 28 s) by hard. A chasing scripted player caught easy four times, medium four times and hard once in 60 s.
  - A full 3-minute round to the end: result table shown, ring and bot removed, size restored.
  - The lock: G, Z, `]` did nothing during a round; G worked again after. Being put on a ride ended the round.
  - Looked at on screen: ring, arrow, panel, bot and its name, the menu. No console errors.
- Multiplayer, two tabs in a throwaway room on the real backend (names TagTestA and TagTestB; the room was deleted afterwards):
  - Firebase accepted the new record. Start, auto-join inside the ring, tag passed both ways and showed in both tabs, freeze, G blocked for the second player.
  - Leaving the round by a ride, rejoining from 400 m away with T (brought to 6 m inside the ring, score set level with the leader).
  - The tagger missing: the remaining player took over. Stop round. No console errors.

Not tested:

- Real hands on keyboard, mouse or touch. All play was scripted through the test hooks; the touch button was added but never pressed on a touch screen.
- More than two players, slow or lossy connections, and two real people racing for the same tag.
- After the multiplayer run, two small changes were made to `src/tag.js` (the missing-tagger wait now uses the real clock, and a player who left keeps their name on the table). They were loaded in a Private Game with no errors but not run again in a room.
- Other places than open ground at Bandera Junction: dense city blocks, stations with trains passing, steep ground, water, interiors and the New York pocket.
- Every on-screen button that could start a ride during a round (Store, Hangar, Drive, Build Train). They rely on the safety net, which was tested by forcing ride mode.

Known limits:

- Two players who stay touching pass "it" back and forth every 3 seconds.
- The bot does not use trains, roofs or interiors and has no map of the place: in a maze of buildings it can take a long way round.
- A tag is judged on the tagger's screen, where friends are drawn about 0.1 to 0.3 s behind where they really are.
- The ring is drawn at ground height: where it crosses a building it is hidden inside it.
