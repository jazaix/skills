---
name: jx-wire-skill
description: Use when a Jazaix game sends events or per-tick state (room.multicast, room.multicastLatest, jxRemoteScript.send, JxNet object events) and should keep them on the compact canonical wire (jxp1 protobuf, level 5 shaped bodies) instead of JSON, when someone asks why messages are big, why the room is "on JSON" or "below level 5", what JsonFallback / fallbackByName / receiver-level / unencodable / shapes / dyn / f64 mean, how to read __jxNet.stats().wire, how to round values for the wire (network.precision, exact), what `jx check`'s wire group or wire.compact says, how to send a match:phase heartbeat cheaply (createJxMatchPhaseFramer) or whether a game needs a .proto, and for "bandwidth is high", "the wire level is low" or "one old tab put the room on JSON", but not for snapshot or input layouts or for frame stalls that only feel like lag.
allowed-tools: Read Grep Glob Bash(node *) Bash(jx *)
---

# jx-wire-skill: you write objects; the kit compacts them

A Jazaix game sends plain objects. The platform puts them on one generic wire (protobuf, subtype `jxp1`) for every
game, with no schema, codegen or registration from the game. At receiver level 5 every object the game sends rides a
SHAPED body (a compact, self-describing binary form of the object), so nothing is JSON any more. This skill is the
rule, how to check it, and what makes a message small.

**What is live and what is coming.** The wire canon is rolled out in phases. Every section below says which parts you
can use now (marked **LIVE**) and which arrive later (marked **LATER, phase Pn**). Do not tell a developer to call
something marked LATER: it is not in the kit yet. LIVE needs the current platform packages; an older page in the room
drops it to the previous level's bytes.

## 1. The rule (platform rule, 2026-12-28)

> **Wire canon: one standard, generic, compact wire for every game.**
> 1. Every game and platform message rides jxp1 protobuf: typed by a platform mapper, by a game codec, or SHAPED (level 5). JSON inside protobuf (`NetEvent.json_fallback` 23, `RsFrame.json` 15) is a failure, allowed only while a room is below level 5 during a rollout. Every fallback is counted and shown.
> 2. No game needs a schema, codegen or registration to be compact. Nothing game-specific goes in the engine; the engine relays and retains opaque bytes only.
> 3. No committed JSON pins (`network.wire:'json'`, `JSON_ONLY_JOIN_WIRE`, `joinWire: () => null`). Every participant (page, room host, bots, recorder, runtime page) declares the current receiver level.
> 4. Send small values: numbers rounded at the source or through `network.precision` (never seeds/hashes: list them in `exact`); small integer ids, not names, in frequent events; times as room-relative or epoch values (the wire deltas them); per-tick state through `multicastLatest`; stable shapes (id-keyed maps are fine, keys that change every frame are not).
> 5. Values are never silently changed: precision is explicit and applied before any wire, so every receiver sees the same value; anything out of range escapes losslessly.
> 6. Mixed rooms keep working: a new level is used only when every connection decodes it; the worst case is today's bytes.
> 7. Verify with `__jxNet.stats().wire` (fallback 0, shapeMiss 0, rs_floor ≥ 5) and `jx check` (wire group) before every push.

**Where it stands:**
- **LIVE:** receiver level 5. Every participant declares it: the page, the room host, platform bots, the clip
  recorder, the runtime page and `jx dev`'s local room script (not yet in a game installed from npm; section 6). In a
  room where every connection reads 5, your own event names ride shaped bodies (stateless S0), platform events stay
  typed, a `match:phase` frame keeps its typed platform keys and carries every other key in a shaped remainder, and an
  unchanged heartbeat goes as a ~19 B `match:beat`. Measured on real games: One Shot Arena 0.42x and Simple Soccer
  0.49x of the level-4 game-event bytes per page.
- **LIVE:** `network.precision` / `exact` / `keys` / `events` (section 4), the dev wire badge and the `wire` console
  readout that name what holds a room below 5 (section 6), `createJxMatchPhaseFramer` (section 3), and `jx check`'s
  wire group, REPORT ONLY (section 8).
- Checks become blocking once every game passes; until then they report.
- **LATER, phase P4:** interned shapes (S1: a sender's shapes are sent once and then referred to by id, smaller
  still), the engine's retain route, `jx wire decode <capture>`, `__jxNet.wire.explain(name)`. Until then every shaped
  body is S0 and `shapeMiss` stays 0.
