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
jx publish preview # publish preview: its own link to check; players see nothing (jx push)
jx publish live    # publish live: the game's main address serves it (asks once)
```

Looking at what is published:

```bash
jx ls                     # this game's publishes, with ids and where each one is
jx inspect <id>           # one publish: status, addresses, steps (--logs adds its build log)
jx logs [id]              # a publish's build log, the newest by default
jx rollback [id]          # put the previous live publish back (asks once)
jx open                   # the game's page in Studio, the creators' site
```

The rest:

```bash
jx doctor         # checks this machine, the sign-in, the folder, the build; one fix per problem
jx check          # checks the folder the way a publish does
jx link [name]    # connect this folder to a game you own, without publishing
jx asset create <file>    # upload a model, texture, sound or data file as a game asset
jx settings       # the game's settings that are not published yet
jx settings board set --columns goals:Goals --rank goals   # the game page's all-time board (then jx settings publish)
jx shot [id]      # take a publish's picture again
jx pictures       # the thumbnail, mark, hero slideshow and icon: thumb <file>, mark <file>, hero add <file...>, icon <file>
                  # (JPEG, PNG, WebP or GIF, 5 MB, 64 to 8000 px; live at once: ask the human first)
jx status        # who is signed in, which games run here and on which port, this folder's setup
jx logs --dev <game>      # the output of a game running in the background
jx help [command] # the commands, or one command with examples
```

`jx` alone prints the short help. It never publishes: publishing is always `jx push`.

Every command takes `--json` (one JSON object on stdout, never a question) and `--yes` (never ask; by itself it
still publishes a preview only).

## The loop

1. **Know what is missing.** If `jx-tasks.json` is at the game's root, it is `jx init`'s setup checklist: each step,
   whether it is done and how to check it. Otherwise run `jx doctor` and `jx check`.
2. **Make the human's change**, in small steps, and finish any setup step still missing.
3. **Confirm.** Run `jx init` again: it re-checks the folder and changes nothing that is already right.
   Then the project's tests, when it has them (`npm test`, `npm run typecheck`).
4. **Publish local.** `jx start <game>` (runs it on this computer, opens your browser), then open the address it prints. Open a second private window to see a second player.
5. **Publish preview.** `jx publish preview` (or `jx push`). It prints its own link to check; players see nothing. Share that link with the human to try.
6. **Live only when the human says so.** `jx publish live` makes the game's main address serve it (from a preview: `jx promote <id>`, Push to live). Who can find the game is its state (`jx state`). Run it only after the human
   has said yes to that publish, in their own words.

## Agent tools

`jx init` writes `.mcp.json` at the game's root, so an agent that reads it gets the `jazaix` tools (the server is
`jx mcp`, over stdio): status, tasks, check, doctor, start, stop, dev_logs, publish_dev, publishes, publish_logs,
assets, settings. They run `jx` with the human's sign-in; the agent never sees a token. There is no tool that publishes live, and
anything an agent starts through them is refused if it tries to publish live.

## Safety rules for agents

- **Never publish live without the human's yes.** That covers `jx publish live`, `jx promote`, `jx rollback` and `jx settings publish` (it makes settings live), and `jx pictures` (pictures go live at once).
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
| How to tell | `package.json` depends on `@jazaix/jx-sdk` or `@jazaix/jx-sdk-react` | `jx.json` has `sdkVersion`; the page has a `/jx-sdk/<version>/jx-sdk.js` script tag |
| The SDK comes from | the installed packages (`import ... from '@jazaix/jx-sdk'`) | the script tag: the global `JxSDK` |
| Never | add an SDK script tag or `sdkVersion` | import the SDK from a package as well |

One page, one SDK. Both load `/jx.config.js` before their own scripts.

## Which skill to load

| The task | Load |
|---|---|
| A game made from the Baseplate starter (`jx create`): the world, parts, players, rules, rounds, tests | `jx-new-game-skill` |
| Bringing an existing three.js or Vite game onto Jazaix, or a page set up by `jx init` | `jx-existing-game-skill` |
| Anything players share: a ball, a score, a clock, rounds, pickups, doors; two players seeing different things | `jx-multiplayer-skill` |
| Anything about the commands, publishing, or a failed run | this skill, then `jx help <command>` |

## When a command fails

Each failure is one line that says what to do; `--json` adds a `code`. Common ones:

| Line or code | What to do |
|---|---|
| `not_logged_in` | `jx login` (the human approves it in the browser) |
| `name_required` | ask the human for the game's name, then `jx push --name <name>` |
| `check_failed` | run `jx check` and fix the first error it lists |
| `build_failed` | run the build yourself (`npm run build`) and fix it |
| `deps_missing` | `npm install` |
| `prod_needs_yes` | stop and ask the human; do not add `--yes` yourself |
| `key_sync_error`, `upload_failed` | run the same command again |

Limits of one publish: 2000 files, 10 MB per file, 50 MB in all. Dot folders, `node_modules`, source maps,
`jx.json` and `jx.config.js` are never uploaded.
