import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

process.env.OPS_USERNAME = 'test-user';
process.env.OPS_PASSWORD = 'test-password';
const request = (authorization?: string) => new NextRequest('http://localhost:3000/', { headers: authorization ? { authorization } : {} });
assert.equal(proxy(request()).status, 401);
assert.equal(proxy(request('Basic invalid')).status, 401);
const valid = Buffer.from('test-user:test-password').toString('base64');
assert.equal(proxy(request(`Basic ${valid}`)).status, 200);
delete process.env.OPS_PASSWORD;
assert.equal(proxy(request(`Basic ${valid}`)).status, 503);
console.log('Proxy access checks passed.');
