#!/usr/bin/env node
// Checks this skills repo before it is published. No dependencies: `node scripts/check.mjs`.
// Exit 0 when every rule passes, 1 otherwise (each problem printed as file:line: reason).
//
// Only generic rules live here. A publisher can add private patterns (names that must never appear) without
// committing them: one regular expression per line (case-insensitive, `#` starts a comment line) in a file named
// by the JX_CHECK_DENYLIST environment variable, or at .private/denylist.txt (ignored by git).
// Pass --require-denylist to fail when no such file is found. Every text file is scanned, this one included.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_LINES = 250;
const VERSION = '0.6.17';
const TEXT = /\.(md|json|mjs|js|txt|ya?ml)$/i;

/** Each rule: a pattern tried on every line, and the reason printed when it matches. */
const RULES = [
  [/\u2014/, 'em dash'],
  [/\u2013/, 'en dash'],
  [/https?:\/\//i, 'a web address (no addresses at all)'],
  [/\bwww\.[a-z0-9-]+\./i, 'a web address (no addresses at all)'],
  [/\b[a-z0-9-]+\.(com|io|net|org|dev|app|ai|co|sh)\b(?![-\w])/i, 'a domain name'],
  [/l[o]calhost/i, 'a local machine address'],
  [/\b127\.0\.0\.1\b|\b0\.0\.0\.0\b|\[::1\]/, 'a loopback address'],
  [/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, 'an IP address'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/, 'an email address'],
  [/(^|[^\w.\/])\/(home|Users|root)\//, 'a personal path'],
  [/\b[A-Za-z]:\\(Users|Documents)/i, 'a personal path'],
  // Token-looking strings.
  [/\b[a-z]{2,4}_[a-z]{3,5}_[A-Za-z0-9]{12,}/, 'a key-looking string'],
  [/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{10,}|github_pat_[A-Za-z0-9_]{10,}/, 'a token-looking string'],
  [/\bsk-[A-Za-z0-9_-]{16,}/, 'a token-looking string'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/, 'a token-looking string'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'a cloud key-looking string'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'a JWT-looking string'],
  [/-{5}BEGIN [A-Z ]*PRIVATE KEY-{5}/, 'a private key'],
  [/\bBearer\s+[A-Za-z0-9._~+/-]{16,}/, 'a bearer token'],
];

/** Optional private patterns, never committed. */
const requireDenylist = process.argv.includes('--require-denylist');
const denyPath = process.env.JX_CHECK_DENYLIST ? resolve(process.env.JX_CHECK_DENYLIST) : join(ROOT, '.private', 'denylist.txt');
let privateCount = 0;
if (existsSync(denyPath)) {
  for (const raw of readFileSync(denyPath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    RULES.push([new RegExp(line, 'i'), 'a private name from the denylist']);
    privateCount++;
  }
}

/** A long run of letters and digits that mixes both, like a token or a hash (sha256 hex included). */
function tokenLike(line) {
  for (const m of line.matchAll(/[A-Za-z0-9_+/=-]{32,}/g)) {
    const s = m[0];
    if (/[0-9]/.test(s) && /[A-Za-z]/.test(s) && !/^[a-z-]+$/.test(s)) return true;
  }
  return false;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules' || name === '.private') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const problems = [];
const report = (file, line, why) => problems.push(`${file}${line ? `:${line}` : ''}: ${why}`);

// 1. Content rules, every text file.
const files = walk(ROOT).map((p) => relative(ROOT, p));
for (const file of files) {
  if (!TEXT.test(file)) continue;
  const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
  lines.forEach((text, i) => {
    for (const [re, why] of RULES) if (re.test(text)) report(file, i + 1, why);
    if (tokenLike(text)) report(file, i + 1, 'a token-looking string');
  });
  if (file.endsWith('.md') && lines.length > MAX_LINES) report(file, 0, `${lines.length} lines (at most ${MAX_LINES})`);
}

// 2. Frontmatter of every skill.
const skillsDir = join(ROOT, 'skills');
const skillNames = existsSync(skillsDir) ? readdirSync(skillsDir).filter((n) => statSync(join(skillsDir, n)).isDirectory()) : [];
if (skillNames.length === 0) report('skills', 0, 'no skills found');
for (const name of skillNames) {
  const file = `skills/${name}/SKILL.md`;
  if (!existsSync(join(ROOT, file))) { report(file, 0, 'missing SKILL.md'); continue; }
  const text = readFileSync(join(ROOT, file), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!fm) { report(file, 1, 'missing frontmatter (--- name / description ---)'); continue; }
  const fields = Object.fromEntries(fm[1].split('\n').map((l) => /^([a-z-]+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
  if (!fields.name) report(file, 2, 'frontmatter has no name');
  else if (fields.name !== name) report(file, 2, `frontmatter name "${fields.name}" is not the folder name "${name}"`);
  if (!/^[a-z0-9-]+$/.test(fields.name || '')) report(file, 2, 'name must be lowercase letters, digits and dashes');
  if (!fields.description) report(file, 3, 'frontmatter has no description');
  else {
    if (!/^Use when\b/.test(fields.description)) report(file, 3, 'description must start with "Use when" (say when to load it)');
    if ((fields.description.match(/[.!?](\s|$)/g) || []).length > 1) report(file, 3, 'description must be one sentence');
    if (fields.description.length > 1024) report(file, 3, 'description over 1024 characters');
  }
  if (!name.endsWith('-skill')) report(file, 0, 'a skill folder name ends in -skill');
}

// 3. The manifest lists exactly the skills, at the version the CLI pins.
let manifest = null;
try { manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8')); } catch (e) { report('manifest.json', 0, `not valid JSON (${e.message})`); }
if (manifest) {
  if (manifest.version !== VERSION) report('manifest.json', 0, `version is ${manifest.version}, expected ${VERSION}`);
  const listed = (manifest.skills || []).map((s) => s.name);
  for (const n of skillNames) if (!listed.includes(n)) report('manifest.json', 0, `skill ${n} is not listed`);
  for (const s of manifest.skills || []) {
    if (!skillNames.includes(s.name)) report('manifest.json', 0, `lists ${s.name}, which has no folder`);
    if (s.path !== `skills/${s.name}/SKILL.md`) report('manifest.json', 0, `${s.name}: path must be skills/${s.name}/SKILL.md`);
  }
  for (const n of ['jx-start-skill', 'jx-checklist-skill']) if (!(manifest.skills || []).some((s) => s.name === n && s.always === true)) report('manifest.json', 0, `${n} must be marked always: true`);
}

// 4. The README carries the licence line, unchosen.
if (!existsSync(join(ROOT, 'README.md'))) report('README.md', 0, 'missing');
else if (!readFileSync(join(ROOT, 'README.md'), 'utf8').includes('Licence: to be chosen by Jazaix')) report('README.md', 0, 'missing the line "Licence: to be chosen by Jazaix"');
if (files.some((f) => /^(LICEN[CS]E|COPYING)/i.test(basename(f)))) report('LICENSE', 0, 'no licence file: the licence is to be chosen by Jazaix');

// 5. The private list itself must never be committed.
if (files.some((f) => /denylist/i.test(f))) report('denylist', 0, 'a denylist file is inside the published tree; keep it in .private/ or outside the repo');
if (privateCount === 0) {
  if (requireDenylist) report('denylist', 0, 'no private denylist found (set JX_CHECK_DENYLIST)');
  else console.warn('Note: no private denylist found; only the generic rules ran.');
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`OK: ${skillNames.length} skills, ${files.length} files checked, ${privateCount} private patterns.`);
