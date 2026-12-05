# Airport features: audit, fixes, tests (December 2026)

Branch `fix/airport-features`. The job: finish the airport features that were only partly done, tickets first,
bugs before anything new. This file is the log: what the audit found, what was fixed, what was run, what is left.

The big airports are Galveston (`hub_houston`, 20 gates in two concourses), Austin, San Antonio, Telluride and
Aspen (6 gates each), plus New York International (one gate, built in `src/newyork.js`).

## How the airports were tested

Everything was done in the real game in headless Chrome, the way a player does it: walking on the game's own
floors and walls (W held down, steered along a path found with the game's own collision), pressing E on the
prompt the game shows, clicking the phone's own buttons.

    node dev/airport/session.mjs start        # one Chrome, serves the repo on 127.0.0.1:8925, loads ?gfx=medium&fresh
    node dev/airport/run-trips.mjs            # the airline trips (--only name, --pics dir, --out file, --sky auto)
    node dev/airport/run-side.mjs             # rides and press-E things round the airports
    node dev/airport/reload-test.mjs          # what a reload keeps
    node dev/airport/session.mjs stop         # closes Chrome and the server
    node dev/test-tickets.mjs                 # the ticket rules on their own (no game): 110 checks

Files: `dev/airport/session.mjs` (the Chrome session), `lib.js` (walking, pressing E, the camera), `trips.js`
(the steps of a trip), `side.js` (rides and shops), `misc.js` (lounge, sleep pod, clock, G menu), `run-trips.mjs`,
`run-side.mjs`, `reload-test.mjs`.

## The audit: what was broken or half done (most visible first)

Eight more turned up only when the trips were run again after the first fixes (they sat behind bug 1 or behind
each other). They are lettered; the numbered list is the first audit.

- **A. A ticket to Galveston could land you in another city.** Galveston takes the wide jets (widebody, jumbo,
  freighter) at two of its twenty gates. A wide jet with you aboard found both taken at take-off and was sent to
  the next city instead: a San Antonio to Galveston ticket landed in Austin ("Welcome to AUSTIN!").
- **B. Galveston's far Concourse B gates could not be used.** Every airport "reached" 330 m from its checkpoint.
  The doors of B1 and B10 are 329 m out and their aeroplanes 354 m: standing at B1 you counted as having left
  the airport, security was forgotten and the gate showed no prompt.
- **C. You could not fly home from New York.** Its security point stood inside the solid terminal block: there was
  no way to it on foot, so you were never cleared.
- **D. The New York aeroplane had no prompt where you can stand.** New York has no gate door; the aeroplane is the
  gate. Prompts reach 6.5 m and were measured from the aeroplane's middle.
- **E. At your own gate, before the aeroplane was in, the door said "No aeroplane here, try another gate".**
- **F. Landing at gate 1 of Austin, San Antonio, Telluride or Aspen put you on the edge of the floor, and the end
  wall pushed you out of the building** (the door of gate 1 is on the terminal's end wall, see "Still partial").
  From outside the test walker then went round by the apron and stuck at the next jet bridge.
- **G. Galveston: an aeroplane could stand at the gate for ever with you aboard.** The fuel truck waited on the road
  for the aeroplane to leave while the aeroplane waited for the fuel truck. It also locked the service road, so
  the baggage loaders and the other truck stopped too.
- **H. With fix A, a flight with you aboard waited without a word when every gate at the far end was taken.** The
  six-gate airports have no free gate for a narrow jet 17 to 40% of the time (measured over 15 game minutes), for
  up to 145 seconds at a stretch.

1. **Boarding never opened if the Sky button was holding Day, Sunset or Night.** The ticket clock read the sky's
   hour, which stands still while the sky is held. Every ticket then sat at "boards in 25 min" for ever.
2. **Austin gate 1 had two aeroplanes parked inside each other** (the New York jet was put on gate 1 on top of the
   gate's own jet). The gate door then offered the wrong one: with a ticket for the other, it said "This is not
   your aeroplane… gate 1: right here" and you could not board.
3. **More than 30 minutes before a flight the gate said "not your aeroplane" about your own flight** (the aeroplane
   had not been picked yet, so any aeroplane at the gate counted as the wrong one).
4. **There was no ticket desk.** Tickets could only be bought on the phone. The check-in desks had no prompt at all
   unless you carried a suitcase, and then only said to buy a ticket on the phone.
5. **In multiplayer the phone was never loaded**, so a ticket was required to board and could not be bought.
6. **Connecting trip: the checked suitcase was put on the baggage belt at the airport where you change**, landside,
   and left behind when you flew on.
7. **The second flight of a connection could leave while you were still in the air on the first.** And a flight
   whose aeroplane had not reached the gate by departure time was announced as "left without you".
8. **The sleep pod jumped the clock five game hours**: every ticket you held was missed while you slept.
9. **The G (teleport) menu was hidden whenever a suitcase was checked in or on a belt** (`src/luggage.js` on `main`
   called a function that does not exist; the file is shorter and broken compared with the v57 snapshot, 18d7b5b).
10. **New York: a suitcase in your hand stopped you at security and at the aeroplane**, and New York has no bag drop.
11. **A gate jet at home posted "to AUSTIN" while standing at Austin.**
12. **The DEPARTURES board in each terminal showed made-up flight numbers** (TC1xx from the gate number) that matched
    no ticket and no row on the phone.
13. **The boarding pass read DELAYED for the first half second after booking a flight that was already boarding**,
    and a "gate change" message replaced the booking message.
14. **Telluride "airport subway": a placeholder.** A three-walled box standing on the runway; pressing E moved you
    in one jump to ten bare slabs called gates 11 to 20, where no aeroplane ever comes.
15. **San Antonio "underground": a placeholder.** Coloured boxes buried under the airfield with no way down, and a
    prompt standing on the open runway that only handed out a shirt.
16. **Badge lounges: a coloured slab and one wall.** A third "special" lounge stood across the way out of the
    security lanes.
17. **Airport controllers said a made-up gate and city** ("Cleared to Gate 14 for Galveston"), from `Math.random()`.
18. **Dead code:** a second "underground" builder pasted inside `buildCarousel()` in `src/bigairports.js` (never
    called; it used names that do not exist), and two functions that wrote a list called `__tcnm_liveFlights`
    every frame for nobody but the controller's made-up sentence.
19. **The Alpine Tram ride is one jump** from station to station (the stations, towers and cabins are there since
    the restore in PR 28; you are not carried in a cabin).
20. Smaller: the timetable can give one aeroplane two departures minutes apart (the second is then handled as a
    delay or a gate change); cargo freighters serve as passenger gate jets; the booking message is partly hidden
    behind the phone.

Files shorter on `main` than in 18d7b5b for no good reason: `src/luggage.js` (put back, see below). `src/util.js`
and `src/footpath.js` differ only by comments.

## What was fixed

| # | Fix | Files |
|---|-----|-------|
| A | A ticket is only given an aeroplane that fits the gates where it is going (the timetable posts such a one too), and a flight with you aboard waits for a gate there instead of changing city. | `src/tickets.js`, `src/main.js` |
| B | An airport with more than six gates reaches 480 m from its checkpoint (prompts, and staying through security). | `src/main.js` |
| C | New York security is a walk-through arch with an agent's desk in front of the terminal, on the way to the aeroplane. | `src/newyork.js` (airport part only) |
| D | At New York the aeroplane answers from 16 m when nothing nearer does. | `src/main.js` |
| E | At your own gate with no aeroplane yet the door says "your flight: the aeroplane is not in yet" and "This is the right gate: wait here", with the time boarding starts. | `src/main.js` |
| F | The arrival spot is kept 3 m inside the end wall. | `src/bigairports.js` |
| G | A fuel truck that waits on the road for a leaving aeroplane lets it go. | `src/baggage.js` |
| H | The waiting flight asks a jet with nobody booked on it at the far end to push back, and the captain says once why you are not moving. | `src/main.js` |
| 1 | Tickets run on the clock that never stops (`weather.state.clockT`). While the sky is held, times read "in 12 min" instead of a clock time that is not moving. | `src/tickets.js`, `src/phone.js`, `src/main.js` |
| 2 | The New York jet has its own gate at Austin (built first, gate kept for it); no other jet is sent there. The gate door picks the aeroplane your ticket is for. | `src/main.js` |
| 3 | A ticket whose aeroplane is not picked yet is "too early": the gate says when boarding starts. | `src/tickets.js`, `src/main.js` |
| 4 | **Ticket desk**: press E at any check-in island. It opens the same sale as the phone, locked to flights from this airport, titled "Ticket desk · CITY". With a ticket and no bag it checks you in; with a bag it is bag drop. The island sign reads TICKETS · BAG DROP. | `src/main.js`, `src/phone.js`, `src/terminal.js` |
| 5 | The phone is loaded in multiplayer too. | `src/boot.js` |
| 6 | On a connection the suitcase stays checked ("checked through to X") and goes on the belt only at the last airport. | `src/main.js` |
| 7 | The second flight waits while you are on the first; if the first is missed the trip is cancelled. No aeroplane at the gate at departure time is a DELAY of 10 minutes, announced, not a missed flight. An aeroplane that comes in late gives at least 8 minutes to board. | `src/tickets.js` |
| 8 | The sleep pod wakes you when boarding opens; it will not let you nap once boarding is open. | `src/tickets.js`, `src/main.js` |
| 9 | `src/luggage.js` put back from 18d7b5b: the G menu works with a checked suitcase and has a "Your suitcase" entry. | `src/luggage.js` |
| 10 | New York: security lets a suitcase through; the crew take it at the aeroplane. | `src/main.js` |
| 11 | A gate jet back at home posts its next city. | `src/main.js` |
| 12 | The DEPARTURES boards show the timetable: same numbers and gates as the phone and the tickets, your own flight first. | `src/main.js` |
| 13 | A flight that is nearly due gets its aeroplane at the moment of booking. | `src/tickets.js` |
| 14, 15 | The two placeholders that stood on runways were taken out (station box, ten slabs, buried boxes, both prompts). They are listed below as not built. | `src/bigairports.js`, `src/main.js` |
| 16 | The two badge lounges are rooms: frosted partitions on a timber base, a door with a card reader and a lit sign, a welcome desk, armchairs over low tables, a coffee counter. The walls are solid; the door stays shut and says why without the badges, and lets you in (and out) with them. The third slab across the security exit was taken out. | `src/terminal.js`, `src/bigairports.js`, `src/main.js` |
| 17 | The controller tells you your flight, gate and boarding time, or the next departure from the timetable. | `src/main.js`, `src/controllers.js` |
| 18 | Dead code removed. | `src/bigairports.js`, `src/main.js` |

Edits to the shared file `src/main.js` are all inside the airliner, ticket, suitcase and airport-prompt code.
`src/world.js` and `src/route.js` were not touched.
