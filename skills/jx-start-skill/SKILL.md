---
name: jx-start-skill
description: Use when working in any game folder that has a jx.json (a game on Jazaix), before running a jx command, publishing, or deciding which other Jazaix skill to load.
---

# jx-start-skill: working on a Jazaix game

## What Jazaix is

Jazaix is a platform for browser-first multiplayer web games built with three.js.
You build the game as a normal web project; the platform gives it rooms, other players, sign-in and a place to publish.
Developers drive it from one command line, `jx` (from the npm package `jazaix`).

## The commands

Run every command in the game's folder (the one with `jx.json`). Without a global install, type `npx jazaix`
wherever this page says `jx`.

```bash
jx create <name>  # a new game from the Baseplate starter, in a new folder
jx init           # set up a game you already have (safe to run again)
jx start <game>   # play it on this computer in the background; prints its address
jx stop <game>    # stop it
jx dev            # play it in this terminal instead (Ctrl-C stops it)
jx publish preview # publish preview: its own link to check; players see nothing
jx publish preview --branch <name>  # preview another branch's last commit (this folder is untouched)
jx publish live    # publish live, the human's only: from the live branch (main), asks once
```

Looking at what is published:

```bash
jx ls                     # this game's publishes, with ids and where each one is
jx inspect <id>           # one publish: status, addresses, steps (--logs adds its build log)
jx logs [id]              # a publish's build log, the newest by default
jx rollback [id]          # put the previous live publish back (asks once)
jx open                   # the game's page in Studio, the creators' site
jx publish delete <id>    # a preview stops answering (files kept); jx publish restore <id> brings it back
jx publish offline        # the live address shows the offline page; jx publish online brings it back
```

The rest:

```bash
jx doctor         # checks this machine, the sign-in, the folder, the build; one fix per problem
jx check          # checks the folder the way a publish does
jx link [name]    # connect this folder to a game you own, without publishing
jx asset create <file>    # upload a model, texture, sound or data file as a game asset
jx settings       # the game's settings: jx.json "settings" and what the platform has
jx settings set roomSize 8   # writes one setting into jx.json (--now also saves it on the platform)
jx shot [id]      # take a publish's picture again
jx pictures <kind> <file>    # thumbnail, thumbnail-light, mark, icon, hero, share-card: see "The game's content"
jx prompt <kind>  # a prompt for an AI agent: build, checklist, debug, performance, pictures, new
jx upgrade        # update this game's platform packages, after showing what changes (it was jx sync)
jx install        # install the packages; after jx upgrade it repairs a stale lockfile
jx status        # who is signed in, which games run here and on which port, this folder's setup
jx logs --dev <game>      # the output of a game running in the background
jx about          # the Jazaix mark and the version
jx delete <game>  # remove a game (many questions; restorable for 30 days): the human's only
jx help [command] # the commands, or one command with examples
```

`jx` alone prints the short help. It never publishes: publishing is always `jx publish preview` (or `live`).
`jx show` lists the games; pick one, then Develop... > "Copy a prompt for your AI agent" > Keep building for the
prompt with its full context (the same as `jx prompt build`).

Every command takes `--json` (one JSON object on stdout, never a question) and `--yes` (never ask; by itself it
still publishes a preview only).

## The loop

1. **Know what is missing.** If `jx-tasks.json` is at the game's root, it is `jx init`'s setup checklist: each step,
   whether it is done and how to check it. Otherwise run `jx doctor` and `jx check`.
2. **Make the human's change**, in small steps, and finish any setup step still missing.
3. **Confirm.** Run `jx init` again: it re-checks the folder and changes nothing that is already right.
   Then the project's tests, when it has them (`npm test`, `npm run typecheck`).
4. **Run the checklist before every publish.** `jx checklist`: fix what fails, fix the warnings that are yours,
   tell the human what is left. `jx-checklist-skill` has the checkpoints and where each thing goes.
5. **Publish local.** `jx start <game>` (runs it on this computer, opens your browser), then open the address it prints. Open a second private window to see a second player.
6. **Commit, then publish preview.** Commit your change first: a publish lists the files that are not committed, and
   a publish started in Studio builds the last commit. Then `jx publish preview`. It prints its own link to check;
   players see nothing. Share that link with the human to try. "No changes" means the build is the same as the
   newest publish: nothing was sent.
7. **Live only when the human says so.** `jx publish live` makes the game's main address serve it (from a preview: `jx promote <id>`, Push to live). Who can find the game is its state (`jx state`). Run it only after the human
   has said yes to that publish, in their own words. Live comes only from the live branch (`jx.json`
   `settings.liveBranch`, `main` by default): on another branch it offers "Merge into main and publish live". Live
   from Studio is not offered without a terminal.

## Publishing honestly

- **Never let a publish happen while you are mid-edit.** Commit, or tell the human you are not done before they
  publish. Studio builds the last commit, so uncommitted work is not in it; Studio lists the uncommitted files and,
  once they are committed, says "Committed these since? Publish again (jx publish preview)".
- The local kit pins `jx` writes into `package.json`, `package-lock.json` and `.npmrc` are not your changes and never
  count as uncommitted: leave them out of your commits. Never hand-edit `package-lock.json`: after `jx upgrade`,
  `jx install` repairs it. The platform packages are pinned to plain versions, with `.npmrc`.
