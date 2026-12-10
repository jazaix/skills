---
name: jx-new-game-skill
description: Use when building a game made from the Jazaix Baseplate starter (jx create), to change its world, parts, players, rules or rounds, to keep its tests passing, or to publish it.
---

# jx-new-game-skill: building on the Baseplate starter

Baseplate is the starter `jx create` copies: a big floor, a sky, a spawn pad and an avatar that walks.
It is multiplayer from the first run with no server code of its own: the platform's built-in room seats players,
places them on the pad, relays positions and carries chat. The whole game is static files.

It is a Vite and React app in TypeScript. The platform comes from two installed packages at one version:
`@jazaix/jx-sdk-core` and `@jazaix/jx-sdk-react`. Never add an SDK script tag or `sdkVersion` to this project.

## Make one

Ask the human for the game's name first. The name given to `jx create` becomes the game's permanent name at the
first `jx dev` or `jx publish preview`, and each account can have only a few games. Never make one up.

```bash
jx create <name-the-human-chose>                  # the empty starter
jx create <name-the-human-chose> --parts          # with two boxes, a wall and a ramp up to a platform
jx create <name-the-human-chose> --room-script    # with the smallest room script (see "Rules and rounds")
cd <name-the-human-chose>
jx dev                                            # the first run reserves the name for good
```

