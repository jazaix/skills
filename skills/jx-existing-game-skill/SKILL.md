---
name: jx-existing-game-skill
description: Use when bringing an existing three.js page or Vite game onto Jazaix, after running jx init in it, or when a page that loads the Jazaix SDK with a script tag needs rooms, other players, names or a publish.
---

# jx-existing-game-skill: an existing game on Jazaix

The goal: the game that already runs keeps running, and two players see each other in one room. Work in small
steps and play the game after each one.

This skill is for a **plain page**: a game set up by `jx init`, which loads the SDK with a script tag and uses the
global `JxSDK`. If `package.json` depends on `@jazaix/jx-sdk-core` or `@jazaix/jx-sdk-react`, stop: that is a package
project, and it must never get an SDK script tag. Load `jx-new-game-skill` instead.

## 1. Run jx init

In the game's folder (the one with `index.html`, or the Vite project root):

```bash
jx init
```

It never edits your game code, never signs in, never installs anything, and a second run changes nothing.
Each line starts with `+` (written), `=` (already right), `-` (skipped, with the reason) or `!` (yours to fix).

| It writes | What |
|---|---|
| `jx.json` | `entry`, `dir` (and `build` for a project that builds), `sdkVersion`, and the `files` block (`page`, `dist`: the game's key files). No name yet. An existing `jx.json` without `files` gets only that block |
| two script tags in the entry page | `/jx.config.js`, then `/jx-sdk/<version>/jx-sdk.js`, before the page's first script |
| `.gitignore` lines | `jx.config.js`, `.jx/`, `jx-assets.json`, the local SDK copy |
| `src/jx-globals.d.ts` (TypeScript only) | the types of the global `JxSDK` and `window.__JX_CONFIG__` |
| agent skills | in `.claude/skills` and `.agents/skills` |
| an `AGENTS.md` block | between `<!-- jx:begin -->` and `<!-- jx:end -->`; the rest of the file is yours |

The two tags, in this order:

```html
<script src="/jx.config.js"></script>
<script src="/jx-sdk/<version>/jx-sdk.js"></script>
```

The first sets `window.__JX_CONFIG__` (the game, its key, the server addresses); every address answers it with its
own, so no key or address is ever written in your code. The second defines the global `JxSDK`. Keep both. Do not
change the version by hand: it must equal `sdkVersion` in `jx.json`. Do not also import the SDK from a package.
A build tool may say the two tags cannot be bundled: that is expected.

For a Vite project, `jx dev` writes `jx.config.js` into `public/` while it runs and removes it at the end.

## 2. Run it

```bash
jx dev
```

It gets a dev session, writes the local `jx.config.js`, then starts your own dev command (`dev` in `jx.json`, else
the `dev` script of `package.json`) or serves a plain page itself, and prints the address. The first run asks for
the game's name. If the platform has no dev rooms for you yet, it says so in one line.

## 3. Hook up the SDK

After the page's own setup (a module script works too, `JxSDK` is on `window`):

```js
const { createJxClient, JX_PLAYER_SCHEMA, encodeJxPlayerInput, resolveJxPlayerName } = window.JxSDK;

const roomId = new URLSearchParams(location.search).get('room') || 'my-first-room';
const name = resolveJxPlayerName().name;

// The key and the server addresses come from /jx.config.js.
const jx = createJxClient({ schema: [...JX_PLAYER_SCHEMA] });
await jx.connect({ name, roomId });
```

Then, every frame:

```js
// Report this player.
jx.sendInput(encodeJxPlayerInput({ x: me.position.x, y: me.position.y, z: me.position.z, angle: me.rotation.y }));

// Draw everyone else (state is already interpolated).
const ids = jx.getRemoteEntityIds();
for (const id of ids) {
  const s = jx.getEntityState(id);          // has x, y, z and angle
  const avatar = avatars.get(id) ?? addAvatar(id, jx.getName(id));
  avatar.position.set(s.x, s.y, s.z);
  avatar.rotation.y = s.angle;
}
// Remove the avatars whose id is no longer in ids.
```

Reuse the avatars map and the objects in it: do not create new objects in the frame loop.

Events and state:

- `jx.on('player:joined', handler)`, `jx.on('chat:message', handler)`, `jx.on('network:snapshot', handler)`
- `jx.subscribe(listener)`: the connection state (connecting, connected, disconnected, an error)
- `jx.getName(id)`: a player's display name

## 4. Names

- **The game's name** is asked once, by the first `jx dev` or `jx publish preview`, and written into `jx.json` as `slug`. It is
  3 to 40 characters (lowercase letters, digits, dashes, starting with a letter) and is permanent: let the human
  choose it. `jx link <name>` connects the folder to a game they already own.
- **A player's name**: `resolveJxPlayerName().name` gives the signed-in account's name, else the stored guest name,
  else a guest name from the platform. Show other players' names with `jx.getName(id)`.

## 5. Multiplayer basics

- Two players are together only when they use the same room id. Put it in the address (`?room=<id>`) so a link
  shares the room.
- To test, open the game in a second private window (two tabs of one browser profile are the same guest).
- The positions you send are what others see. Send this player's state every frame and let the SDK interpolate
  the others; do not smooth them again on top.
- Anything every player must agree on (scores, a clock, pickups) needs a room script. Not available yet for a
  plain page: it needs the `@jazaix/jx-sdk-core` package, as in a game made with `jx create` (see `jx-multiplayer-skill`).

## 6. Load everything before Play

Players notice a hitch the first time something appears. Before the player can move:

- Load every model, texture and sound behind a loading screen (three.js `LoadingManager` tells you when all are
  in).
- Compile every shader: add everything to the scene once and call `renderer.compile(scene, camera)`, including
  effects that appear later.
- Decode sounds up front (`AudioContext.decodeAudioData`).
- After Play: no new requests and no shader compiles.

And keep the frame smooth: simulate on a fixed timestep and draw interpolated state, never block a frame on the
network or on loading, and keep the camera steady (it does not follow a walk bob).

## 7. Check and publish

```bash
jx check             # errors stop a publish; warnings are advice
git commit           # commit first: a publish lists the files that are not committed
jx publish preview   # publish preview: builds, checks, uploads, prints its own link to check
jx publish live      # publish live from main, only when the human says so (asks once)
```

Never let the human publish while you are mid-edit: commit, or tell them you are not done. Previews come from any
branch (`jx publish preview --branch <name>`); live comes only from the live branch (`jx.json` `settings.liveBranch`,
`main`). Folder paths never leave this computer.

`check` fails when the tags are missing, in the wrong order or at another version than `jx.json` pins, when the
output holds a second SDK or two copies of three.js or React, and when a key is written into a file that would
be published.

The repo owns the game's content: `jx.json` `settings` (name is the title, tagline, description, roomSize,
leaderboard, liveBranch and the rest) and `files` (the icon, thumbnail, mark, hero list, optional shareCard). Studio
shows them read-only; only the Name and the Slug are edited there. `jx pictures <kind> <file>` saves a picture in the
repo and names it in `jx.json` (`--now` also publishes it); JPEG, PNG, WebP or GIF, at most 5 MB, up to 16 hero
entries. **Next kit:** until it lands, `jx pictures` uploads at once and the picture goes live: ask the human first.

Not available yet: the platform does not serve the SDK file on published addresses. Until it does, `jx check`
warns `sdk_not_served`, `jx publish preview` keeps the upload a preview, and `jx publish live` stops with `sdk_not_served` and
leaves the live publish unchanged. That is expected, not a bug in the game.

## Common problems

Run `jx doctor` in the game's folder first: one line per check, and under each problem the one thing to do.

| What you see | What it means |
|---|---|
| `JxSDK is not defined` | the game's script runs before the SDK tag, or the tag was removed |
| the config is empty in the page | `/jx.config.js` did not load: start the game with `jx dev`, not another server |
| `check` says nothing uses the SDK | the page loads it but never calls it: step 3 is not done |
| two windows do not see each other | different room ids, or two tabs of the same profile |
| `check_failed`: the SDK before `/jx.config.js` | put the `/jx.config.js` tag first |
| `check_failed`: two copies of three.js | the page bundles three.js twice; keep one |
| a file over 10 MB | shrink or compress it; one publish is at most 50 MB and 2000 files |
| `No index.html in dist` | set `dir` in `jx.json` to the folder that holds the built game |
