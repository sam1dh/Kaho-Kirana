import test from 'node:test';
import assert from 'node:assert/strict';
import { toPacks } from '../src/text.js';

const doodh = { unit: 'l', pack_size: 0.5 };
const atta = { unit: 'kg', pack_size: 1 };
const parle = { unit: 'pc', pack_size: 1 };

test('fractional quantity without a unit is treated as base units for kg/l products', () => {
  // Groq sometimes drops the unit for "aadha litre". 0.5 l of a 500 ml pack is 1 pack.
  assert.equal(toPacks(doodh, 0.5, ''), 1);
  assert.equal(toPacks(doodh, 0.25, ''), 0.5);
  // Loose atta: 0.5 kg of a 1 kg pack stays 0.5.
  assert.equal(toPacks(atta, 0.5, ''), 0.5);
  // Pack products are not rescaled.
  assert.equal(toPacks(parle, 0.5, ''), 0.5);
});

test('explicit units still convert through pack size', () => {
  assert.equal(toPacks(doodh, 0.5, 'litre'), 1);
  assert.equal(toPacks(doodh, 1, 'litre'), 2);
  assert.equal(toPacks(atta, 2, 'kilo'), 2);
  assert.equal(toPacks(parle, 2, 'peti'), 96);
  assert.equal(toPacks(parle, 1, 'darjan'), 12);
});
