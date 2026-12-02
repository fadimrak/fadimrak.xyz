const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('asciiart/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function setup(reduced = false) {
  const elements = Object.fromEntries(['art', 'name', 'copy', 'note'].map(id => [id, {
    style: {}, value: '', textContent: '', addEventListener() {}
  }]));
  const events = {}, rafs = new Map(), timers = new Map();
  let id = 0, clock = 0;
  const document = { hidden: false, getElementById: key => elements[key] };
  const context = vm.createContext({
    document, location: { hash: '', pathname: '/asciiart/', search: '' },
    history: { replaceState() {} }, navigator: {},
    addEventListener(name, fn) { events[name] = fn; },
    matchMedia: () => ({ matches: reduced }),
    performance: { now: () => clock },
    requestAnimationFrame(fn) { rafs.set(++id, fn); return id; },
    cancelAnimationFrame(key) { rafs.delete(key); },
    setTimeout(fn, delay) { timers.set(++id, { fn, delay }); return id; },
    clearTimeout(key) { timers.delete(key); }
  });
  const run = code => vm.runInContext(code, context);
  run(source);
  return { run, context, elements, document, events, rafs, timers, tickClock(ms) { clock += ms; } };
}
const app = setup();
const { run, elements } = app;
for (const name of ['', 'fadimrak', 'çiğdem', 'a'.repeat(21), '123😀']) {
  run('flowers = [];');
  elements.name.value = name;
  run('apply(' + JSON.stringify(name) + '); flowers.forEach(F => F.e = 1); lavT = 5; frame(5);');
  assert.ok(elements.art.innerHTML.includes('<span'));
  assert.ok(run('col.every(c => !c || /^#[0-9a-f]{6}$/i.test(c))'));
  assert.equal(elements.copy.hidden, !run('letters.length'));
}
run("apply('a'.repeat(21));");
assert.equal(elements.note.textContent, 'Only the first 20 letters were used');
assert.equal(run("setName('çiğdem'); letters.join('')"), 'ÇİĞDEM');
run('globalThis.buffers = [ch, col, zb, idb, dkb]; frame(6);');
assert.ok(run('[ch, col, zb, idb, dkb].every((buffer, i) => buffer === buffers[i])'));

// A slow frame must leave a proportional idle period, with only one scheduled loop.
let drawn = 0;
app.context.fakeFrame = () => { drawn++; app.tickClock(100); };
run('frame = fakeFrame;');
assert.equal(app.rafs.size, 1);
function paint() {
  const [id, fn] = app.rafs.entries().next().value;
  app.rafs.delete(id); fn(1000);
}
paint();
assert.equal(drawn, 1);
assert.equal(app.timers.size, 1);
assert.equal([...app.timers.values()][0].delay, 300);
app.document.hidden = true;
app.events.visibilitychange();
assert.equal(app.rafs.size + app.timers.size, 0);
app.document.hidden = false;
app.events.visibilitychange();
app.events.pageshow();
assert.equal(app.rafs.size, 1);
app.events.pagehide();
assert.equal(app.rafs.size + app.timers.size, 0);
run('startAnimation();');
assert.equal(app.rafs.size, 0);
app.events.pageshow();
assert.equal(app.rafs.size, 1);
paint();
app.events.pagehide();
assert.equal(app.rafs.size + app.timers.size, 0);

const still = setup(true);
assert.equal(still.rafs.size + still.timers.size, 0);
still.elements.name.value = 'Ada';
still.run("apply('Ada');");
assert.ok(still.elements.art.innerHTML.includes('<span'));
assert.equal(still.run('flowers.every(F => F.e === 1)'), true);
still.run("apply('');");
assert.equal(still.run('flowers.length'), 0);
assert.equal(still.rafs.size + still.timers.size, 0);
for (let i = 0; i < 20; i++) {
  const page = setup();
  page.events.pagehide();
  assert.equal(page.rafs.size + page.timers.size, 0);
}
assert.ok(!fs.readFileSync('asciiart/index.html', 'utf8').includes('planets'));
assert.ok(!fs.existsSync('asciiart/planets.js'));
console.log('Passed: flowers, Turkish names, shared input, reusable buffers, adaptive frame pacing, hide/show cleanup, single loop, and reduced motion.');
