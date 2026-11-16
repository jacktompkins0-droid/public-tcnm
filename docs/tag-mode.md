# Tag mode

A game of tag on foot: against a bot in a Private Game, or with friends in a Multiplayer room.
Press **T** while walking (the **🏃 TAG** button on touch screens) to open the Tag menu.

## The rules (as agreed)

- **Pass-it-on tag with a timer.** One player is "it". Touching someone makes them "it".
- **A round is 3 minutes.** The winner is whoever spent the least time as "it".
- **First "it":** in a Private Game you choose (the bot by default); in Multiplayer it is picked at random from the players inside the ring.
- **A tag counts** when the tagger is within 2 m on the flat and within 2 m of height (so nobody is tagged through a roof). There is no tag button: run into them.
- **No tag-backs:** the new "it" stands frozen for 3 seconds with a count on screen.
- **On screen:** a panel at the top (time left, who is "it", each player's time as "it"), a red arrow over the tagger, a yellow arrow on the ground in front of the tagger pointing at the nearest player they are hunting (yours when you are "it", the bot's or a friend's when they are), and a message on every tag. At the end the panel shows the table for a few seconds.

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
- **Map** (`src/tagnav.js`), added after the first version: when a round starts the ring is cut into 1.5 m squares and the map spreads out from the bot over every square a player could walk to (not through a wall, not up more than 2.2 m, not down more than 4 m), remembering each square's height. When chasing, the bot takes the shortest walk on that map to the square you are on and heads for the furthest point of it that it can reach in a straight line. Where the map has no way to you (you are on a roof or a train), it falls back to the feeling-ahead steering above. Fleeing does not use the map yet. Drawing the map took 84 ms once at the start of a round in a town with 62 buildings.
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
| `src/tagnav.js` | The bot's map of the ring and the shortest walk on it. Pure. |
| `src/tag.js` | The game: ring, arrow, panel, menu, the bot's body, the key lock, the multiplayer hand-off. |
| `src/multiplayer.js` | Added `serverNow`, `watchTag`, `tagTransaction`, `patchTag`. |
| `src/main.js` | Wiring only: create it, pass keys to it, freeze the player, call `update`, expose `TCNM.tag`. |
| `src/touchui.js`, `index.html` | The 🏃 TAG touch button; T in the key list. |
| `dev/tag-test.mjs` | Node tests for the rules and the bot: `node dev/tag-test.mjs`. |

`src/hud.js` was not changed: the tag panel and menu are built by `src/tag.js` itself.

Cost: one extra person rig (the bot), one ring mesh of 192 triangles, one 16-sided cone, one 3-triangle arrow, three DOM elements, and the map (about 80 KB of numbers, freed when the round ends). Nothing is created until the first round.

## What was tested

Tested (15 November 2026, local copy of the branch):

- `node dev/tag-test.mjs`: 70 checks pass (54 before the map was added). Rules: start, freeze, reach, height, ring, tag, no tag-back, scores, end of round, successor, late join. Bot in a toy world: speed caps, reaching a player, going round a 28 m wall, getting out of a dead-end pocket, staying in the ring, and that the levels rank easy < medium < hard.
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
- The map and the hunting arrow (added later the same day), Private Game only:
  - Node: the map leaves walls and the outside of the ring out, reports a sealed room as unreachable, and takes the hard bot through a three-wall maze in 6.5 s and 83 m, against 14.9 s and 143 m without it.
  - In the game, in the densest block of buildings within 2.5 km of the start (around x 1853, z 1812, inside Houston Union Station): with the player standing behind walls 30 to 38 m away, the bot walked 44.5 m for a 49 m map route and tagged at 6.7 s (hard), 47 m for 52 m at 7.1 s (medium), and tagged at 12.8 s on easy. Before the map the same hard case took 26.4 s and 191 m, and easy did not arrive in 40 s.
  - The yellow arrow was looked at on screen for both cases (you hunting the bot, the bot hunting you) and its heading matched the direction to the target.

Not tested:

- Real hands on keyboard, mouse or touch. All play was scripted through the test hooks; the touch button was added but never pressed on a touch screen.
- More than two players, slow or lossy connections, and two real people racing for the same tag.
- After the multiplayer run, two small changes were made to `src/tag.js` (the missing-tagger wait now uses the real clock, and a player who left keeps their name on the table). They were loaded in a Private Game with no errors but not run again in a room.
- Other places than open ground at Bandera Junction: dense city blocks, stations with trains passing, steep ground, water, interiors and the New York pocket.
- Every on-screen button that could start a ride during a round (Store, Hangar, Drive, Build Train). They rely on the safety net, which was tested by forcing ride mode.

Known limits:

- Two players who stay touching pass "it" back and forth every 3 seconds.
- The bot's map is drawn once when the round starts: it does not know about trains or anything that moves, and it only uses the map to chase, not to flee.
- The yellow arrow shows through walls and people (on purpose, so it is never hidden), and it has not been tried in a multiplayer room.
- In the later test loads the browser console showed WebGL "framebuffer is incomplete" warnings from before any round was started (the test browser pane was hidden at the time). No script errors. Not looked into.
- A tag is judged on the tagger's screen, where friends are drawn about 0.1 to 0.3 s behind where they really are.
- The ring is drawn at ground height: where it crosses a building it is hidden inside it.

## Update: no ring, tag anywhere (2026-11-16)

Michael asked for tag to be played anywhere in the game, not inside a small circle. Where this section and the text above disagree, this section is right.

- **No ring.** `TAG.RADIUS` is 0, which means no ring: nothing is drawn, nobody is held back, and a tag counts anywhere. (A round record with `r` above 0 still behaves as a ringed round.)
- **Who is in (multiplayer):** players on foot within 150 m (`TAG.NEAR`) of the starter are in from the start. Anyone else presses T to join; if they are more than 150 m from every player in the round they are brought to 20 m from one of them (a runner if there is one). That is still the only jump tag allows.
- **The bot's map follows it.** The map covers 40 m round the bot in 2 m squares and is drawn again each time the bot has moved 20 m from its centre, so it works wherever the chase goes. It is only drawn while the bot is chasing and there are buildings about; otherwise, and when you are off the map, it steers by feeling ahead, as before. (Drawing the 60 m map every 30 m cost about 125 ms each time, a visible stutter; this way it measured as below.)
- **A fleeing bot is a little slower than you** (easy 75%, medium 86%, hard 94% of a sprint), because with no ring there is nothing to corner it against. Chasing speeds are unchanged.
- Still on foot only: no teleporting and no rides during a round.
- Checked: `node dev/tag-test.mjs` 72 pass.

