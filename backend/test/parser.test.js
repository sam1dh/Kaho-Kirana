import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../src/ruleParser.js';

// BUG-01: "pichla cancel" contains "cancel" but means undo, so UNDO must be checked before yes/no.
test('BUG-01: "pichla cancel" → undo, "nahi" still → cancel', () => {
  assert.equal(parseRules('pichla cancel').actions[0].type, 'undo');
  assert.equal(parseRules('galat ho gaya').actions[0].type, 'undo');
  assert.equal(parseRules('nahi').actions[0].type, 'cancel');
});
