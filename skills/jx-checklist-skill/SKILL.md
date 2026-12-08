---
name: jx-checklist-skill
description: Use when about to publish a Jazaix game (jx publish local, preview or live, jx start, jx promote) or when adding an asset, a level, controls, a tutorial or the room script to one, to run the game's checklist and put each thing in its one right place.
---

# jx-checklist-skill: the checklist before every publish

Every game on Jazaix has one checklist. `jx checklist` computes it from the real checks each time (nothing is
stored): `jx doctor`, `jx check`, the setup steps of `jx init`, and how efficiently the assets and levels were added.
This skill is installed in every game. Follow it on every publish, whoever asked for the publish.

## The rule

Before **every** publish (`jx publish local`, `jx start`, `jx publish preview`, `jx publish live`, `jx promote`):

1. **Build first** when the game has a build (`npm run build`): the asset and level checks read the last build.
2. **Run `jx checklist`** in the game's folder (`jx checklist --json` for one JSON object:
   `{ ok, counts, items: [{ id, from, status, text, fix }] }`).
3. **Fix every item that fails (✗).** Each item carries its one-line fix; do that, then run `jx checklist` again.
   A failure is something a publish would refuse or the game cannot do without.
4. **Fix every warning (!) that is yours to fix**: your own files, your own levels, your own code. A warning never
   stops a publish, but each one is a real cost to players (bytes, loading time, a level missing from the game).
5. **Report what is left** to the human, item by item, with why you left it (it needs their decision, a picture they
   must choose, a sign-in only they can do). Never say "the checklist passes" when it does not.

`jx publish` runs the checklist too: before it uploads it prints every item that fails or warns, and checks the
assets and levels of the build it is about to send. Its `--json` answer carries them as
`checklist: { done, total, percent, items }`. That is a safety net, not a replacement for steps 1 to 5: an agent
fixes the list before it publishes.

Exit codes of `jx checklist`: 0 nothing fails (warnings allowed), 1 something fails, 2 no game in this folder.

## The checkpoints

| From | What it checks |
|---|---|
| doctor | this computer (Node, the packages), the sign-in, the game's link, the dev room |
| check | the folder the way a publish checks it: the page's tags, one copy of each library, no key in a file, the room script bundles, `jx.json` settings, `jx/levels.json`, `jx/controls.json`, `jx/tutorial.json`, the platform checks of the starter |
| setup | `jx.json` settings filled in, the levels file, the agent skills, players in one room, every asset loaded before Play, the page's name |
| assets | the build carries no file twice, no copy of a file the kit already ships, no heavy format over budget, every asset in its place, nothing the last `jx dev` session never loaded |
| levels | levels defined only in `jx/levels.json`, every level in the build, cards a sensible size, no per-level copy of the same large file |

The asset and level items, by id:

| Id | Warns when | Fix |
|---|---|---|
| `assets:duplicate_bytes` | the same bytes are in the build under two paths (4 KB and up) | keep one file, point every use at it |
| `assets:copies_kit` | a game file is byte for byte a file the kit ships | use the kit's own (from `@jazaix/jx-sdk-react` or the Core asset), delete the copy |
| `assets:heavy_format` | a WAV over 100 KB, a PNG or JPEG texture over 512 KB, a GLB over 2 MB with no Draco or meshopt | OGG or MP3; KTX2 (WebP for a picture); compress the model |
| `assets:place` | an asset file outside `assets/`, a manifest outside `jx/assets/`, a built asset from outside `assets/`, `jx/assets/`, `public/`, `src/`, `jx/pictures/` | move it to its place (below) |
| `assets:unused` | the build recorded a `jx dev` session and nothing loaded the file in it | delete it, or load it before Play |
| `levels:hardcoded` | levels are defined in code, in the Vite plugin's options or in another `levels.json` | move them into `jx/levels.json` |
| `levels:built` | a level of `jx/levels.json` is not in the build's `jx-game.json` | build again with the `jazaix()` plugin |
| `levels:card_weight` | a card over 500 KB, larger than 1920x1080, or a PNG over 300 KB | WebP or JPEG at 1280x720 |
| `levels:shared_copy` | two levels each carry a copy of the same large file, or two cards are one picture | one file both levels point at |

## Where each thing goes

Put every piece in its one place. The platform reads these places and nothing else; a game's own way of doing the
same thing is what the checklist flags.

| Thing | Its place | How to add it |
|---|---|---|
| The game's settings (name, tagline, room size, how to play) | `jx.json` `settings` | `jx settings set <key> <value>` |
| An asset you upload (model, texture, sound, data) | the file, plus `assets/<name>.asset.json` that pins it | `jx asset create <file>` |
| An asset the game made (a model, a sound, a picture, an effect) | `jx/assets/<name>.manifest.json` beside its file | write the manifest, then `jx asset register` (a publish registers too) |
| A file the page loads by address | `public/` | load it before Play |
| Code-imported files | `src/`, imported by the code | the bundler emits them once |
| Levels | `jx/levels.json`: `{ order, first, levels: [{ id, title, description, card }] }`, every game has one, even with one level | `jx levels add`, `jx levels` lists them |
| A level's card | `jx/pictures/levels/<id>.webp`, 16:9 | `jx pictures level <id> <file>` |
| The game's own values per level (a spawn set, a round length) | keys on the level in `jx/levels.json` (`values` for whole numbers) | read them with `useJxLevels` |
| Keys and controls | `jx/controls.json` over the platform's key map | `jx controls` shows the merged map |
| The tutorial | `jx/tutorial.json` | `jx tutorial add "<title>" "<body>"` |
| The room script | `src/room-script/main.ts` (or `jx.json` `files.roomScript`) | one `JxRoomScript` class; `jx dev` runs it |
| Pictures (icon, thumbnail, hero, mark, share card) | `jx/pictures/`, named in `jx.json` `files` | `jx pictures <kind> <file>` |

The levels flow is the canonical one: `jx/levels.json` is read by the `jazaix()` Vite plugin into the build's
`jx-game.json`, and a publish sends it with the cards. Never hard-code a list of levels in the game's code or pass
them to the plugin by hand.

## Adding assets efficiently

- One file, one path. Share a file between levels and pages; never copy it per level.
- Before adding a model, a sound or a texture, look at what the kit and Core already ship (`jx asset list --public`,
  the Core assets): use theirs rather than a copy.
- Sounds: OGG or MP3, never WAV past a short blip. Textures: KTX2 for the world, WebP for pictures. Models: GLB with
  Draco or meshopt, textures inside sized to what is seen.
- Every asset loads before Play (0 requests after Play). Run `jx dev`, press Play, then build: the build records what
  loaded, so `jx checklist` can name what is late or never used.

## When an item cannot be fixed by you

Some items are the human's: signing in, choosing a picture, a name, anything live. Say which item, what it needs and
the command the human runs. Leave the rest of the list fixed.
