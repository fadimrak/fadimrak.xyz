const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('asciiart/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const elements = Object.fromEntries(['art', 'name', 'copy', 'note'].map(id => [id, {
  style: {}, value: '', textContent: '', addEventListener() {}
}]));
let sharedURL;
const context = vm.createContext({
  document: { getElementById: id => elements[id] },
  innerWidth: 1280, innerHeight: 900, addEventListener() {},
  matchMedia: () => ({ matches: false }), requestAnimationFrame() {},
  location: { hash: '', pathname: '/asciiart/', search: '' },
  history: { replaceState: (_, __, url) => { sharedURL = url; } },
  setTimeout() {}, navigator: {}
});
vm.runInContext(source, context);
const run = code => vm.runInContext(code, context);

for (const [width, height] of [[1280, 900], [390, 844], [320, 568], [844, 390]]) {
  context.innerWidth = width;
  context.innerHeight = height;
  for (const name of ['', 'G', 'P', 'L', 'Z', 'fadimrak', 'çiğdem', 'a'.repeat(30), '123😀']) {
    elements.name.value = name;
    run(`flowers = []; apply(${JSON.stringify(name)}); flowers.forEach(F => F.e = 1); frame(0); frame(.05);`);
    assert.equal(run('ch.length'), run('W * H'));
    assert.ok(run('col.every(c => !c || /^#[0-9a-f]{6}$/i.test(c))'));
    assert.ok(run('flowers.every(F => F.C.every(Number.isFinite) && F.n.every(Number.isFinite))'));
    assert.ok(run('letters.length <= 20'));
    assert.equal(elements.copy.hidden, !run('letters.length'));
  }
}

// Exercise every flower, including species that use bells or compound branches.
context.innerWidth = 1280;
context.innerHeight = 900;
for (const letter of run('ALPHA')) {
  elements.name.value = letter;
  run(`flowers = []; apply(${JSON.stringify(letter)}); flowers.forEach(F => F.e = 1); frame(.1);`);
  assert.ok(run('idb.some(id => id >= 256 && id < 512)'), `${letter}: flower is visible`);
}

elements.name.value = 'çiğdem';
run(`apply('çiğdem');`);
assert.equal(run('letters.join("")'), 'ÇİĞDEM');
assert.equal(sharedURL, '#' + encodeURIComponent('çiğdem'));
assert.equal(run(`setName('a'.repeat(30))`), true);

// Repeated letters keep separate flowers and reflow without losing their identities.
run(`flowers = []; setName('AAA');`);
assert.equal(run('new Set(flowers.map(F => F.key)).size'), 5);
// The bouquet turns a full circle on its axis: the camera angle keeps advancing.
const angles = [0, 4, 9, 16, 24].map(t => { run(`flowers.forEach(F => F.e = 1); frame(${t});`); return run('Math.atan2(sT, cT)'); });
assert.ok(new Set(angles.map(a => a.toFixed(2))).size === angles.length, 'bouquet spins');
assert.ok(angles.some(a => Math.abs(a) > 1.5), 'spin goes past a quarter turn');
run(`setName(''); for(let t = 24.1; t <= 27; t += .1) frame(t);`);
assert.equal(run('flowers.length'), 0);
console.log('Passed: 4 viewports, all 29 flowers, Turkish input, shared links, limits, and animation transitions.');
