// Run with Node 22.7+ using node --test tests/puzzles.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stats, today } from '../games/puzzles/core.js';
import { dailySet, match, normalize, question, ROUND, total } from '../games/puzzles/trivia.js';
import { alphabet, dailyWord, letter, score, solutions, valid } from '../wordle/words.js';
import { dictionary } from '../wordle/dictionary.js';
import ocean from '../krillion/questions.js';
import mine from '../minellion/questions.js';

test('new daily games start at midnight in Türkiye', () => {
  const midnight = Date.parse('2026-12-15T00:00:00+03:00');
  assert.equal(today(midnight - 1) + 1, today(midnight));
  assert.equal(today(midnight), today(midnight + 86399999));
  assert.deepEqual(stats({ 1: 1, 2: 5, 3: 0, 4: 5 }, 5), { days: [1, 2, 3, 4], streak: 1, longest: 2 });
  assert.equal(stats({ 1: 1, 2: 2 }, 4).streak, 0);
});

test('Turkish keyboard and case mapping', () => {
  assert.equal(new Set(alphabet.join('')).size, 29);
  assert.equal([...('çığ iöşü')].map(letter).join(''), 'ÇIĞİÖŞÜ');
  assert.equal(letter('I'), 'I');
  assert.equal(letter('i'), 'İ');
  assert.equal(letter('Enter'), '');
  assert.equal(letter('W'), '');
  assert.ok(valid('KAĞIT') && valid('ÇİÇEK') && valid('YAĞIŞ'));
  assert.ok(!valid('ZZZZZ'));
});

test('every word is playable, with no repeat in a complete rotation', () => {
  assert.ok(solutions.length > 365);
  assert.equal(new Set(solutions.map((_, day) => dailyWord(day))).size, solutions.length);
  for (const word of [...solutions, ...dictionary]) {
    assert.ok(word.length === 5 && valid(word) && [...word].every(c => letter(c) === c), word);
  }
});

test('exact positions take precedence and letters cannot be reused', () => {
  assert.deepEqual(score('KABAK', 'KALIP'), ['exact', 'exact', 'absent', 'absent', 'absent']);
  assert.deepEqual(score('KAVAK', 'BARAK'), ['absent', 'exact', 'absent', 'exact', 'exact']);
  assert.deepEqual(score('KAYAK', 'AKREP'), ['near', 'near', 'absent', 'absent', 'absent']);
  assert.deepEqual(score('KİTAP', 'KİTAP'), Array(5).fill('exact'));
});

test('trivia accepts Turkish, ASCII, aliases and unambiguous typos', () => {
  assert.equal(normalize('  Çığ ŞÖLENİ!'), 'cigsoleni');
  const q = question('Test', 'Aydın', 'Malta', 'Güney Kore/Kore', 'Kars', 'Maltız');
  assert.equal(match(q, 'AYDIN').rank, 0);
  assert.equal(match(q, 'kore').rank, 2);
  assert.equal(match(q, 'Guney Kroe').rank, 2);
  assert.equal(match(q, 'KAR'), undefined);
  assert.equal(match(q, ''), undefined);
  assert.equal(match(question('Test', 'Mango,Manga'), 'Mangu'), undefined);
  assert.equal(total([{ points: 10 }, { points: 0 }, { points: 85 }]), 95);
});

for (const [name, bank] of Object.entries({ ocean, mine })) {
  test(name + ' has unique prompts and reachable answers in all five bands', () => {
    assert.equal(new Set(bank.map(q => q.prompt)).size, bank.length);
    for (const q of bank) {
      assert.deepEqual([...new Set(q.answers.map(a => a.rank))], [0, 1, 2, 3, 4]);
      assert.equal(q.answers.filter(a => a.rank === 4).length, 1);
      for (const answer of q.answers) {
        assert.ok(answer.name && answer.keys.every(Boolean));
        for (const key of answer.keys) assert.equal(match(q, key), answer, q.prompt + ' ' + key);
      }
    }
  });
  test(name + ' deals seven stable questions per day without repeating yesterday', () => {
    for (let d = 20000; d < 20365; d++) {
      const current = dailySet(bank, d, bank.length);
      assert.equal(new Set(current).size, ROUND);
      assert.deepEqual(current, dailySet(bank, d, bank.length));
      const next = dailySet(bank, d + 1, bank.length);
      assert.ok(next.every(q => !current.includes(q)));
    }
  });
}
