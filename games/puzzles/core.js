// All three games change at midnight in Türkiye, regardless of the device's time zone.
export const DAY = 86400000;
export const today = (now = Date.now()) => Math.floor((now + 3 * 3600000) / DAY);
export const dateText = day => new Date(day * DAY).toLocaleDateString('tr-TR',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function shuffled(items, seed) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(seed / 4294967296 * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('oyun.' + key)) ?? fallback; }
  catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem('oyun.' + key, JSON.stringify(value)); }
  catch { /* Private browsing can disable storage. Keep playing in memory. */ }
}

// Keep one daily result per date. Practice never affects the streak.
export function stats(history, day = today()) {
  const days = Object.keys(history).map(Number).filter(d => d <= day).sort((a, b) => a - b);
  let streak = 0, longest = 0, last;
  for (const d of days) {
    streak = history[d] > 0 ? (last === d - 1 ? streak + 1 : 1) : 0;
    longest = Math.max(longest, streak);
    last = d;
  }
  return { days, streak: last < day - 1 ? 0 : streak, longest };
}
