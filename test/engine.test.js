import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, formatText, formatJson } from '../src/core.js';

const EXAMPLE = "// FILE: src/a.js\nimport { b } from './b.js';\n// FILE: src/b.js\nimport { a } from './a.js';\n// FILE: src/c.js\nimport fs from 'node:fs';\n";
test('analyzes the bundled example', () => {
  const r = analyze(EXAMPLE);
  assert.ok(r && typeof r.summary === 'string');
  assert.ok(Array.isArray(r.items));
  const check = function(r, assert) {
      assert.equal(r.metrics.files, 3);
      assert.ok(r.items.some(x => x.id === "CYCLE" || x.id === "CYCLE"));
    };
  check(r, assert);
});
test('formats text and JSON reports', () => {
  const r = analyze(EXAMPLE);
  assert.match(formatText(r), /Import Graph/);
  assert.equal(JSON.parse(formatJson(r)).items.length, r.items.length);
});
test('handles empty input without throwing', () => {
  const r = analyze('');
  assert.ok(Array.isArray(r.items));
});