- Folder paths never leave this computer: the platform knows the computer's name, not where the game is on it.

## The game's content lives in the repo

`jx.json` is the source of the game's content. `settings`: `name` (the title), `tagline`, `description`, `emoji`,
`howToPlay`, `maturity`, `discord`, `roomSize`, `watchers`, `leaderboard`, `keepPlaying`, `liveBranch`. `files`:
`page`, `roomScript`, `icon`, `thumbnail`, `thumbnailLight`, `mark`, `hero` (a list), `shareCard` (optional: else the
platform draws the link card), `levels`. Studio shows them read-only; only the Name and the Slug are edited in Studio,
and a Studio name change is written back into `jx.json` at the next publish. Change the rest in the repo, commit,
publish: a preview carries them, a live publish makes them the game's.

- `jx pictures <kind> <file>` saves the file in the repo and updates `jx.json` `files`; `--now` also publishes it.
- The icon is `files.icon`; the build inlines it. Never paste an icon (base64 or not) into `index.html` or
  `game.html`. The title is `settings.name`: the pages say `%GAME_TITLE%` and the code reads
  `import { game } from 'virtual:jx-game'`. No `GAME_TITLE` constant of your own.
- **Next kit:** the picture and level files in `jx.json`, Studio's read-only view and `jx pictures` saving into the
  repo land with the next kit. Until then `jx pictures` uploads at once and the picture goes live: ask the human
  first.

## Agent tools

`jx init` writes `.mcp.json` at the game's root, so an agent that reads it gets the `jazaix` tools (the server is
`jx mcp`, over stdio): status, tasks, check, doctor, start, stop, dev_logs, publish_dev, publishes, publish_logs,
assets, settings. They run `jx` with the human's sign-in; the agent never sees a token. There is no tool that publishes live, and
anything an agent starts through them is refused if it tries to publish live.

## Safety rules for agents

- **Publish to LOCAL only.** Never publish to production unless the human explicitly said so in this conversation;
  then pass `--production`. Check `jx where --json` first: `writes_need_production_flag: true` means you are on
  production. Without a terminal, jx refuses every write to production without `--production` (exit 2,
  `production_needs_flag`). Local platforms are never gated; reads (`jx ls`, `jx logs`, `jx where`) always run.
- **Never publish live without the human's yes.** That covers `jx publish live`, `jx promote`, `jx rollback`,
  `jx publish offline` and `online`, `jx delete`, `jx settings publish` (it makes settings live), and any
  `--now` (it publishes at once), and `jx pictures` until the next kit (it goes live at once).
  Never add `--yes` to one of them on your own: without a terminal they stop and ask for it on purpose.
- **Never commit `.jx/` or `jx.config.js`.** They are local files and are in `.gitignore`. `jx.json` is
  committed; it holds no secret.
- **Never paste keys or tokens** into code, chat, logs, commits or files. The page gets its key and addresses
  from `/jx.config.js` at run time. A CI login is `JX_TOKEN` in the CI's secret store, set by the human.
- **Never reserve a game name the human did not choose.** A name is permanent and each account has a small limit.
- **When stuck, run `jx doctor`** in the game's folder and fix its lines in order. It changes nothing and never
  prints a key.
- Keep tests small and bounded. Stop every dev server you started when you are done.

## Two kinds of game folder

Look before you change anything: the rules are opposite.

| | A package project | A plain page |
|---|---|---|
| Started with | `jx create` | `jx init` in a game that already existed |
| How to tell | `package.json` depends on `@jazaix/jx-sdk-core` or `@jazaix/jx-sdk-react` | `jx.json` has `sdkVersion`; the page has a `/jx-sdk/<version>/jx-sdk.js` script tag |
| The SDK comes from | the installed packages (`import ... from '@jazaix/jx-sdk-core'`) | the script tag: the global `JxSDK` |
| Never | add an SDK script tag or `sdkVersion` | import the SDK from a package as well |

One page, one SDK. Both load `/jx.config.js` before their own scripts.

## Which skill to load

| The task | Load |
|---|---|
| A game made from the Baseplate starter (`jx create`): the world, parts, players, rules, rounds, tests | `jx-new-game-skill` |
| Bringing an existing three.js or Vite game onto Jazaix, or a page set up by `jx init` | `jx-existing-game-skill` |
| Anything players share: a ball, a score, a clock, rounds, pickups, doors; two players seeing different things | `jx-multiplayer-skill` |
| Before any publish, or adding an asset, a level, controls, a tutorial or the room script | `jx-checklist-skill` |
| Anything about the commands, publishing, or a failed run | this skill, then `jx help <command>` |

## When a command fails

Each failure is one line that says what to do; `--json` adds a `code`. Common ones:

| Line or code | What to do |
|---|---|
| `not_logged_in` | `jx login` (the human approves it in the browser) |
| `name_required` | ask the human for the game's name, then `jx publish preview --name <name>` |
| `check_failed` | run `jx check` and fix the first error it lists |
| `build_failed` | run the build yourself (`npm run build`) and fix it |
| `deps_missing` | `npm install` |
| `prod_needs_yes` | stop and ask the human; do not add `--yes` yourself |
| `key_sync_error`, `upload_failed` | run the same command again |

Limits of one publish: 2000 files, 10 MB per file, 50 MB in all. Dot folders, `node_modules`, source maps,
`jx.json` and `jx.config.js` are never uploaded.