- **LATER, phase P6:** snapshot v2 (the engine's per-player datagram, quantised) and input v2.

## 2. How to check (LIVE)

In the browser console of a running game (dev or production build):

```js
__jxNet.resetStats();            // zero the counters before an A/B
// ...play for a minute...
const w = __jxNet.stats().wire;
w.codec;          // { mapped, fallback, fallbackBytes, fallbackByName, encodeDropped, decodeErrors, decodeDropped, encodeOversized, shapes }
w.codec.fallbackByName;   // { '<name>': count }: must be empty in a level-5 room
w.shapes;         // { frames, bytes, s0, s1, dyn, f64Values, decoded, decodeErrors, shapeMiss, latestShapeMiss, unencodable, byName }
w.shapes.byName;  // per name: { n, bytes, f64, dyn } (`rs:evt/<name>`, a JxNet `t`, or `<Message>#rest`)
w.precision;      // { state: 'none' | 'pending' | 'active' | 'invalid', unroundedWhileLoading, perSend, invalid }
w.json; w.proto;  // bytes / msgs / events per subtype, tx and rx
w.byEvent;        // per event name, both subtypes side by side
w.wire;           // the wire BEFORE room negotiation: 'json' under the default 'auto', 'proto' only when forced
```

Read it like this:
- `codec.fallback` counts frames sent as JSON inside protobuf. In a level-5 room it is 0. Keys of `fallbackByName` are
  the event name, or `<frame>/<name>` inside a remote-script frame (for example `rs:evt/match:phase`).
- A fallback in a level-5 room has one of two reasons: `receiver-level` (the room was below 5 at that moment, section
  6) or `unencodable` (the shaped encoder refused a hostile payload: depth, size). Anything else means an old build is
  sending.
- `w.wire` is not the room's wire: under the default `'auto'` it says `'json'` even when every send rides protobuf,
  because the negotiated level lives in the transport. Read what actually went out from the counters:
  `w.proto.tx.msgs` against `w.json.tx.msgs`.
- `w.json.tx.msgs` growing means whole frames went out on the JSON subtype: the room was at level 0 then (section 6),
  or the protobuf module was still loading (`w.lazy.sentJsonWhileLoading`, 1 or 2 frames at join are normal if the
  codec was not prefetched).
- `shapes.dyn` on a frequent name: its shape changes too much (section 3, stable shapes).
- `shapes.f64Values`: full 8-byte floats. A frequent name with many is the precision advisor's case (section 4).
- `decodeErrors`, `decodeDropped` or `shapes.decodeErrors` above 0: a peer sent something this build cannot read (a
  newer or broken build). Report it.

## 3. What makes a message small or large

Bytes on the wire are mostly the values you choose. At level 5:
- integers are varints (1 to 3 B for most ids and counts);
- epoch times are deltas (about 4 B instead of 13 characters or a 9 B double);
- an already-rounded decimal is a scaled integer (`12.345` is 3 B);
- a raw 17-digit double is 8 B (better than JSON, still the largest number);
- key names and the shape are in the body (S0); repeated strings cost their bytes each time until S1 (LATER, phase
  P4).

So:
- **Round numbers at the source** or with `network.precision` (section 4). Positions to millimetres, angles to
  milliradians, ratios to 2 or 3 decimals: `Math.round(v * 1000) / 1000`.
- **Ids, not names, in frequent events.** Send `by: 7`, not `by: 'PlayerName'`.
- **Times as numbers.** Room-relative ms (`room.now()`) or epoch ms, never ISO strings.
- **Per-tick state through `room.multicastLatest(name, data)`**, not `room.multicast`: latest words ride datagrams and
  a stale one is dropped instead of queued.
- **Stable shapes.** Send the same keys every time, with the same kind of value in each. An id-keyed map
  (`{ 12: {...}, 15: {...} }`) is fine; inventing new key names every frame, or a list that mixes numbers, strings and
  objects, puts values on the DYN lane.
- **Omit, don't null.** Leave a key out when it has no value.
- **Seeds, not layouts.** Send a seed and derive the layout on both sides.
- **Bounded catch-up.** The late-join catch-up is the largest reliable frame; keep it capped.
- **A `match:phase` heartbeat through the framer (LIVE).** A round game re-sends its whole `match:phase` frame every
  couple of seconds. Sent through the framer, an unchanged frame goes as a ~19 B `match:beat` and every visible change
  carries a higher `seq`:

```ts
import { createJxMatchPhaseFramer } from '@jazaix/jx-sdk-core/room-script';
const framer = createJxMatchPhaseFramer();          // one per room host (a field of the room script class)
room.multicast('match:phase', framer.frame(myFrame(s), { leader }, room.now()));
```

  A game that keeps its own `seq` uses `jxMatchPhaseFrame(base, extras, { now, seq })`. Keep the framer across a
  snapshot restore with `framer.snapshot()` and `createJxMatchPhaseFramer(snapshot)`.

Example, a ball at 20 Hz:

```ts
const r3 = (v: number) => Math.round(v * 1000) / 1000;
room.multicastLatest('ball', { x: r3(b.x), y: r3(b.y), z: r3(b.z), vx: r3(b.vx), vy: r3(b.vy), vz: r3(b.vz), by, t: room.now() });
```

## 4. Precision: when to round and when not to (LIVE)

One optional, lossy knob, applied before any wire so every receiver (JSON, level 4, level 5) sees the same value, and
never mutating your object:

```js
// the page: jx.config.js (window.__JX_CONFIG__) or, in code, before the client is made
configureJxNetPrecision({
  precision: 3,              // round every non-integer game number to 3 decimals
  exact: ['seed', 'rng'],    // keys never rounded
  keys: { hue: 2 },          // per key name, any depth
  events: { 'ball:carry': { x: 3, z: 3 } },   // per event, wins over keys
});
// the room script: a named export of its entry, read by the room host (and jx dev)
export const JX_NET_PRECISION = { precision: 3, exact: ['seed'] };
```

A new game from `jx create` has it already: `src/shared/network.ts` (`precision: 3, exact: ['seed']`), set by the page
in `src/net/client.ts` and exported by the room script. Existing games stay exact unless they opt in.

- Round: positions, velocities, angles, cosmetic ratios, anything a player only sees.
- **Never round:** seeds, hashes, random-number state, ids, money or score accumulators, anything both sides feed into
  a simulation that must agree bit for bit. List them in `exact`.
- Integers are never touched; `-0` becomes `0`.
- Per send (`{ precision }` as a third argument) is **LATER**: the SDK does not forward it yet.

## 5. JSON fallbacks (LIVE)

At level 5 a game name or an extra key is never a fallback: it rides shaped. The reasons that are left (the codec's
`FallbackReason`):

| Reason | Cause | Fix |
|---|---|---|
| `receiver-level` | Some connection in the room is below level 5 | Section 6 |
| `unencodable` | The shaped encoder refused the payload (a hostile-input cap: depth, field count, size) | Send a flatter, smaller object |
| `extra-key`, `unrepresentable`, `unmapped`, `mapper-threw` | Only in a room below 5 (the level-4 rules: a key the platform message lacks, a value that does not fit its field, a name with no mapper) | Section 6 |
| `bad-slot` | Below 5 only: a slotted platform event (a tool event) carries a `slot` that is not a non-empty string | Send the slot name as a string, or leave `slot` out |

A fallback never loses data: the frame is bigger, not wrong. `codec.encodeDropped` counts frames that could not be
encoded at all (a non-string name, data JSON cannot serialise).

## 6. Why a room is below level 5 (LIVE)

The engine floors each room at the **lowest** level any connection declares, and a connection that declares nothing
counts as level 0 (the whole room on JSON). In a dev build the wire badge says it (`wire floor 4, rs 4 < kit 5`) and,
on an engine with the WHO extension, names who: `a level-4 page (player 7)`, `the recorder`, `a bot`, `the room host`,
`engine floor cap 4`. The `wire` command of the dev console prints the same with the fallbacks by name. Usual causes:

- **An old tab** with a cached older build: it leaves, and the room upgrades on its own (the engine re-announces the
  floor on every membership change).
- **A committed JSON pin** (rule 3): `network: { wire: 'json' }`, `JSON_ONLY_JOIN_WIRE`, or `joinWire: () => null`.
  Remove it; if the game decodes game frames itself, move that code onto the kit's receive queue first (section 7).
- **`network.shapes: 'off'`** in jx.config.js: the page declares level 4 on purpose.
- **A kill switch left on:** `?jxwire=json` in the URL or `__jxNet.set({ wire: 'json' })`. Incidents only.
- **`jx dev`'s local room script** in a game installed from npm: for now it declares level 0 and says so in one line
  at start (`room-script wire level 0 (JSON): ...`), so a `jx dev` room is on JSON. A published room is not affected.

## 7. Migrating a JSON-only decoder (LIVE)

A game that reads `EVENT_GAME` payloads itself (for example with `decodeJxNetGameEvent`, which reads only the JSON
subtype) cannot follow protobuf, so it pins the room to JSON. Move those readers onto the kit:
`jxRemoteScript.on(name, fn)` for remote-script events and the JxNet object registry for object events, so one receive
queue decodes every subtype in order. Then delete the pin and its pin test. Prove it with two clients: both show
`__jxNet.stats().wire.proto.rx.msgs > 0` and the game behaves the same.

## 8. `jx check`'s wire group (LIVE, report only)

`jx check` prints the wire group for every networked game; nothing in it is an error, a warning or the exit code yet:
- **`wire.no-json-pin`**: a committed JSON pin (rule 3), with its file and line.
- **`wire.codec`**: a game codec the page does not register or the room script does not export.
- **`wire.names`**: a game event sent under a platform name with none of that platform message's keys (a collision).
- **`wire.compact`** (runtime): the room script runs on a loopback host at level 5 (2 players, 2 bots, 600 ticks) and
  every frame it sends is encoded as the room host encodes it. It says what would fail (any JSON fallback, any
  `shapeMiss`, a frame that does not decode back, DYN values on a name sent at 5 Hz or more) and warns, with the
  saving, on full-precision floats at 5 Hz or more:
  `rs:evt/ball at 20 Hz sends 4 full-precision floats per frame; network.precision 3 would save about 420 B/s`.
  A game's own test can run the same: `assertJxWireCompact({ script })` from `@jazaix/jx-sdk-react/checks`.

## 9. When a hand-written .proto is still worth it (LIVE)

Not needed for size: shaped bodies make every object compact. Worth it only for enums and semantic deltas the generic
wire cannot know about. How: `jx proto gen`, `jx proto check`, `jx proto freeze`, then
`registerJxNetGameCodec(JX_NET_GAME_CODEC)` before the client connects and a named export of the codec from the room
script entry. A registered game codec wins over shapes.

## 10. Debugging tools

- **LIVE:** `__jxNet.stats().wire` (with `shapes` and `precision`), `__jxNet.resetStats()`, `__jxNet.help()`, the dev
  wire badge and `wire` console command, `jx check`'s wire group.
- **LATER, phase P4:** `__jxNet.wire.explain(name)` (the learned layout), `jx wire decode <capture>`,
  `jx wire report`.
- **Not built yet:** a one-line in-page advisor per name; `jx check`'s wire.compact warning gives the same numbers
  today.

## 11. Troubleshooting by counter

| Counter | Meaning | Status |
|---|---|---|
| `codec.fallback`, `codec.fallbackByName` | frames sent as JSON inside protobuf, by name (0 at level 5) | LIVE |
| `codec.encodeOversized` | one event alone was over the body cap and was dropped at the sender | LIVE |
| `codec.encodeDropped` | frames that could not be encoded at all | LIVE |
| `codec.decodeErrors`, `codec.decodeDropped` | frames this build could not decode | LIVE |
| `json.tx.msgs` | whole frames on the JSON subtype (room at level 0) | LIVE |
| `shapes.dyn` | values on the self-describing lane (fix: stable keys and value kinds) | LIVE |
| `shapes.f64Values` | full-precision floats (fix: precision or rounding at the source) | LIVE |
| `shapes.unencodable` | payloads the shaped encoder refused (they rode JSON) | LIVE |
| `shapes.shapeMiss` | a reliable frame used a shape the receiver never saw (a protocol bug: report it) | LIVE, always 0 until S1 (LATER, phase P4) |
| `shapes.latestShapeMiss` | a datagram used a shape too new to read; dropped, the next word fixes it | LATER, phase P4 |

## Done checklist for a game

- [ ] No `network.wire: 'json'`, `JSON_ONLY_JOIN_WIRE`, `joinWire: () => null` or `?jxwire=` committed.
- [ ] No code reads `EVENT_GAME` payloads outside the kit's receive queue.
- [ ] Frequent events send rounded numbers (or `network.precision`), integer ids and stable keys; per-tick state uses
      `multicastLatest`; a `match:phase` heartbeat goes through the framer.
- [ ] Seeds, hashes and accumulators are never rounded (listed in `exact`).
- [ ] `jx check`'s wire group has nothing that would fail.
- [ ] After a two-client session the dev badge is empty, `__jxNet.stats().wire.codec.fallback` is 0 and `decodeErrors`
      is 0.

Related: `jx-multiplayer-skill` (rooms, the room script, events vs snapshots), `jx-new-game-skill` (a new game from
the template, which ships the precision and the framer).
