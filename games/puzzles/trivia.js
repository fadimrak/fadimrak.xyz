import { shuffled } from './core.js';

// Unlike the letter puzzle, trivia accepts a plain Latin keyboard and alternative names.
export function normalize(value) {
  return value.trim().toLocaleLowerCase('tr').normalize('NFD')
    .replace(/ı/g, 'i').replace(/[\p{M}\p{P}\s]/gu, '');
}

// Five familiarity bands, from everyday to exceptional. Slashes separate aliases.
export function question(prompt, ...groups) {
  const answers = groups.flatMap((group, rank) => group.split(',').map(entry => {
    const names = entry.trim().split('/');
    return { name: names[0], keys: names.map(normalize), rank };
  }));
  return { prompt, answers };
}

function oneTypo(a, b) {
  if (a.length > b.length) return oneTypo(b, a);
  if (a.length < 4 || b.length < 5 || b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function match(question, raw) {
  const key = normalize(raw);
  if (!key) return;
  const exact = question.answers.find(a => a.keys.includes(key));
  if (exact) return exact;
  const near = question.answers.filter(a => a.keys.some(k => oneTypo(k, key)));
  if (near.length === 1) return near[0];
}

export const ROUND = 7;

// Deal the whole deck before reusing a prompt. A date always has the same order.
export function dailySet(questions, day, salt) {
  const deck = shuffled(questions, salt);
  const start = (day * ROUND) % deck.length;
  const group = Array.from({ length: ROUND }, (_, i) => deck[(start + i) % deck.length]);
  return shuffled(group, Math.imul(day, 2654435761) ^ salt);
}

export function total(results) {
  return results.reduce((sum, item) => sum + item.points, 0);
}
