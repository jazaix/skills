# Jazaix skills

Agent skills for people building games on Jazaix, the browser-first multiplayer web game platform. Each skill is a
folder with one `SKILL.md`: short instructions an AI coding agent (Claude Code, or any agent that reads
`.claude/skills` or `.agents/skills`) loads when the task matches its description.

They describe only what a game developer has: the `jx` command line (npm package `jazaix`), the packages
`@jazaix/jx-sdk-core` and `@jazaix/jx-sdk-react`, and the Baseplate starter. Where something is planned and not there
yet, the skill says "not available yet".

## The skills

| Skill | Use it when |
|---|---|
| `jx-start-skill` | meant to be always installed: what Jazaix is, the commands, the working loop, the safety rules for agents, and which skill to load next |
| `jx-checklist-skill` | meant to be always installed: before every publish run `jx checklist`, fix what fails, report what is left; the checkpoints (doctor, check, setup, assets added efficiently, levels added efficiently) and where each thing goes (assets, levels, controls, tutorial, the room script) |
| `jx-multiplayer-skill` | installed in every game: what is local, what the platform shares (players) and what the room script owns (a ball, a score, a clock, rounds, pickups); the events table, catch-up, validating input, ownership, feel, rounds, scores (the player list and the all-time board), testing with two windows |
| `jx-wire-skill` | installed in a game made by `jx create`: keep its network messages on the compact canonical wire instead of JSON; how to read the wire counters, round values (`network.precision`, `exact`), send a `match:phase` heartbeat through the framer, and what `jx check`'s wire group says |
| `jx-new-game-skill` | building on the Baseplate starter (`jx create`): the folder, the world and parts, players, rules and rounds, the tests and the STARTER switch, loading before Play, publishing |
| `jx-existing-game-skill` | bringing an existing three.js or Vite game onto Jazaix (`jx init`): what it changes, the SDK hookup, names, multiplayer basics, loading before Play, publishing, common problems |

`manifest.json` lists them with this set's version, which `jx` pins.

## How they get into a game

- **`jx init` and `jx create`** install them into the game's `.claude/skills` and `.agents/skills`, at the version
  bundled with that `jx`: always `jx-start-skill`, `jx-checklist-skill` and `jx-multiplayer-skill`, plus the one that fits the folder
  (and `jx-wire-skill` in a game made by `jx create`).
  Running `jx init` again refreshes them.
- **By hand:** copy a skill's folder (for example `skills/jx-start-skill`) into your game's `.claude/skills/`.

## Checking a change

```bash
node scripts/check.mjs
```

It needs no dependencies and fails on missing or bad frontmatter, a skill missing from the manifest, a file over
250 lines, em and en dashes, any web address, local machine addresses, email addresses and anything that looks like
a key or token. A publisher can add a private list of extra banned patterns, kept out of this repo: put one regular
expression per line in a file and pass its path in `JX_CHECK_DENYLIST` (or keep it at `.private/denylist.txt`,
which git ignores). Add `--require-denylist` to fail when that list is missing.

## Licence

Licence: to be chosen by Jazaix
