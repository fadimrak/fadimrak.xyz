import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatJson, pageIndexes } from './workbench.js';

test('PDF page ranges keep the requested order and include each page once', () => {
  assert.deepEqual(pageIndexes(' 3-5, 1, 3 ', 5), [2, 3, 4, 0]);
});

test('PDF page ranges reject invalid, backwards and out-of-bounds inputs', () => {
  for (const value of ['', '0', '3-1', '1,', '1-8', '2.5']) {
    assert.throws(() => pageIndexes(value, 5), /page/i, value);
  }
});

test('JSON formatting preserves numeric precision, duplicate keys and content inside strings', () => {
  const compact = '{"n":12345678901234567890,"n":["a b,{}",{},[]]}';
  const pretty = ['{', '  "n": 12345678901234567890,', '  "n": [', '    "a b,{}",', '    {},', '    []', '  ]', '}'].join('\n');
  assert.equal(formatJson(compact), pretty);
  assert.equal(formatJson(pretty, 0), compact);
  assert.throws(() => formatJson('{"bad":}'), SyntaxError);
});
