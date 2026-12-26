import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, ANSWERS, asksImpact, BANDS, change, clean, QUESTIONS, read } from '../web/check.js';

const total = n => Array.from({ length: 9 }, (_, i) => Math.min(3, Math.max(0, n - i * 3))); // fills the first questions first
const entry = (day, n) => ({ day, answers: total(n), impact: null });

test('nine questions with four answers, scored from 0 to 27', () => {
  assert.equal(QUESTIONS.length, 9);
  assert.equal(ANSWERS.length, 4);
  for (let n = 0; n <= 27; n++) assert.equal(read(total(n)).score, n);
});

test('the bands start at 0, 5, 10, 15 and 20', () => {
  const band = Array.from({ length: 28 }, (_, n) => read(total(n)).band);
  assert.deepEqual(band, [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4]);
  assert.equal(BANDS.length, 5);
});

test('any thought of death or self-harm asks for help, even with a low total', () => {
  for (const a of [1, 2, 3]) assert.deepEqual(read([0, 0, 0, 0, 0, 0, 0, 0, a]), { score: a, band: 0, urgent: true, seeSomeone: true });
  assert.equal(read([1, 1, 1, 1, 1, 1, 1, 1, 0]).urgent, false);
});

test('from 10 points it advises to see somebody', () => {
  assert.equal(read(total(9)).seeSomeone, false);
  assert.equal(read(total(10)).seeSomeone, true);
});

test('refuses missing or impossible answers instead of guessing', () => {
  for (const wrong of [[], [0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 4], [0, 0, 0, 0, 0, 0, 0, 0, null], [0, 0, 0, 0, 0, 0, 0, 0, 0.5], undefined]) assert.throws(() => read(wrong));
});

test('the tenth question is asked only if there was a problem', () => {
  assert.equal(asksImpact(total(0)), false);
  assert.equal(asksImpact(total(1)), true);
});

test('keeps one check a day, in order, and drops damaged entries', () => {
  let e = add([], entry('2026-12-15', 8));
  e = add(e, entry('2026-12-01', 12));
  e = add(e, entry('2026-12-15', 6));
  assert.deepEqual(e.map(x => [x.day, read(x.answers).score]), [['2026-12-01', 12], ['2026-12-15', 6]]);
  assert.deepEqual(clean([null, 5, { day: 'yesterday', answers: total(3), impact: null }, { day: '2026-12-01', answers: [9], impact: null }]), []);
  assert.deepEqual(clean('nonsense'), []);
});

test('calls a change real only from five points', () => {
  assert.equal(change([entry('2026-12-01', 8)]), null);
  const kind = (a, b) => change([entry('2026-12-01', a), entry('2026-12-15', b)]).kind;
  assert.deepEqual([kind(12, 7), kind(12, 8), kind(12, 16), kind(12, 17)], ['lower', 'similar', 'similar', 'higher']);
});
