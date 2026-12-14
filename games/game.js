import { events, rounds, course, Race, timeText } from './race.js';
import { RaceView } from './view.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const tiles = [...document.querySelectorAll('.tile')];
const covers = [...document.querySelectorAll('#art img')];
const panel = $('panel');
const audio = new Sound();
const keys = new Set(),
  pointers = new Map();
const tracks = new Map();
const cached = {};
let mode = 0,
  state = 'menu',
  race,
  view,
  prior,
  remaining,
  messageUntil,
  frameId,
  last,
  carry;
let relay = false;
let assisted = load('assist') !== 'off';
const selected = events.map((_, i) =>
  Math.min(rounds.length - 1, Math.max(0, parseInt(load('track' + i), 10) || 0)),
);

function load(key) {
  try {
    return localStorage.getItem('overdrive.' + key) ?? cached[key];
  } catch {
    return cached[key];
  }
}
function save(key, value) {
  cached[key] = value;
  try {
    localStorage.setItem('overdrive.' + key, value);
  } catch {
    /* Records still work for this session if storage is blocked. */
  }
}

function currentTrack(i = mode) {
  const key = i + '-' + selected[i];
  if (!tracks.has(key)) tracks.set(key, course(i, selected[i]));
  return tracks.get(key);
}

function bestKey(combined = relay) {
  const id = combined ? 'relay-' + selected.join('-') : mode + '-' + selected[mode];
  return 'v2.' + id + (assisted ? '.light' : '.off');
}

function refreshSetup() {
  const track = currentTrack();
  $('track-no').textContent = 'Track 0' + (selected[mode] + 1) + ' / 0' + rounds.length;
  $('venue').textContent = track.def.venue;
  $('category').textContent = events[mode].category + ' · 2 laps · ' + (track.length / 1000).toFixed(2) + ' km';
  $('handling').textContent = assisted ? 'Light' : 'Off';
  $('assist').title = assisted
    ? 'Steering correction and corner cues on. Click for manual steering.'
    : 'Manual steering. Click for light steering correction and corner cues.';
  $('assist').setAttribute('aria-pressed', String(assisted));
  const points = track.frames.filter((_, i) => i % 12 === 0);
  const xs = points.map((f) => f.x),
    zs = points.map((f) => f.z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs),
    w = Math.max(...xs) - x0,
    h = Math.max(...zs) - z0;
  const k = Math.min(68 / w, 46 / h);
  $('route')
    .querySelector('path')
    .setAttribute(
      'd',
      'M' +
        points
          .map((p) => (38 + k * (p.x - x0 - w / 2)).toFixed(1) + ' ' + (26 + k * (p.z - z0 - h / 2)).toFixed(1))
          .join('L') +
        'Z',
    );
  const best = Number(load(bestKey(false)));
  $('record').hidden = !best;
  if (best) $('record').querySelector('strong').textContent = timeText(best);
}
function cycleTrack(d) {
  selected[mode] = (selected[mode] + rounds.length + d) % rounds.length;
  save('track' + mode, String(selected[mode]));
  refreshSetup();
  audio.unlock();
  audio.play('click');
}
$('prev-track').onclick = () => cycleTrack(-1);
$('next-track').onclick = () => cycleTrack(1);
$('assist').onclick = () => {
  assisted = !assisted;
  save('assist', assisted ? 'light' : 'off');
  refreshSetup();
  audio.unlock();
  audio.play('click');
};

function select(index) {
  mode = (index + events.length) % events.length;
  const event = events[mode];
  const [first, second] = event.title.split(' ');
  $('first').textContent = first;
  $('second').textContent = second;
  refreshSetup();
  $('relay').hidden = !load('relayReady') && !events.some((_, i) => Number(load('best' + i)) > 0);
  tiles.forEach((tile, i) => {
    tile.setAttribute('aria-pressed', mode === i);
    covers[i].classList.toggle('current', mode === i);
  });
  $('event').classList.remove('reveal');
  void $('event').offsetWidth;
  $('event').classList.add('reveal');
}
select(0);

function activateMode(index) {
  audio.unlock();
  audio.play('click');
  select(index);
}
tiles.forEach((tile, i) => (tile.onclick = () => activateMode(i)));

