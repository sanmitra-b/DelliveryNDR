import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractAddress, extractDeliveryRequest, isAffirmation, isOrderDenial, isPrepaidRequest } from '../lib/intent.ts';

test('extracts future delivery requests locally in supported languages', () => {
  const now = new Date('2026-12-21T10:00:00Z');
  assert.deepEqual(extractDeliveryRequest('parso subah theek hai', now), { date: '2026-12-23', slot: 'morning' });
  assert.deepEqual(extractDeliveryRequest('कल शाम', now), { date: '2026-12-22', slot: 'evening' });
  assert.deepEqual(extractDeliveryRequest('நாளை காலை', now), { date: '2026-12-22', slot: 'morning' });
  assert.equal(extractDeliveryRequest('whenever', now), null);
  assert.equal(isAffirmation('Haan'), true);
  assert.equal(isAffirmation('Haan sahi hai'), true);
  assert.equal(isAffirmation('Yes, correct'), true);
  assert.equal(isAffirmation('हाँ, सही है'), true);
  assert.equal(isAffirmation('ஆம், சரி'), true);
  assert.equal(isAffirmation('yes but not tomorrow'), false);
});

test('extracts explicitly delimited address and landmark locally', () => {
  assert.deepEqual(extractAddress('The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM, pincode 560038'), { line1: 'Flat 302, Shanti Apartments, Sector 21', landmark: 'SBI ATM', pincode: '560038' });
  assert.equal(extractAddress('address may be wrong'), null);
});

test('identifies explicit prepaid and order denial requests without guessing', () => {
  assert.equal(isPrepaidRequest('I can pay online'), true);
  assert.equal(isPrepaidRequest('UPI link bhej do'), true);
  assert.equal(isOrderDenial('Maine order hi nahi kiya'), true);
  assert.equal(isOrderDenial('I never ordered this'), true);
  assert.equal(isOrderDenial('my order has not arrived'), false);
});
