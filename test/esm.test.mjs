import { test } from 'node:test';
import assert from 'node:assert/strict';
import reqpulse, { reqpulse as named, formatDuration, FORMATS } from '../src/index.mjs';

test('ESM default and named exports work', () => {
  assert.equal(typeof reqpulse, 'function');
  assert.equal(named, reqpulse);
  assert.equal(formatDuration(1500), '1.50s');
  assert.deepEqual([...FORMATS], ['dev', 'tiny', 'json']);
  assert.equal(typeof reqpulse({ silent: true }).stats, 'function');
});