function icon(button, id, label, shortcut = '') {
  button.querySelector('use').setAttribute('href', '#' + id);
  button.setAttribute('aria-label', label);
  button.title = label + shortcut;
}
audio.enabled = load('muted') !== 'yes';
function soundIcons() {
  document.querySelectorAll('.audio').forEach((button) => {
    icon(button, audio.enabled ? 'speaker' : 'mute', audio.enabled ? 'Mute' : 'Unmute', ' (M)');
    button.onclick = () => {
      audio.toggle();
      save('muted', audio.enabled ? 'no' : 'yes');
      soundIcons();
    };
  });
}
soundIcons();

const full = $('fullscreen');
full.hidden = !document.fullscreenEnabled;
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    full.hidden = true;
  }
};
document.addEventListener('fullscreenchange', () =>
  icon(
    full,
    document.fullscreenElement ? 'shrink' : 'expand',
    document.fullscreenElement ? 'Exit full screen' : 'Full screen',
  ),
);

function openPanel(type) {
  const help = type === 'controls',
    paused = type === 'pause',
    done = type === 'result',
    error = type === 'error';
  const intro = type === 'relay';
  panel.dataset.type = type;
  $('panel-event').textContent = intro
    ? 'Bonus event'
    : done && relay
      ? 'Triple Shift'
      : currentTrack().def.venue + ' · Assist ' + (assisted ? 'light' : 'off');
  $('heading').textContent = intro
    ? 'Triple Shift'
    : help
      ? 'Controls'
      : paused
        ? 'Paused'
        : error
          ? 'Start failed'
          : ['', 'Victory!', '2nd place', '3rd place', '4th place', '5th place', '6th place'][race.rank];
  $('close').hidden = done || error;
  $('score').hidden = !done;
  $('problem').hidden = !error;
  $('help').hidden = !help && !paused;
  $('intro').hidden = !intro;
  $('bonus').hidden = relay;
  $('stages').textContent = events.map((_, i) => currentTrack(i).def.venue).join(' → ');
  const best = Number(load(bestKey(true)));
  $('relay-best').textContent = best ? 'Personal best  ·  ' + timeText(best) : '';
  $('tip').textContent = events[mode].tip;
  $('brake-help').hidden = mode !== 2;
  $('vertical').textContent = mode === 2 ? 'Climb / Dive' : 'Gas / Brake';
  panel.querySelector('.mobile-guide').textContent =
    mode === 2
      ? 'Turn with the arrows. Use Up and Down to change altitude and Brake to slow down.'
      : 'Hold Gas with your right thumb and steer with your left. Tap the bolt for boost.';
  $('confirm').textContent = intro
    ? 'Start relay'
    : help
      ? 'Got it'
      : paused
        ? 'Resume'
        : done
          ? 'Race again'
          : 'Back to events';
  $('restart').hidden = !paused && (!done || relay);
  $('restart').textContent = done ? 'Next race' : 'Restart';
  $('leave').hidden = help || error || intro;
  panel.querySelector('.audio').hidden = !paused;
  if (!panel.open) panel.showModal();
  $('confirm').focus({ preventScroll: true });
}
$('controls').onclick = () => openPanel('controls');
$('relay').onclick = $('bonus').onclick = () => openPanel('relay');

function updateCamera() {
  const label = view.onboard ? 'Chase camera' : 'Onboard camera';
  $('camera').setAttribute('aria-label', label);
  $('camera').title = label + ' (C)';
}
$('camera').onclick = () => {
  if (!view) return;
  view.onboard = !view.onboard;
  save('view', view.onboard ? 'onboard' : 'chase');
  updateCamera();
};

function clearKeys() {
  keys.clear();
  pointers.clear();
  document.querySelectorAll('#touch .pressed').forEach((b) => b.classList.remove('pressed'));
}
function pause() {
  if (!['countdown', 'racing'].includes(state)) return;
  prior = state;
  state = 'paused';
  cancelAnimationFrame(frameId);
  clearKeys();
  audio.engine(null);
  openPanel('pause');
}
function resume() {
  panel.close();
  state = prior;
  last = performance.now();
  audio.unlock();
  frameId = requestAnimationFrame(tick);
}
function leave() {
  cancelAnimationFrame(frameId);
  state = 'menu';
  relay = false;
  panel.close();
  clearKeys();
  audio.engine(null);
  $('race').hidden = true;
  $('menu').hidden = false;
  view?.clear();
  select(mode);
  $('start').focus({ preventScroll: true });
}
function dismiss() {
  if (panel.dataset.type === 'relay' && state === 'result') openPanel('result');
  else if (state === 'paused') resume();
  else if (state === 'menu') panel.close();
  else leave();
}
$('pause').onclick = pause;
$('leave').onclick = leave;
$('close').onclick = dismiss;
panel.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
$('confirm').onclick = () => {
  if (panel.dataset.type === 'relay') {
    relay = true;
    start();
  } else if (state === 'result') start();
  else dismiss();
};
$('restart').onclick = () => {
  if (state === 'result') select(mode + 1);
  start();
};

