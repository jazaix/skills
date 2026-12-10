---
name: jx-multiplayer-skill
description: Use when adding or changing anything in a Jazaix game that more than one player must see the same way (a ball, a score, a clock, rounds, pickups, doors, who holds what), or when two players see different things.
---

# jx-multiplayer-skill: making things shared

Every player runs the game in their own browser. Before you write a feature, decide where its state lives; that
choice decides whether two players see the same thing.

## The three places state lives

| Where | What goes there | Who is right |
|---|---|---|
| **Local**: one page only | the camera, menus, the HUD, effects, sounds, a hover glow, the aim preview | this page; nobody else needs it |
| **Shared by the platform** | each player's position, rotation, movement flags, name, look, chat | the platform's room: it relays every player and interpolates them for you |
| **Owned by the room script** | anything every player must agree on: a ball, a score, a clock, rounds, pickups, doors, who carries what | the room script, the one authority per room |

| The feature | Where |
|---|---|
| a spark when *I* hit a wall, a footstep, camera shake | local |
| my avatar walking, jumping, chatting | the platform (already done: `<JxPlayer>` sends, `<JxRemotePlayers>` draws) |
| a ball, a crate that can be pushed, a door that opens | room script |
| the score, the match clock, "round 3 of 5", the winner | room script |
| a coin that two players can reach at once | room script (one of them gets it) |

Ask: "if two players disagree about this, is the game wrong?" Yes means the room script.

A **plain page** (the SDK from a script tag, set up by `jx init`) shares players only: room scripts are not
available yet there (they need the `@jazaix/jx-sdk-core` package, as in a game made with `jx create`).

## The room script

