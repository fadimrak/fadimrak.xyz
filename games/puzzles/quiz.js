import { dateText, read, save, shuffled, stats, today } from './core.js';
import { dailySet, match, ROUND, total } from './trivia.js';
import { $, icon, numbers, popup, share, sound, toolbar } from './ui.js';

const ranks = ['Yaygın', 'Az rastlanan', 'Nadir', 'Çok nadir', 'Eşsiz'];
const symbols = ['🟦', '🟩', '🟨', '🟪', '💎'];

export function startQuiz({ id, questions, seconds, points }) {
  const mine = id === 'minellion';
  const unit = mine ? 'blok' : 'puan';
  const emblem = icon(mine ? 'gem' : 'sea');
  const title = $('h1').textContent;
  const storeKey = id + '.v1';
  const data = read(storeKey, { history: {} });
  let mode, run, deck, ticker;

  const depth = score => mine ? `${score} blok · Y = ${64 - score}` : `${(score * 10).toLocaleString('tr')} m`;
  const subtitle = () => mode === 'practice' ? 'Sınırsız' : dateText(run.day);
  const persist = () => { if (mode === 'daily') save(storeKey, data); };
  const full = () => run.results.length === ROUND;
  const question = () => deck[run.results.length];
  const startLabel = $('#daily').textContent;
  const panes = [$('#home'), $('#play'), $('#summary')];

  for (const element of document.querySelectorAll('[data-icon]')) {
    element.insertAdjacentHTML('afterbegin', icon(element.dataset.icon));
  }
  function show(pane) {
    for (const section of panes) section.hidden = section.id !== pane;
    document.body.dataset.view = pane;
    window.scrollTo(0, 0);
  }

  function home() {
    clearInterval(ticker);
    const saved = data.daily?.day === today() && data.daily;
    const label = !saved ? startLabel : saved.results.length === ROUND ? 'Günün sonucu' : 'Devam et';
    $('#daily').innerHTML = icon('date') + label;
    $('#edition').textContent = dateText(today());
    show('home');
  }

  function help() {
    popup('Nasıl oynanır?', `
      <p>Her soru için ${seconds} saniyen var. ${mine ? 'Minecraft’tan' : 'Kategoriye uyan'} bir cevap yaz. Listede yoksa süre dolana kadar tekrar deneyebilirsin.</p>
      <p>Süre bitince kutudaki cevap sayılır. Boş bıraktığın sorudan puan alamazsın.</p>
      <div class="tiers">${ranks.map((rank, i) => `<div><span class="rank${i}">${rank}</span><b>${points[i]} ${unit}</b></div>`).join('')}</div>
      <p>${mine ? 'Y = 64’ten başla. 128 blok kazarak ana kayaya ulaş. Türkçe ve İngilizce adlar geçerli.' : 'Her puan seni 10 metre aşağı indirir. Hedefin 7.000 metre.'}</p>
      <small>Nadirlik dereceleri önceden belirlendi. Günlük sorular Türkiye saatiyle gece yarısında yenilenir.</small>
      ${mine ? '<small>Sorular Java 1.21.4 sürümüne göre hazırlandı. Bu bağımsız oyun Mojang veya Microsoft ile bağlantılı değildir.</small>' : ''}`);
  }

  toolbar(help, () => {
    const { days, streak, longest } = stats(data.history);
    const scores = Object.values(data.history);
    const best = Math.max(0, ...scores);
    popup('Günlük istatistikler', numbers([['Oyun', days.length], ['Seri', streak], ['En iyi seri', longest]]) +
      `<p>En iyi skorun <b>${best} ${unit}</b></p>
       <p>Ortalaman <b>${Math.round(scores.reduce((sum, n) => sum + n, 0) / (days.length || 1))} ${unit}</b></p>
       <small>En az bir doğru cevapla bitirdiğin her günlük oyun serini uzatır. Kayıtların bu tarayıcıda saklanır.</small>`);
  });
  $('#how').onclick = help;
  $('#archive').onclick = () => {
    const lastWeek = Array.from({ length: 7 }, (_, i) => today() - 1 - i);
    const dialog = popup('Arşiv', `<p>Son yedi günü yeniden oyna. Günlük serin değişmez.</p><nav>${lastWeek.map(day =>
      `<button data-day="${day}">${dateText(day)} <span>${data.history[day] === undefined ? 'Oyna' : data.history[day] + ' ' + unit}</span></button>`
    ).join('')}</nav>`);
    dialog.querySelector('nav').onclick = e => {
      const target = e.target.closest('button');
      if (!target) return;
      dialog.close();
      start('archive', Number(target.dataset.day));
    };
  };
  $('#daily').onclick = () => start('daily');
  $('#practice').onclick = () => start('practice');

  $('#play').innerHTML = `
    <div class="edition" id="mode"></div>
    <div class="panel">
      <div class="hud">
        <b id="step"></b>
        <span id="score"></span>
      </div>
      <div class="steps"></div>
      <div id="asking">
        <div class="count">${icon('watch')} <span role="timer" id="remaining"></span></div>
        <div class="track"><div></div></div>
        <h2 id="prompt"></h2>
        <form>
          <input id="guess" maxlength="70" placeholder="Cevabını yaz…" aria-labelledby="prompt"
            autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send">
          <button type="submit" class="action" aria-label="Gönder">${icon('arrow')}</button>
        </form>
        <div id="notice" role="status"></div>
        <div class="links">
          <button id="hint">İpucu al</button>
          <button id="skip">Pas geç ${icon('arrow')}</button>
        </div>
      </div>
      <div id="feedback" aria-live="polite">
        <div id="award"></div>
        <h2 id="accepted"></h2>
        <p id="example"></p>
        <div class="depth">
          <div class="route"><i></i><span>${icon(mine ? 'cart' : 'sub')}</span></div>
          <div class="ends"><span>${mine ? 'Yüzey' : '0 m'}</span><b id="level"></b><span>${mine ? '128 blok' : '7.000 m'}</span></div>
        </div>
        <button id="next" class="action"></button>
      </div>
    </div>
    <button class="leave">${icon('back')} Menü</button>`;

  const field = $('#guess');
  function start(nextMode, day = today()) {
    mode = nextMode;
    sound('tap');
    deck = mode === 'practice' ? shuffled(questions, Math.random() * 4294967296).slice(0, ROUND)
      : dailySet(questions, day, questions.length);
    run = { day, results: [], draft: '' };
    if (mode === 'daily') {
      if (data.daily?.day === day) run = data.daily;
      else data.daily = run;
    }
    if (full()) return summary();
    $('#mode').textContent = subtitle();
    show('play');
    if (run.review) review();
    else ask();
  }

  function hud(index) {
    const value = total(run.results);
    document.body.style.setProperty('--shade', Math.min(value / (mine ? 128 : 700), 1) * .55);
    $('#step').textContent = `Soru ${index} / ${ROUND}`;
    $('#score').innerHTML = emblem + (mine ? '' : value + ' puan · ') + depth(value);
    $('.steps').innerHTML = Array.from({ length: ROUND }, (_, i) => {
      const result = run.results[i];
      return `<i class="${result ? 'rank' + result.rank : i === index - 1 ? 'current' : ''}"></i>`;
    }).join('');
  }

  function ask() {
    run.review = false;
    run.deadline ??= Date.now() + seconds * 1000;
    persist();
    hud(run.results.length + 1);
    $('#feedback').hidden = true;
    $('#asking').hidden = false;
    $('#prompt').textContent = question().prompt;
    $('#hint').hidden = mode !== 'practice';
    $('#notice').textContent = '';
    field.value = run.draft;
    field.focus({ preventScroll: true });
    ticker = setInterval(tick, 100);
    tick();
  }
  function tick() {
    const remaining = run.deadline - Date.now();
    if (remaining <= 0) return finish(match(question(), field.value));
    $('#remaining').textContent = Math.ceil(remaining / 1000) + ' sn';
    $('.track div').style.transform = `scaleX(${remaining / (seconds * 1000)})`;
    $('#asking').classList.toggle('urgent', remaining <= 5000);
  }
  field.oninput = () => {
    $('#notice').textContent = '';
    run.draft = field.value;
    persist();
  };
  $('#asking form').onsubmit = e => {
    e.preventDefault();
    const answer = match(question(), field.value);
    if (answer || Date.now() >= run.deadline) return finish(answer);
    sound('miss');
    $('#notice').textContent = field.value.trim() ? 'Listede yok. Başka bir cevap dene.' : 'Bir cevap yaz.';
    field.select();
  };
  $('#hint').onclick = () => {
    const name = question().answers.find(a => a.rank === 3).name;
    $('#notice').textContent = `Nadir bir cevap “${name[0]}” ile başlıyor. ${name.length} karakter.`;
    field.focus();
  };
  $('#skip').onclick = () => finish();
  function finish(answer) {
    clearInterval(ticker);
    const rank = answer?.rank ?? -1;
    run.results.push({ name: answer?.name || '', points: points[rank] ?? 0, rank });
    run.review = true;
    run.draft = '';
    delete run.deadline;
    if (mode === 'daily' && full()) data.history[run.day] = total(run.results);
    persist();
    sound(rank < 0 ? 'miss' : rank === 4 ? 'win' : 'hit');
    review();
  }
  function review() {
    const result = run.results.at(-1);
    const best = deck[run.results.length - 1].answers.at(-1);
    hud(run.results.length);
    $('#asking').hidden = true;
    $('#feedback').hidden = false;
    $('#award').className = 'rank' + result.rank;
    $('#award').textContent = `${ranks[result.rank] || 'Boş'} · +${result.points} ${unit}`;
    $('#accepted').textContent = result.name || 'Cevap yok';
    $('#example').textContent = result.rank === 4 ? 'En nadir cevabı buldun!' : 'En nadir cevap · ' + best.name;
    const goal = mine ? 128 : 700;
    const value = total(run.results);
    const position = score => Math.min(100, 100 * score / goal) + '%';
    $('.route').style.setProperty('--from', position(value - result.points));
    $('.route').style.setProperty('--to', position(value));
    const layers = mine
      ? [[128, 'Ana kaya'], [110, 'Elmas'], [64, 'Derin kayrak taşı'], [32, 'Demir'], [1, 'Taş']]
      : [[600, 'Hadal bölge'], [400, 'Abisal bölge'], [100, 'Gece yarısı kuşağı'], [20, 'Alacakaranlık kuşağı'], [1, 'Güneşli bölge']];
    $('#level').textContent = layers.find(([minimum]) => value >= minimum)?.[1] || '';
    $('#next').innerHTML = (full() ? 'Sonucu gör' : 'Sonraki soru') + icon('arrow');
    $('#next').focus({ preventScroll: true });
  }
  $('#next').onclick = () => full() ? summary() : ask();
  $('#play .leave').onclick = home;

  function summary() {
    const score = total(run.results);
    const caption = mine ? (score >= 128 ? 'Ana kayaya ulaştın!' : 'Kazı tamamlandı') : 'Dalış tamamlandı';
    $('#summary').innerHTML = `
      <div class="panel">
        <div class="edition"></div>
        <h2>${caption}</h2>
        <div id="final-score">${emblem} ${mine ? depth(score) : score + ' puan · ' + depth(score)}</div>
        <div id="log"></div>
        <button class="action" id="share"></button>
        <button class="action alt" id="again">${icon('endless')} Sınırsız oyna</button>
      </div>
      <button class="leave">${icon('back')} Menü</button>`;
    $('#summary .edition').textContent = subtitle();
    run.results.forEach((result, i) => {
      const item = document.createElement('details');
      const q = deck[i];
      item.innerHTML = `<summary><span>${i + 1}</span><strong></strong><b></b>${icon('down')}</summary>
        <p>${q.prompt}</p>
        ${ranks.map((name, rank) => `<p><b>${name} (+${points[rank]})</b> · ${q.answers.filter(a => a.rank === rank).map(a => a.name).join(', ')}</p>`).join('')}`;
      item.querySelector('strong').textContent = result.name || '—';
      item.querySelector('b').textContent = '+' + result.points;
      $('#log').append(item);
    });
    const emoji = run.results.map(r => symbols[r.rank] || '⬜').join('');
    share($('#share'), `${title} · ${subtitle()}\n${score} ${unit} · ${mine ? 'Y = ' + (64 - score) : depth(score)}\n${emoji}\n${location.origin}/${id}/`);
    $('#again').onclick = () => start('practice');
    $('#summary .leave').onclick = home;
    show('summary');
  }
  home();
}
