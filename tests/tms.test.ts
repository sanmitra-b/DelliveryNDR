import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TmsClient } from '../lib/tms.ts';

test('write retries retain idempotency key after a lost response', async () => {
  const original = globalThis.fetch;
  const keys: string[] = [];
  globalThis.fetch = async (_input, init) => {
    keys.push(new Headers(init?.headers).get('Idempotency-Key') || '');
    if (keys.length === 1) throw new Error('connection lost');
    return Response.json({ ok: true });
  };
  try {
    const client = new TmsClient('secret', async () => {});
    await client.request('/v1/shipments/A/reattempt', { method: 'POST', body: {}, idempotencyKey: 'stable-operation-id' });
    assert.deepEqual(keys, ['stable-operation-id', 'stable-operation-id']);
    await assert.rejects(() => client.request('/write', { method: 'POST', body: {} }), /idempotency/);
  } finally { globalThis.fetch = original; }
});