Code that runs once per room on the platform's room host: ONE class at the fixed path `src/room-script/main.ts`
(`jx.json` `"files": { "page", "roomScript", "dist" }` names it; `jx upgrade` adds that block to an older game).
`jx create <name> --room-script` starts with the smallest one; adding one later, copy its four pieces from such a
project (the script, `src/shared/room-events.ts`, `src/net/room-script.ts`, and `src/App.tsx`'s `<JxRemoteScriptNet
script={roomScript} serverHosted handshake={ROOM_HANDSHAKE} />` and `script:catchup` phase), `"starter": false`.

```ts
import { JxRoomScript } from '@jazaix/jx-sdk-core/room-script';
export default class SockerRoom extends JxRoomScript {
  static tickHz = 20;                  // ticks a second, at most 60 (default 10)
  onStart(room) {}                     // the room starts: fields on `this` (a restart is a fresh instance)
  onJoin(player) { return {}; }        // ITS RETURN VALUE IS THE CATCH-UP the joiner receives as `catchup`
  onLeave(player) {}                   // release everything they held
  onMessage(player, msg) {}            // { name, data } from a page, in arrival order, before onTick
  onTick(dt) {}                        // the loop, dt in seconds
  onRoundEnd() { return null; }        // the round's leaderboard record (call this.endRound())
  getSnapshot() {}                     // what a restarted room gets back in onRestore(snapshot)
}
```

On `this`: `this.players` (ids in the room), `this.room.now()` (room time, ms), `this.send(player, { name, data })`
(that ONE player only), `this.broadcast({ name, data })` (every page), `this.playerIdOf(player)` (the VERIFIED
account id, null for a guest), `this.keepPlaying()` (`room.keepPlaying()`: true while the platform keeps this room
playing with crew), `this.log(...)` and `this.endRound()` (see Scores). `jx check` names a misspelled method in one
line. An older `src/remote-script/` still runs; `jx doctor` says how to move it. Studio's room status says only what
the platform knows: never tell the human the script runs when it says it does not.

### The events table

```ts
// src/shared/room-events.ts: APPEND ONLY. A name keeps its byte for ever; a byte is never reused.
export const ROOM_EVENT_BYTES = Object.freeze({
  catchup: 0x42,       // S -> C    the joiner's catch-up (the platform's name and byte)
  'room:sync': 0x60,   // C -> S    {}                  ask for the room's state
  'ball:kick': 0x61,   // C -> S    { x, z }            I reached the ball standing at (x, z): I take it
  'ball:strike': 0x62, // C -> S    { x, z, dx, dz, power }  I shot from (x, z), aiming (dx, dz)
  'ball:carry': 0x64,  // C -> S    { x, z, dx, dz }    I carry the ball: I stand at (x, z), running along (dx, dz)
  'room:state': 0x70,  // S -> one  the room's picture  the answer to room:sync
  ball: 0x71,          // S -> all  { x, y, z, vx, vy, vz, holder }
  score: 0x72,         // S -> all  { blue, red, goal }
  roster: 0x73,        // S -> all  { players: [{ id, name, bot, goals }] }   the player list's rows (see Scores)
} as const);
export const ROOM_EVENTS = defineJxRemoteScriptEvents(ROOM_EVENT_BYTES);
// Bytes are 0 to 255. Retire an event by leaving its line: a page of the old build would misread a reused byte.
```

### Rules the room host enforces

No Node API, no `require`, no `Date.now()` (use `this.room.now()`), no `Math.random()`, no timers: `jx check` and
`jx publish preview` refuse one (`jx dev` will not run it); the bundle imports nothing and stays under 512 kB.

- **Time:** deadlines are numbers on `this` (`this.endsAt = this.room.now() + 60_000`), checked in `onTick`.
- **Randomness:** keep a seed on `this` and step it, so a replay of the same messages gives the same room:

```ts
export function nextRand(s: { seed: number }): number {   // mulberry32; onStart seeds it: this.seed = room.now() | 0
  let t = (s.seed = (s.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
```
- **A method that throws loses its own work** (the tick's other messages still run). Drop bad input, never throw.

### Authority: clients ask, the script decides

A page never says "I scored" or "the ball is here". It says what its player did ("I touched the ball standing at
(x, z)"), and the script checks it against its own state.

```ts
function readKick(data: unknown): { x: number; z: number } | null {
  if (!data || typeof data !== 'object') return null;
  const { x, z } = data as Record<string, unknown>;
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > PITCH.halfX + 10 || Math.abs(z) > PITCH.halfZ + 10) return null;   // off the map: a lie or a bug
  return { x, z };
}

onMessage(player, msg) {
  if (!this.players.includes(player)) return;                       // only players in the room
  const now = this.room.now();   // the ask, then a kick
  if (msg.name === 'room:sync') { this.send(player, { name: 'room:state', data: this.picture(now) }); return; }
  const at = msg.name === 'ball:kick' ? readKick(msg.data) : null;
  if (!at) return;
  if (this.claimAt(player, at.x, at.z, now)) this.dirty = true;
  else this.send(player, { name: 'ball', data: { ...this.ball, holder: this.holder, refused: true } });   // only the asker
}

onTick(dt) {   // ...step the ball and see goals, then tell everyone, at most about 15 times a second:
  const now = this.room.now();
  if (!this.dirty || now - this.sentAt < 66) return;
  this.dirty = false; this.sentAt = now; this.broadcast({ name: 'ball', data: { ...this.ball, holder: this.holder } });
}
```

Check every field (type, finite, inside the world), a rate limit per player and the rule itself (in reach).

### Catch-up for late joiners

`onJoin` returns the whole picture a newcomer needs (the ball, who holds it, the score, the clock left), and the page
applies `catchup` and `room:state` the same way: as a full replacement, never added to what it has. Every page may
receive a catch-up when anyone joins, so applying it twice must change nothing.

```ts
onJoin(player) {
  this.endsAt ||= this.room.now() + MATCH_MS;                       // the first player starts the clock
  return this.picture(this.room.now());                             // { ball, holder, score, clock: { left } }
}
onLeave(player) {                                                   // the ball drops where it is, and every
  if (this.holder === player) this.holder = 0; delete this.lastKick[String(player)];   // per-player entry goes
}
```

Send times as "ms left" or `this.room.now()` deadlines, never a page's own clock. Connection ids are reused: for
anything kept longer (a board, a saved score) use `this.playerIdOf(player)`, the verified account (null: a guest).

## Ownership and hand-offs

One field names who holds a thing (`holder: 0` means nobody), and only the script changes it. The ball in a soccer
game: a page sends `ball:kick` when its player reaches the ball. `claimAt` gives it only if the ball is low and in
reach of where they say they stand, they are up, they did not just kick it away, and the carrier has had it a short
guard time (two players touching it in one tick do not swap it back and forth). The first valid ask in the tick wins;
the other gets a refusal. The carrier's page sends `ball:carry` a few times a second and the script moves the ball
with them (checking the speed is possible), and releases it when they go quiet or leave. A `ball:strike` counts only
from the carrier or a player in reach; the script computes the velocity from the aim and power, clamped. Any contested
thing has this shape: a pickup `takenBy` and `respawnAt`, a door `openedBy`, `closesAt`.

## Feel: instant for me, correct for everyone

- **Show my own action at once.** When I kick, my page draws the ball leaving my foot (the script's ball rule, from
  `src/shared/`) and sends the ask. A refusal puts the ball back; a confirmation is already where I drew it.
- **Correct gently.** The gap to what the script said is an offset that fades over a few frames; snap only for a big
  jump (a kick-off, a catch-up).
- **Players are already smooth.** `<JxRemotePlayers>` interpolates them; never smooth them again on top.
- **Script objects:** keep the script's latest sample and the time it arrived, and draw it rolled forward to now
  with the shared rule (a position plus a velocity is enough for a ball). Reuse the objects: no allocation per frame.
- **Never apply an event twice.** Treat messages as state ("the score is 2 : 1"), not as deltas ("+1"). Where a
  message is an action, carry a counter (`kick: 7`) and ignore one you already applied.

```ts
import { jxRemoteScript } from '@jazaix/jx-sdk-core';   // readBall checks every number: drop a bad message
const off = jxRemoteScript.on('ball', (d) => { const b = readBall(d); if (b) setSample(b, performance.now()); });
jxRemoteScript.send('ball:kick', { x, z });   // delivered to the script's next tick; off() unsubscribes
```

## Rounds and resets

- The script owns the round: its phase (`'lobby'`, `'starting'`, `'playing'`, `'roundOver'`) and its deadlines
  live on `this` and go out with the clock message. When a round ends, call `this.endRound()` (Scores, below).
- On the page, `useJxRoundReset(getPhase, subscribe)` (`@jazaix/jx-sdk-react`) runs the platform's clean slate when
  the phase goes from a round back to the lobby. `registerJxRoundReset({ resetRound() { ... } })` adds yours (returns
  the unregister): clear pools, marks and held items, but keep meshes and materials mounted so nothing compiles again.
- The script resets its own fields in the same edge: ball to the centre, score to 0 : 0, every per-round entry gone.
- **Fresh builds:** `jxFreshBuild.setSafe(false)` while a round runs and `setSafe(true)` between rounds, so an open
  tab moves to a newer build only when nothing is lost. A game without rounds calls `setSafe(true)` once.

## Scores: one key (`goals` here) for the three places a score shows

- **This match, the in-game player list** (top right): the script broadcasts `roster` when a number changes and the
  page passes the rows on. A human's id adds to their own row, any other id is a row (`isBot: true`: the CREW badge).
- **All time, the game page's board:** `onRoundEnd()` returns `{ roundId, endedAt, metrics: [{ key: 'goals', agg:
  'sum' }], rank: 'goals', players: [{ playerId: this.playerIdOf(p), metrics: { goals } }] }` (accounts only: a guest
  or a bot has no id; `null` records nothing) and `this.endRound()` posts it.
- **Declare the board** in the script, `export const BOARD = { metrics: [{ key: 'goals', agg: 'sum' }], rank: 'goals' }`
  (a publish carries it before any round). **Its columns** are `jx.json` `settings.leaderboard`: `{ columns: [{ key:
  'goals', label: 'Goals' }], rank: 'goals' }`; commit it, and the human's live publish makes it the game's.

```tsx
const SCORES = [{ key: 'goals', label: 'Goals' }] as const;   // the board's column shape: key, label, format?
<JxProvider client={client} playerListColumns={SCORES} playerListSort="goals">   // most goals first
useJxPlayerListRows(rows);   // inside it; rows checked from `roster`: [{ id, name, isBot, stats: { goals } }]
```

## Testing

Unit test the script under the platform's own runner, as the starter's `test/room-script.test.mjs` does:
```js
import { createJxRemoteScriptRunner, jxRoomScriptShape } from '@jazaix/jx-sdk-core/room-script';
import roomScript from '../src/room-script/main.ts';
assert.deepEqual(jxRoomScriptShape(roomScript).lines, []);   // every lifecycle method there and spelled right
let now = 1_700_000_000_000; const out = [];   // a fake clock and everything the script sent
const runner = createJxRemoteScriptRunner(roomScript, { now: () => now,
  send: (to, name, data) => out.push({ to, name, data }), multicast: (name, data) => out.push({ to: 'all', name, data }) });
runner.create(); runner.playerJoined(1); runner.playerJoined(2);
for (const id of [1, 2]) runner.pushClientMessage(id, 'ball:kick', { x: 0, z: 0 }); now += 100; runner.step(0.1);
// exactly one holder; the other got a refusal; junk (null, 'x', NaN) changes nothing
```

`jx dev` runs the script locally for every game that has one, rebuilds and restarts it on each save, and the address
it prints joins its room (`"localRoomScript": false` in `jx.json` turns that off for a game that runs its own room
host); published rooms run it too (a room keeps the script it started with). Open the address in **two private
windows** (two tabs of one profile are the same guest) and check:

1. Both windows see the same ball, score and clock, at the same moment.
2. Both reach the ball at once: exactly one gets it, and the other's screen corrects without a jump.
3. A third window joining late sees the current score and clock, not zeros.
4. Closing the window that holds the ball drops it for everyone; the leaver's entries are gone.
5. Reloading a window puts it back into the same room with the same picture.

## Pitfalls

| Symptom | Cause |
|---|---|
| players slowly disagree (state drift) | each page simulates on its own and nobody corrects it; the script must send the state again, at a steady rate while it moves and once when it stops |
| a score counted twice, a sound played twice | an event applied as a delta, or a catch-up added on top; send state, carry counters |
| a cheater teleports or scores from anywhere | the script trusted a position or a result; check every field against its own state |
| two pages see a different "random" result | randomness on the page; roll in the script with its seed and send the result |
| the script is refused, or a deadline never fires | `Date.now`, `Math.random` or a timer; use `this.room.now()`, the seed, deadlines on `this` |
| lag, dropped messages | messages every frame; cap the rate per player and per object (a moving ball about 15 times a second, a body the script must know about 4), round numbers, send the rest only on change. The script queues at most 1024 messages |
| a late joiner sees zeros | `onJoin` returned nothing, or the page ignores `catchup` |
| a leaver's ball floats in the air | `onLeave` did not release what they held |

## Other skills
| The task | Load |
|---|---|
| a game made with `jx create`: the world, parts, players, tests, publishing | `jx-new-game-skill` |
| an existing page brought on with `jx init` | `jx-existing-game-skill` |
| the commands, publishing, a failed run | `jx-start-skill` |
