import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOptOut, safeAgentReply, canSendFreeTextToModel } from '../lib/safety.ts';

test('STOP is recognized without matching parts of unrelated words', () => {
  assert.equal(isOptOut('Please STOP now'), true);
  assert.equal(isOptOut('unsubscribe!'), true);
  assert.equal(isOptOut('nonstop delivery'), false);
});

test('financial promises are blocked and free text is held locally', () => {
  assert.doesNotMatch(safeAgentReply('You will get a refund.'), /refund/i);
  assert.equal(safeAgentReply('Which slot works for you?'), 'Which slot works for you?');
  assert.equal(canSendFreeTextToModel(), false);
});
