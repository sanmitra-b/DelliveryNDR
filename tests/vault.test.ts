import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { seal, unseal } from '../lib/vault.ts';

test('encrypted evaluator credentials round trip and reject tampering', () => {
  process.env.EVAL_ENCRYPTION_KEY = randomBytes(32).toString('hex');
  const encrypted = seal('test-sandbox-credential');
  assert.notEqual(encrypted, 'test-sandbox-credential');
  assert.equal(unseal(encrypted), 'test-sandbox-credential');
  const data = Buffer.from(encrypted, 'base64url');
  data[data.length - 1] ^= 1;
  assert.throws(() => unseal(data.toString('base64url')));
  delete process.env.EVAL_ENCRYPTION_KEY;
});
