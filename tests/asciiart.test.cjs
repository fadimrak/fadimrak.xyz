const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const elements = Object.fromEntries(['art', 'name', 'copy', 'note', 'traits', 'heading', 'flowers-mode', 'planets-mode'].map(id => [id, {
  style: {}, value: '', textContent: '', attributes: {},
  setAttribute(key, value) { this.attributes[key] = value; }, addEventListener() {}
}]));
const location = new URL('https://fadimrak.xyz/asciiart/');
const context = vm.createContext({
  document: { getElementById: id => elements[id] }, location, URL,
  history: { replaceState(_, __, value) { location.href = new URL(value, location).href; } },
  addEventListener() {}, matchMedia: () => ({ matches: false }), requestAnimationFrame() {}, setTimeout() {}, navigator: {}
});
const run = code => vm.runInContext(code, context);
run(fs.readFileSync('asciiart/planets.js', 'utf8'));
run(fs.readFileSync('asciiart/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);

assert.equal(run('mode'), 'flowers');
run("input.value = 'Alice'; setMode('planets'); frame(1);");
assert.equal(location.search, '?mode=planets');
assert.equal(location.hash, '#Alice');
assert.equal(elements['planets-mode'].attributes['aria-pressed'], 'true');
assert.ok(elements.art.innerHTML.includes('<span'));
assert.ok(elements.traits.textContent.includes('A: Ocean world'));
const snapshot = run('JSON.stringify(planet)');
run("input.value = ''; fromURL();");
assert.equal(run('JSON.stringify(planet)'), snapshot);
run("setMode('flowers'); frame(2);");
assert.equal(location.search, '');
assert.equal(elements.name.value, 'Alice');
assert.equal(elements.traits.hidden, true);
assert.equal(elements.name.attributes['aria-label'], 'Name or word; each letter becomes a flower');

// Every supported letter has its own trait and a distinct, repeatable rendering.
const frames = new Set();
for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÇĞİÖŞÜ') {
  const result = run(`(() => {
    const p = NamePlanet.create(${JSON.stringify(letter)}), ch = new Array(15900).fill(' '), col = new Array(15900).fill('');
    NamePlanet.draw(p, ch, col, 150, 106, 1);
    return { trait: p.traits[0], frame: JSON.stringify([ch, col]), colors: col.every(c => !c || /^#[0-9a-f]{6}$/.test(c)) };
  })()`);
  assert.ok(result.trait.startsWith(letter + ':'));
  assert.ok(result.colors);
  frames.add(result.frame);
}
assert.equal(frames.size, 32);
assert.equal(run("JSON.stringify(NamePlanet.create('alice')) === JSON.stringify(NamePlanet.create('ALICE'))"), true);
assert.notEqual(run("NamePlanet.create('Alice').seed"), run("NamePlanet.create('Celia').seed"));
assert.equal(run("NamePlanet.create('123😀').letters.length"), 0);
assert.equal(run("NamePlanet.create('çığöşü').letters.length"), 6);
assert.equal(run("NamePlanet.create('a'.repeat(21)).cut"), true);
run("input.value = 'a'.repeat(21); setMode('planets');");
assert.equal(elements.note.textContent, 'Only the first 20 letters were used');
run("input.value = ''; apply(''); frame(3);");
assert.equal(elements.copy.hidden, true);
assert.ok(elements.traits.textContent.includes('Type a name'));
location.href = 'https://fadimrak.xyz/asciiart/?mode=planets#%E0%A4%A';
assert.doesNotThrow(() => run('fromURL(); frame(4);'));
console.log('Passed: 32 letter traits, deterministic worlds, rendering, mode switching, shared URLs, limits, and malformed links.');