It needs Node `^22.18.0 || >=23.6.0` (the tests import the game's TypeScript files directly).
The name is the folder's name and the game's name: 3 to 40 characters, lowercase letters, digits and dashes.

## The folder

```
index.html              the home page at /: PLAY and the live room list
game.html               the game at /game
jx.json                 the game's id (slug), its settings and its files         <- change first
src/world/world.ts      the world as data: floor size, spawn pad, play area      <- make it yours
src/world/parts.ts      the objects placed in the world, one line each           <- make it yours
src/world/World.tsx     sky, floor, spawn pad, parts (platform components only)
src/player/Players.tsx  you and everyone else; the camera view
src/net/client.ts       the platform client, configured from /jx.config.js
src/net/join.ts         which room to join, and the room link in the address bar
src/audio/              the platform sounds this game registers (cues.ts)
src/shared/routes.ts    the URLs: /, /game
src/App.tsx             the shell: provider, loading gate, canvas
src/home/home.css       the home page's colours
test/                   the game's own tests (the platform's checks come from the packages: jx check)
vite.config.ts          the platform's Vite plugin with this game's identity
jx.json "files"         the key files: page, roomScript, dist, icon, and the pictures and levels:
                        { "page": "index.html", "roomScript": "src/room-script/main.ts", "dist": "dist" }
```

`jx.config.js` is written by `jx dev`, is git-ignored and is never committed or published. The platform answers
`/jx.config.js` on every address with that address's key and servers.

## Change the world

1. **Identity first.** `jx.json`: `slug`, and `settings` with `name` (the title), `tagline` and `description`. Keep
   the slug the same in `package.json`. The pages say `%GAME_TITLE%` and the code reads `import { game } from
   'virtual:jx-game'`: never a `GAME_TITLE` constant (an older starter keeps one in `src/shared/game.ts`: move it
   into `jx.json` `settings.name`). The icon is `files.icon`, inlined by the build: never paste one (base64 or not)
   into `index.html` or `game.html`. `npm test` tells you what you missed.
2. **The floor and the pad.** `src/world/world.ts`: `FLOOR_SIZE` (metres), `SPAWN_PAD` (position, width, depth),
   `BOUNDS` (invisible walls just inside the edge, and `floorY`, the net that puts a fallen player back on the pad).
3. **Parts.** `src/world/parts.ts` holds a list of `JxPart`. The platform draws it (`<JxParts>`) and makes it solid
   (`jxPartColliders`) from the same line, so what you see is what you bump into.

```ts
import type { JxPart } from '@jazaix/jx-sdk-react';
import { frozen } from './world.ts';

export const PARTS: readonly JxPart[] = frozen<JxPart[]>([
  { id: 'box-a', kind: 'block', position: [-8, 0, -10], size: [2, 2, 2], colour: '#3b82f6' },
  { id: 'platform', kind: 'block', position: [10, 0, -14], size: [8, 2, 8], colour: '#94a3b8' },
  { id: 'ramp', kind: 'ramp', position: [10, 0, -7], size: [4, 2, 6], rotationY: Math.PI, colour: '#22c55e' },
  { id: 'wall', kind: 'block', position: [0, 0, 12], size: [12, 3, 0.5], colour: '#e2e8f0' },
]);
```

| Field | Meaning |
|---|---|
| `id` | unique and stable |
| `kind` | `'block'` or `'ramp'` (a wall is a thin, tall block) |
| `position` | the centre of the part's base, metres; `y = 0` stands it on the floor; `-z` is ahead of a new arrival |
| `size` | width (x), height (y), depth (z), metres |
| `rotationY` | a turn about the vertical axis, radians; a ramp climbs towards `+z`, half a turn makes it climb towards `-z` |
| `colour` | `'#rrggbb'` |

At most 64 parts. Keep the list a frozen module constant; never edit it in place. `npm test` checks it against the
platform's rules (unique ids, inside the play area, clear of the spawn pad); `jxPartsProblems` from
`@jazaix/jx-sdk-react/parts/part` gives the same sentences in your own test.

A world above `y = 0`, or without the baseplate, needs `BOUNDS.floorY` below your lowest ground.

## Players

- **Camera.** `VIEW` in `src/player/Players.tsx` (first and third person views are there). Keep the camera steady:
  it must not follow the walk bob.
- **More spawn pads.** More `<JxPlayerSpawn>` in `src/world/World.tsx`, each with a stable `id` from constants in
  `world.ts`. Every client must declare exactly the same pads.
- **Tools** (something in the hand). Give `<JxPlayer>` a `loadout` in `Players.tsx`, drop `civilian`, and turn
  `ammoHud` on in `src/App.tsx`. Every effect the tool can play goes into `<JxReadyGpuWarm extras>`.
- **Health.** `vitals` on `<JxProvider>` in `src/App.tsx`.
- **Moving the player from game code** (a conveyor, a push). Not available yet as a supported hook.
- **No minimap.** `radar={false}` and `radarMap={false}` on `<JxProvider>`, together.
- **Hide your own overlays** while the platform takes the game's picture: `useJxCapture()` returns true then.

## Rules and rounds

Anything every player must agree on (a clock, rounds, scores, pickups) belongs in a **room script**: code that runs
once per room on the platform's room host. `jx create <name> --room-script` adds the smallest one:

| File | What it is |
|---|---|
| `src/room-script/main.ts` | the script, one class: `export default class MyRoom extends JxRoomScript` |
| `src/shared/room-events.ts` | the one table of messages between the page and the script |
| `src/net/room-script.ts` | the page's side of the handshake |
| `src/App.tsx` | adds `<JxRemoteScriptNet>` and a `script:catchup` loading phase |

The path is fixed (`src/room-script/main.ts`; `jx.json` `files.roomScript` names it). The class:

```ts
import { JxRoomScript } from '@jazaix/jx-sdk-core/room-script';

export default class MyRoom extends JxRoomScript {
  onStart(room) {}                  // the room starts
  onJoin(player) { return {}; }     // the return value is the joiner's catch-up
  onLeave(player) {}
  onMessage(player, msg) {}         // { name, data } from a page: check every field
  onTick(dt) {}
  onRoundEnd() { return null; }     // the round's leaderboard record: call this.endRound()
  getSnapshot() {}
}
```

`this.send(player, msg)` reaches that player only, `this.broadcast(msg)` everyone, `this.playerIdOf(player)` is the
verified account. The script's rules: no Node API, no `Date.now()` (use `this.room.now()`), no `Math.random()`, no
timers (deadlines are numbers on `this`). Drop bad input; a method that throws loses its own work. `jx check` names
a missing or misspelled lifecycle method in one line. The jx-multiplayer-skill has the whole pattern.

A game with rounds also mounts `useJxRoundReset`, releases everything a round created when it ends, and calls
`jxFreshBuild.setSafe(false)` while a round runs (the starter calls `setSafe(true)` once, because it has no rounds).

**Scores** (one key, `goals`, for all three; the jx-multiplayer-skill's Scores has the code):

- this match, on the platform's player list top right, CREW bots included: the script broadcasts its roster, the page
  calls `useJxPlayerListRows(rows)`, and `<JxProvider playerListColumns={[{ key: 'goals', label: 'Goals' }]}
  playerListSort="goals">` adds the column, most goals first;
- all time, on the game page's board: `onRoundEnd()` returns the round record with the `goals` metric and `rank:
  'goals'`, and `this.endRound()` posts it;
- the board: the script declares it, `export const BOARD = { metrics: [{ key: 'goals', agg: 'sum' }], rank:
  'goals' }`, and its columns are `jx.json` `settings.leaderboard` (`{ columns: [{ key: 'goals', label: 'Goals' }],
  rank: 'goals' }`). `this.keepPlaying()` is true while the platform keeps the room playing with crew.

`jx dev` runs the room script on this computer too, in the dev room (it prints the address to open).
`jx publish preview` publishes the script with the page, and published rooms run it: each game's script in its own isolated worker, with
a memory and time limit per tick. A room keeps the script it started with; new rooms get a new publish. Studio's
room status says only what the platform knows: believe it.

## Tests and the platform checks

```bash
npm test             # the game's own tests (memory-capped)
npm run typecheck
npm run build        # the publish build: typecheck, Vite build, then a publishability check
jx check             # the folder the way a publish checks it, plus the platform's checks
```

All three pass on a new project. Keep them green.

- **The platform's checks** ship in `@jazaix/jx-sdk-react` and `jx check` runs them, so `npm update` keeps them
  current. Never copy platform files or tests into the game folder.
- They hold what every multiplayer game mounts (the provider, the loading gate, remote players, sounds decoded
  before Play, the move to a newer build), that no key is committed and the slug matches everywhere.
- **Starter checks** hold what the empty starter leaves out (no room script, no world built in code, no tools, no
  rounds, the starter's floor and sky). When the game adds the first of those, set `"starter": false` in `jx.json`
  in that commit and add a test of your own for what the game now has. One check can be skipped by id with
  `"skipChecks": ["<id>"]` in `jx.json`; say why in the commit.

## Keep everything loaded before Play

The loading screen (`<JxLoadingScreen>`) opens Play only when every phase in `REQUIRED_PHASES` in `src/App.tsx`
is done: the player is ready, the first frame drew, every shader is compiled (`gpu:warm`), every registered sound is
decoded and the client is in a room. After Play there should be no new requests and no shader compiles.

- A new model or texture: load it inside the scene before the warm-up, so `<JxReadyGpuWarm>` compiles it.
- A new effect that appears later: add it to `<JxReadyGpuWarm extras>` so its shader is compiled up front.
- A new sound: add its platform cue name in `src/audio/cues.ts`. Registered sounds download before Play, so list
  only what can be heard.
- Your own uploaded files: `jx asset create <file>` stores them and writes `assets/<name>.asset.json`;
  `jx asset pull` downloads pinned assets into `.jx/assets/`. Not available yet: a publish does not include pinned
  assets, so ship files the game needs inside the build for now (under 10 MB each).

Performance habits: fixed-step physics with interpolated drawing (the player already does this), no allocation in
per-frame code, scenery that never moves stays static, and nothing blocks a frame on the network or on loading.

## Run and publish

```bash
jx dev               # play locally; a second private window is a second player
git commit           # commit first: a publish lists the files that are not committed
jx publish preview   # publish preview: builds, checks, uploads, prints its own link to check
jx publish preview --branch <name>   # a preview of another branch's last commit
jx publish live      # publish live from main, only when the human says so (asks once)
```

Studio's Publish preview builds the last commit, so never let the human publish while you are mid-edit: commit, or
tell them you are not done. Live comes only from the live branch (`settings.liveBranch`, `main`); on another branch
`jx publish live` offers "Merge into main and publish live". "No changes" means the build equals the newest publish.
The platform packages are plain-version pins (with `.npmrc`): update them with `jx upgrade`, then `jx install` repairs
a stale lockfile; never hand-edit `package-lock.json`, and leave jx's local kit pins out of commits.

The first `jx dev` or `jx publish preview` registers the game under the name in `jx.json`. If the platform has no dev rooms for
you yet, `jx dev` says so in one line: publish a preview with `jx publish preview` and play on the link it prints.

Every live publish records the `version` from `package.json`, and a version a live publish already had is bumped for you.
Commit that change. An open tab moves to a newer build at a moment the game calls safe.

## The game's content and pictures

The repo owns the game's content, in `jx.json`. `settings`: `name`, `tagline`, `description`, `emoji`, `howToPlay`,
`maturity`, `discord`, `roomSize`, `watchers`, `leaderboard`, `keepPlaying`, `liveBranch`. `files`: `page`,
`roomScript`, `icon`, `thumbnail` (the card), `thumbnailLight`, `mark` (the small logo), `hero` (the game page's
slideshow, a list, up to 16, GIFs allowed), `shareCard` (optional: else the platform draws the link card), `levels`.
Studio shows them read-only; only the Name and the Slug are edited there, and a Studio name change is written back
into `jx.json` at the next publish. A preview carries them; the human's live publish makes them the game's.

```bash
jx pictures                      # what is set now: addresses, sizes, what is not live yet
jx pictures <kind> <file>        # saves the file in the repo and names it in jx.json (--now also publishes it)
                                 # kinds: thumbnail, thumbnail-light, mark, icon, hero, share-card
jx pictures shot                 # the publish's 1280x720 card picture as the thumbnail
```

Files are JPEG, PNG, WebP or GIF (the icon: SVG or a square PNG), at most 5 MB, 64 to 8000 pixels a side.
**Next kit:** the picture and level files in `jx.json`, Studio's read-only view and `jx pictures` saving into the
repo land with the next kit. Until then `jx pictures thumb|mark|icon <file>` and `hero add <file...>` upload at once
and the picture goes live: ask the human first.
