import { read, save } from './core.js';

export const $ = selector => document.querySelector(selector);
const paths = {
  games: 'M8 5h8q4 0 5 7l1 5a2.5 2.5 0 0 1-4 2l-3-3H9l-3 3a2.5 2.5 0 0 1-4-2l1-5Q4 5 8 5ZM6 11h4m-2-2v4m7-1h.1m2.5-2.5h.1',
  down: 'm6 9 6 6 6-6',
  stats: 'M3 20V10h6v10zm6 0V4h6v16zm6 0v-7h6v7z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01',
  audio: 'M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  close: 'M6 6l12 12M6 18 18 6',
  date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M8 15h1m3 0h1',
  endless: 'M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c2 0 3-1 6-5s4-5 6-5a5 5 0 0 1 0 10c-2 0-3-1-6-5Z',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  back: 'M20 12H4m6-6-6 6 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  erase: 'M9 5h13v14H9l-7-7ZM12 9l6 6m0-6-6 6',
  check: 'm4 12 5 5L20 6',
  watch: 'M20.5 14a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM10 2h4m-2 8v4l2 1m4-8 2-2',
  sea: 'M2 7q3 3 5 0t5 0 5 0 5 0M2 12q3 3 5 0t5 0 5 0 5 0M2 17q3 3 5 0t5 0 5 0 5 0',
  sub: 'M10 9h6a5 5 0 0 1 0 10h-6a5 5 0 0 1 0-10ZM5 14H2m0-2v4m9-7V5h3m2 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  cart: 'M2 9h20l-3 8H5ZM5 9l2-5 5 2 4-3 4 6M9 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm8 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
  gem: 'M6 4h12l4 6-10 11L2 10Zm-4 6h20M10 4l-2 6 4 11 4-11-2-6',
  archive: 'M3 4v6h6M3.3 10a9 9 0 1 1 1.4 7M12 8v5l3 2',
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-4 1h8',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const numbers = pairs => `<div class="numbers">${pairs.map(([label, n]) =>
  `<div><strong>${n}</strong>${label}</div>`).join('')}</div>`;

const dialog = document.createElement('dialog');
dialog.setAttribute('aria-labelledby', 'popup-title');
document.body.append(dialog);
dialog.onclick = e => {
  if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
};

// Only site-authored markup goes into popups. Player input is rendered with textContent.
export function popup(title, html) {
  dialog.innerHTML = `<article><button data-close aria-label="Kapat">${icon('close')}</button>
    <h2 id="popup-title">${title}</h2>${html}</article>`;
  dialog.showModal();
  dialog.scrollTop = 0;
  return dialog;
}

let muted = read('muted', false), audio;
const notes = { tap: [440], miss: [196, 146], hit: [523, 659], win: [523, 659, 784, 1047] };
export function sound(type) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  notes[type].forEach((frequency, index) => {
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.connect(gain).connect(audio.destination);
    const t = audio.currentTime + 0.095 * index;
    const duration = type === 'tap' ? 0.055 : 0.25;
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    tone.start(t);
    tone.stop(t + duration);
  });
}

export function toolbar(help, statistics) {
  $('header').innerHTML = `
    <button id="switcher">${icon('games')} Oyunlar ${icon('down')}</button>
    <div class="tools">
      <button id="audio"></button>
      <button id="stats" title="İstatistikler" aria-label="İstatistikler">${icon('stats')}</button>
      <button id="help" title="Nasıl oynanır?" aria-label="Nasıl oynanır?">${icon('help')}</button>
    </div>`;
  $('#switcher').onclick = () => popup('Oyunlar', `
    <nav>
      <a href="/wordle/">Beş Harf <span>Wordle</span></a>
      <a href="/krillion/">Derin Dalış <span>Krillion</span></a>
      <a href="/minellion/">Maden Avı <span>Minellion</span></a>
      <a href="/games/">Overdrive <span>Yarış</span></a>
      <a href="/">${icon('back')} fadimrak.xyz</a>
    </nav>`);
  const toggle = $('#audio');
  function updateAudio() {
    toggle.innerHTML = icon(muted ? 'mute' : 'audio');
    toggle.title = toggle.ariaLabel = muted ? 'Sesi aç' : 'Sesi kapat';
  }
  updateAudio();
  toggle.onclick = () => {
    muted = !muted;
    save('muted', muted);
    updateAudio();
    sound('hit');
  };
  $('#help').onclick = help;
  $('#stats').onclick = statistics;
}

export function share(button, text) {
  button.innerHTML = icon('copy') + ' Sonucu kopyala';
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.innerHTML = icon('check') + ' Kopyalandı';
    } catch {
      popup('Sonucu kopyala', '<textarea readonly aria-label="Sonuç" rows="9"></textarea>');
      const field = $('dialog textarea');
      field.value = text;
      field.select();
    }
  };
}