function signal(text) {
  $('signal').classList.remove('switch');
  $('signal').textContent = text;
  $('signal').classList.remove('pop');
  void $('signal').offsetWidth;
  $('signal').classList.add('pop');
  audio.play(text === 'Go!' ? 'go' : 'count');
}
function notify(text, sound) {
  messageUntil = race.time + 1;
  $('message').textContent = text;
  audio.play(sound);
}

async function start(previous = null) {
  if (state === 'loading') return;
  if (relay) mode = previous ? mode + 1 : 0;
  cancelAnimationFrame(frameId);
  panel.close();
  state = 'loading';
  audio.unlock();
  if (!previous || mode === 2) clearKeys();
  // Give the browser a frame to show feedback before the first WebGL setup.
  if (!view && !$('menu').hidden) {
    $('menu').inert = true;
    $('start').querySelector('span').textContent = 'Loading…';
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    $('start').querySelector('span').textContent = 'Start race';
    $('menu').inert = false;
  }
  $('menu').hidden = true;
  $('race').hidden = false;
  $('signal').textContent = 'Ready';
  $('signal').classList.remove('pop', 'switch');
  $('message').textContent = '';
  $('advice').textContent = '';
  $('progress').textContent = relay ? 'Stage' : 'Lap';
  $('air-brake').hidden = mode !== 2;
  $('gear').hidden = mode !== 0;
  document.querySelector('[data-key="ArrowDown"]').textContent = mode === 2 ? 'Down' : 'Brake';
  document.querySelector('[data-key="ArrowUp"]').textContent = mode === 2 ? 'Up' : 'Gas';
  try {
    race = new Race(currentTrack(), notify, relay, previous, assisted);
    if (!view) view = new RaceView($('world'), $('map'));
    view.onboard = load('view') === 'onboard';
    updateCamera();
    view.prepare(race.track);
    remaining = previous ? 1.9 : 3;
    messageUntil = carry = 0;
    state = 'countdown';
    draw(0);
    if (previous) {
      $('signal').textContent = events[mode].title;
      $('signal').classList.add('switch');
      audio.play('lap');
    } else signal('3');
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  } catch (err) {
    console.error(err);
    state = 'error';
    audio.engine(null);
    $('problem').textContent =
      'The 3D renderer could not start. Enable WebGL 2 and hardware acceleration in your browser, then try again.';
    openPanel('error');
  }
}
$('start').onclick = () => start();

function finish() {
  if (relay && mode < 2) {
    audio.engine(null);
    start(race);
    return;
  }
  state = 'result';
  clearKeys();
  audio.engine(null);
  audio.play('finish');
  save('relayReady', 'yes');
  const key = bestKey(),
    total = race.elapsed + race.time;
  const best = Number(load(key)),
    record = !best || total < best;
  if (record) save(key, String(total));
  $('final-time').textContent = timeText(total);
  $('best-time').textContent = timeText(record ? total : best);
  const labels = relay ? ['Land', 'Water', 'Air'] : ['Lap 1', 'Lap 2'];
  $('splits').replaceChildren(
    ...race.splits.map((seconds, i) => {
      const split = document.createElement('span');
      const label = document.createElement('small');
      label.textContent = labels[i];
      split.append(label, timeText(seconds));
      return split;
    }),
  );
  const hits = relay ? 'targets' : ['pads', 'ramps', 'rings'][mode];
  const count = relay
    ? events.reduce((sum, e, i) => sum + currentTrack(i).targets.length, 0)
    : race.track.targets.length * 2;
  $('achievement').textContent =
    (record ? 'New personal best!  ·  ' : '') + race.hits + ' / ' + count + ' ' + hits;
  openPanel('result');
}

