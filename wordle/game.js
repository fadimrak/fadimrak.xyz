import { alphabet, letter, score, valid, dailyWord, solutions } from './words.js';
import { dateText, read, save, stats, today } from '../games/puzzles/core.js';
import { $, icon, numbers, popup, share, sound, toolbar } from '../games/puzzles/ui.js';

const colors = ['absent', 'near', 'exact'];
const feedback = ['yok', 'başka yerde', 'yerinde'];
const game = read('wordle.v1', { history: {} });
let daily = true, round, draft = '', messageTimer, revealTimer;
const won = (r = round) => r.guesses.includes(r.word);
const over = (r = round) => won(r) || r.guesses.length === 6;

toolbar(() => popup('Nasıl oynanır?', `
  <p>Beş harfli Türkçe kelimeyi altı denemede bul. Her tahminden sonra kutular renk değiştirir.</p>
  <div class="examples">
    <div><b class="tile exact">K</b>K doğru yerde.</div>
    <div><b class="tile near">İ</b>İ kelimede var ama başka yerde.</div>
    <div><b class="tile absent">Ş</b>Ş yok ya da fazladan yazıldı.</div>
  </div>
  <p>Klavyeden yazıp Enter’a basabilir ya da ekrandaki tuşları kullanabilirsin. I ve İ farklı harflerdir.</p>
  <small>Günlük kelime Türkiye saatiyle gece yarısında değişir. Sınırsız modda istediğin kadar oyna.</small>`),
() => {
  const { days, streak, longest } = stats(game.history);
  const wins = days.filter(d => game.history[d] > 0).length;
  popup('Günlük istatistikler', numbers([['Oyun', days.length], ['Zafer', wins], ['Seri', streak], ['En iyi seri', longest]]) +
    '<p>Sonuçların bu tarayıcıda saklanır. Sınırsız oyunlar serini etkilemez.</p>');
});

for (const mode of ['daily', 'practice']) {
  const button = $('#' + mode);
  button.insertAdjacentHTML('afterbegin', icon(mode === 'daily' ? 'date' : 'endless'));
  button.onclick = () => {
    if (daily !== (mode === 'daily') || game.daily.day !== today()) select(mode === 'daily');
  };
}
const keys = new Map();
for (const letters of alphabet) {
  const line = document.createElement('div');
  line.className = 'keys';
  const last = letters === alphabet.at(-1);
  for (const key of last ? ['Enter', ...letters, 'Backspace'] : [...letters]) {
    const button = document.createElement('button');
    if (key === 'Enter') {
      button.className = 'wide submit';
      button.ariaLabel = 'Dene';
      button.innerHTML = '<span>Dene</span>' + icon('check');
    } else if (key === 'Backspace') {
      button.className = 'wide';
      button.ariaLabel = 'Sil';
      button.innerHTML = icon('erase');
    } else {
      button.textContent = key;
      keys.set(key, button);
    }
    button.onclick = () => input(key);
    line.append(button);
  }
  $('#keyboard').append(line);
}

function select(isDaily, fresh = false) {
  clearTimeout(revealTimer);
  daily = isDaily;
  const day = today();
  if (game.daily?.day !== day) game.daily = { day, guesses: [], word: dailyWord(day) };
  if (!daily && (fresh || !game.practice)) {
    const choices = solutions.filter(w => w !== game.daily.word && w !== game.practice?.word);
    game.practice = { guesses: [], word: choices[Math.floor(Math.random() * choices.length)] };
    save('wordle.v1', game);
  }
  round = daily ? game.daily : game.practice;
  draft = '';
  $('#daily').ariaPressed = String(daily);
  $('#practice').ariaPressed = String(!daily);
  $('#new').innerHTML = icon('endless') + (daily ? 'Sınırsız oyna' : 'Yeni kelime');
  message();
  render();
}

function message(text) {
  clearTimeout(messageTimer);
  $('.feedback').replaceChildren();
  if (!text) return;
  const label = document.createElement('span');
  label.textContent = text;
  $('.feedback').append(label);
  messageTimer = setTimeout(() => message(), 2100);
}

