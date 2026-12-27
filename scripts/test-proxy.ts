import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';
import { TMS_SANDBOX_URL } from '../lib/tms';

delete process.env.OPS_USERNAME;
delete process.env.OPS_PASSWORD;
delete process.env.TMS_BASE_URL;
delete process.env.REQUIRE_OPS_LOGIN;
const request = (path: string, authorization?: string) => new NextRequest(`http://localhost:3000${path}`, { headers: authorization ? { authorization } : {} });
assert.equal(proxy(request('/')).status, 200);
assert.equal(proxy(request('/ops/conversations/example')).status, 200);
assert.equal(proxy(request('/api/ops/conversations/start')).status, 200);
process.env.TMS_BASE_URL = TMS_SANDBOX_URL + '/';
assert.equal(proxy(request('/')).status, 200);

process.env.TMS_BASE_URL = TMS_SANDBOX_URL + '.example.invalid';
process.env.OPS_USERNAME = 'test-user';
process.env.OPS_PASSWORD = 'test-password';
assert.equal(proxy(request('/')).status, 401);
assert.equal(proxy(request('/api/ops/conversations/start', 'Basic invalid')).status, 401);
const valid = Buffer.from('test-user:test-password').toString('base64');
assert.equal(proxy(request('/', `Basic ${valid}`)).status, 200);
process.env.TMS_BASE_URL = TMS_SANDBOX_URL;
process.env.REQUIRE_OPS_LOGIN = 'true';
assert.equal(proxy(request('/')).status, 401);
delete process.env.OPS_PASSWORD;
assert.equal(proxy(request('/', `Basic ${valid}`)).status, 503);
console.log('Proxy access checks passed.');
