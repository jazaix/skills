# Jazaix skills

Agent skills for people building games on Jazaix, the browser-first multiplayer web game platform. Each skill is a
folder with one `SKILL.md`: short instructions an AI coding agent (Claude Code, or any agent that reads
`.claude/skills` or `.agents/skills`) loads when the task matches its description.

They describe only what a game developer has: the `jx` command line (npm package `jazaix`), the packages
`@jazaix/jx-sdk` and `@jazaix/jx-sdk-react`, and the Baseplate starter. Where something is planned and not there
yet, the skill says "not available yet".

## The skills

| Skill | Use it when |
|---|---|
| `jx-start-skill` | meant to be always installed: what Jazaix is, the commands, the working loop, the safety rules for agents, and which skill to load next |
| `jx-new-game-skill` | building on the Baseplate starter (`jx create`): the folder, the world and parts, players, rules and rounds, the tests and the STARTER switch, loading before Play, publishing |
| `jx-existing-game-skill` | bringing an existing three.js or Vite game onto Jazaix (`jx init`): what it changes, the SDK hookup, names, multiplayer basics, loading before Play, publishing, common problems |

`manifest.json` lists them with this set's version, which the CLI will pin (not available yet).

## How they get into a game

- **Today, by hand:** copy a skill's folder (for example `skills/jx-start-skill`) into your game's `.claude/skills/`.
- **Not available yet:** `jx init` will install these into the game's `.claude/skills` and `.agents/skills` at a
  pinned version matching the game's packages. The current CLI installs its own built-in skills instead.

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
