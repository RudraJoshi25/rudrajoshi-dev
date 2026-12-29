// node scripts/passages.mjs <chunks.jsonl>   rewrites the list in src/chat/passages.js from PersonaQuery's index, then checks the hand-picked excerpts against it
import { readFileSync, writeFileSync } from 'node:fs';
import { PASSAGES, keyOf } from '../src/chat/passages.js';

const out = new URL('../src/chat/passages.js', import.meta.url);
const GROUP = { 'Rudra_CV.pdf': 'cv', 'awards-and-certifications.md': 'aw', 'education.md': 'ed', 'linkedin-profile.md': 'li', 'projects.md': 'pr' };
const fail = (why) => { console.error(why); process.exit(1); };
const chunks = readFileSync(process.argv[2] ?? fail('Which chunks.jsonl?'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

/* Section names are written for the search engine; card titles are for people. */
const SHORT = { 'RUDRA JOSHI': 'Rudra Joshi', KEYPROJECTS: 'Key projects', 'About Rudra Joshi, in his own words': 'About' };
const titleOf = (section) => {
  if (SHORT[section]) return SHORT[section];
  const s = section === section.toUpperCase() ? section[0] + section.slice(1).toLowerCase() : section;
  const t = s.replace(' & ', ' and ').replace(/ — /g, ', ').replace(/^Rudra's (.+) at a glance$/, '$1').replace(/ (?:studied )?(?:in|during) Rudra's /, ', ');
  return t[0].toUpperCase() + t.slice(1);
};
const rows = chunks.map(({ text, metadata: m }) => [GROUP[m.file_name] ?? fail(`New document ${m.file_name}: give it a group here, in cards.ts and in the cabinet`), titleOf(m.section), keyOf(text)]);

const order = Object.values(GROUP), ranks = rows.map(([g]) => order.indexOf(g));
if (ranks.some((r, i) => i && r < ranks[i - 1])) fail('Documents are out of order: the neuron and the cabinet expect one block of cards per document');
if (new Set(rows.map((r) => r[2])).size !== rows.length) fail('Two passages share their first 120 characters');

const file = readFileSync(out, 'utf8'), list = rows.map((r) => `  ${JSON.stringify(r)},\n`).join('');
writeFileSync(out, file.replace(/(export const PASSAGES = \[\n)[\s\S]*?(\];\n)/, (_, a, z) => a + list + z));
PASSAGES.splice(0, Infinity, ...rows); // the modules below already share this array: give them the new list
console.log(`${rows.length} passages written`);

/* The excerpts are picked by hand: say which ones the index no longer contains. */
const { TEXT } = await import('../src/chat/cards.ts');
const { CARDS } = await import('../src/scenes/cabinet/data.js');
const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let stale = 0;
for (const [where, n, text] of [...Object.entries(TEXT).map(([n, t]) => ['cards.ts', n, t]), ...Object.entries(CARDS).map(([n, c]) => ['cabinet/data.js', n, c.text])])
  for (const bit of text.split(/ … |[.;] /)) if (!` ${flat(chunks[n - 1].text)} `.includes(` ${flat(bit)} `)) { stale++; console.error(`${where}, card ${n} (${rows[n - 1][1]}): not in the passage: ${bit}`); }
if (!readFileSync(new URL('../src/content.ts', import.meta.url), 'utf8').includes(`${rows.length} passages`)) { stale++; console.error(`content.ts does not say ${rows.length} passages`); }
if (stale) process.exit(1);
console.log('Every excerpt is still in its passage');