function render(reveal = false) {
  const board = $('#board');
  const marks = new Map();
  board.replaceChildren();
  for (let r = 0; r < 6; r++) {
    const word = round.guesses[r];
    const current = !over() && r === round.guesses.length;
    const row = document.createElement('div');
    row.className = 'row';
    row.role = 'group';
    if (current) row.classList.add('current');
    if (reveal && r === round.guesses.length - 1) row.classList.add('reveal');
    const result = word && score(word, round.word);
    const description = [];
    for (let i = 0; i < 5; i++) {
      const tile = document.createElement('b');
      tile.className = 'tile';
      tile.ariaHidden = 'true';
      if (word) {
        const key = word[i], mark = colors.indexOf(result[i]);
        tile.textContent = key;
        tile.classList.add(result[i]);
        tile.style.setProperty('--delay', i * 70 + 'ms');
        marks.set(key, Math.max(mark, marks.get(key) ?? -1));
        description.push(key + ' ' + feedback[mark]);
      }
      row.append(tile);
    }
    row.ariaLabel = (r + 1) + '. tahmin ' + description.join(', ');
    board.append(row);
  }
  for (const [key, button] of keys) {
    const mark = marks.get(key);
    button.className = colors[mark] || '';
    button.ariaLabel = mark === undefined ? key : key + ' ' + feedback[mark];
  }
  $('#keyboard').hidden = over();
  $('#finish').hidden = !over();
}

function submit() {
  if (draft.length < 5 || !valid(draft) || round.guesses.includes(draft)) {
    sound('miss');
    return message(draft.length < 5 ? 'Beş harf yaz.' :
      !valid(draft) ? 'Bu kelime sözlükte yok.' : 'Bu kelimeyi zaten denedin.');
  }
  round.guesses.push(draft);
  draft = '';
  if (over() && daily) game.history[round.day] = won() ? round.guesses.length : 0;
  save('wordle.v1', game);
  message();
  render(true);
  sound(won() ? 'win' : over() ? 'miss' : 'hit');
  if (over()) revealTimer = setTimeout(() => {
    if (!$('dialog').open) result();
  }, 860);
}

function input(key) {
  if (over()) return;
  if (key === 'Enter') return submit();
  if (key === 'Backspace') draft = draft.slice(0, -1);
  else if (draft.length < 5 && letter(key)) draft += letter(key);
  else return;
  sound('tap');
  message();
  const row = $('.current');
  [...row.children].forEach((tile, i) => { tile.textContent = draft[i] || ''; });
  row.ariaLabel = 'Tahminin ' + [...draft].join(' ');
}

function result() {
  clearTimeout(revealTimer);
  const count = round.guesses.length;
  const title = won() ? 'Tebrikler!' : 'Hakların bitti';
  const note = won() ? `${count}. denemede buldun.` : 'Aradığımız kelime';
  const dialog = popup(title, `<p>${note}</p><strong class="answer"></strong>
    <button class="action" id="share"></button><button class="action alt" id="again"></button>`);
  $('.answer').textContent = round.word;
  const icons = { exact: '🟩', near: '🟨', absent: '⬜' };
  const grid = round.guesses.map(g => score(g, round.word).map(c => icons[c]).join('')).join('\n');
  share($('#share'), `Beş Harf · ${daily ? dateText(round.day) : 'Sınırsız'} · ${won() ? count : 'X'}/6\n${grid}\n${location.origin}/wordle/`);
  $('#again').innerHTML = $('#new').innerHTML;
  $('#again').onclick = () => { dialog.close(); $('#new').click(); };
}

$('#results').onclick = result;
$('#new').onclick = () => select(false, game.practice && over(game.practice));
document.addEventListener('keydown', e => {
  if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || over()) return;
  if (e.key === 'Enter' && !draft && document.activeElement?.matches('button:focus-visible')) return;
  if (e.key !== 'Enter' && e.key !== 'Backspace' && !letter(e.key)) return;
  e.preventDefault();
  if (!e.repeat || e.key === 'Backspace') input(e.key);
});
select(true);
