// How often "Look it up" finds the right passage. node evaluation/evaluate.mjs [tune|test]
import { readFile } from 'node:fs/promises';
import { embed, rank, readModel, words } from '../web/language.js';

const load = async (name, kind) => { const b = await readFile(new URL(`../web/language/${name}`, import.meta.url)); return kind === 'bytes' ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : kind === 'json' ? JSON.parse(b) : b.toString(); };
const model = await readModel(load), questions = JSON.parse(await readFile(new URL('questions.json', import.meta.url)));
const text = p => `${p.section} ${p.sentences.flat().join(' ')}`;

// the usual word search (BM25), to compare
const bags = model.passages.map(p => words(text(p))), count = new Map(), mean = bags.reduce((s, b) => s + b.length, 0) / bags.length;
for (const b of bags) for (const w of new Set(b)) count.set(w, (count.get(w) ?? 0) + 1);
const byWords = q => bags.map((b, i) => [i, words(q).reduce((s, w) => { const n = b.filter(x => x === w).length, d = count.get(w) ?? 0; return s + Math.log(1 + (bags.length - d + 0.5) / (d + 0.5)) * n * 2.2 / (n + 1.2 * (0.25 + 0.75 * b.length / mean)); }, 0)]).sort((a, b) => b[1] - a[1]).map(([i]) => model.passages[i]);

const part = process.argv[2] ?? 'test', out = {};
for (const [name, search] of [['meaning', q => rank(model, embed(model, q)).map(r => r.passage)], ['words', byWords]]) {
  const places = questions[part].map(([q, wanted]) => { const at = search(q).findIndex(p => wanted.includes(`${p.doc}/${p.section}`)) + 1; if (name === 'meaning' && at > 3) console.log(`place ${at}: ${q}`); return at; });
  out[name] = { questions: places.length, first: places.filter(p => p === 1).length, firstThree: places.filter(p => p <= 3).length };
}
console.log(part, JSON.stringify(out));
