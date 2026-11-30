import test from 'node:test';
import assert from 'node:assert/strict';
import { retryRead } from '../src/store/postgres.js';

test('retryRead repeats a dropped pooled connection and returns the later result', async () => {
  let calls = 0;
  const value = await retryRead(async () => {
    calls += 1;
    if (calls < 3) throw Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });
    return 'ok';
  });
  assert.equal(value, 'ok');
  assert.equal(calls, 3);
});

test('retryRead does not retry a real query error', async () => {
  let calls = 0;
  await assert.rejects(
    retryRead(async () => {
      calls += 1;
      throw Object.assign(new Error('duplicate key'), { code: '23505' });
    }),
    /duplicate key/,
  );
  assert.equal(calls, 1);
});

test('retryRead gives up after the try budget', async () => {
  let calls = 0;
  await assert.rejects(
    retryRead(async () => {
      calls += 1;
      throw Object.assign(new Error('gone'), { code: '57P01' });
    }, 2),
    /gone/,
  );
  assert.equal(calls, 2);
});