const touchMode = matchMedia('(any-pointer: coarse)');
function draw(dt) {
  view.render(race, dt);
  const p = race.player;
  $('speed').textContent = Math.round(p.speed * 3.6);
  $('gear').textContent = p.gear;
  const { limit, turn, cornerSpeed } = race.plan;
  $('corner').hidden = !assisted || !turn || p.speed < limit * 0.9 || race.time < 1;
  if (!$('corner').hidden) {
    $('corner').classList.toggle('urgent', p.speed > limit * 1.04);
    $('corner')
      .querySelector('svg')
      .classList.toggle('right', turn > 0);
    $('turn-speed').textContent = Math.round(cornerSpeed * 3.6) + ' km/h';
  }
  $('timer').textContent = timeText(race.elapsed + race.time);
  $('lap').textContent = relay ? mode + 1 + ' / 3' : race.lap + ' / 2';
  if (race.time > 0.88 && $('signal').textContent) $('signal').textContent = '';
  $('rank').textContent = race.rank;
  $('meter').firstElementChild.style.transform = 'scaleX(' + race.charge + ')';
  $('race').classList.toggle('boosting', p.turbo);
  if (race.time >= messageUntil) $('message').textContent = race.drafting ? 'Slipstream' : '';
  if ((race.time < 2.2 || (p.speed === 0 && mode !== 2)) && !$('message').textContent) {
    $('advice').textContent = touchMode.matches
      ? mode === 2
        ? 'Up / Down to fly through the rings'
        : 'Hold Gas and steer with the arrows'
      : mode === 2
        ? 'W / S climb & dive   ·   A / D bank   ·   X brake   ·   Space boost'
        : 'W / ↑ gas   ·   A / D steer   ·   S / ↓ brake   ·   Space boost';
  } else $('advice').textContent = '';
}

const step = 1 / 120;
function tick(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if (state === 'countdown') {
    const n = Math.ceil(remaining);
    remaining -= dt;
    if (remaining <= 0) {
      state = 'racing';
      signal('Go!');
    } else if (!race.elapsed && n !== Math.ceil(remaining)) signal(String(n - 1));
  } else if (state === 'racing') {
    const active = new Set([...keys, ...pointers.values()]);
    const input = {
      left: active.has('ArrowLeft') || active.has('KeyA'),
      right: active.has('ArrowRight') || active.has('KeyD'),
      up: active.has('ArrowUp') || active.has('KeyW'),
      down: active.has('ArrowDown') || active.has('KeyS'),
      boost: active.has('Space') || active.has('ShiftLeft') || active.has('ShiftRight'),
      airBrake: active.has('KeyX'),
    };
    carry += dt;
    while (carry >= step) {
      race.update(step, input);
      carry -= step;
    }
  } else return;
  draw(dt);
  audio.engine(race);
  if (race.finished) finish();
  else frameId = requestAnimationFrame(tick);
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const key = e.code;
  if (key === 'KeyM' && !e.repeat) document.querySelector('.audio').click();
  if (panel.open) {
    if (key === 'KeyP' && state === 'paused' && !e.repeat) resume();
    return;
  }
  if (state === 'menu') {
    if (e.repeat) return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      activateMode(mode + (key === 'ArrowLeft' ? -1 : 1));
      $('start').focus({ preventScroll: true });
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      cycleTrack(key === 'ArrowUp' ? -1 : 1);
      $('start').focus({ preventScroll: true });
    } else if (key === 'Enter' && !e.target.closest('button,a')) start();
    return;
  }
  if (key === 'KeyC' && !e.repeat) $('camera').click();
  if (key === 'KeyP' || key === 'Escape') {
    e.preventDefault();
    if (!e.repeat) pause();
    return;
  }
  if (
    [
      'Space',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'KeyX',
      'ShiftLeft',
      'ShiftRight',
    ].includes(key)
  ) {
    e.preventDefault();
    keys.add(key);
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
for (const button of document.querySelectorAll('[data-key]')) {
  button.onpointerdown = (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, button.dataset.key);
    button.classList.add('pressed');
  };
  button.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId);
    if (!Array.from(pointers.values()).includes(button.dataset.key)) button.classList.remove('pressed');
  };
  button.oncontextmenu = (e) => e.preventDefault();
}
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', () => {
  if (!view?.scene || state === 'menu') return;
  view.resize();
  if (state === 'paused' || state === 'result') draw(0);
});
$('world').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  cancelAnimationFrame(frameId);
  audio.engine(null);
  state = 'error';
  $('problem').textContent =
    'The graphics connection was interrupted. Return to events and retry, or reload the page.';
  openPanel('error');
});
