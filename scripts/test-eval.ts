import { loadEnvConfig } from '@next/env';
import { randomBytes, randomUUID } from 'node:crypto';
import { POST as start } from '../app/api/eval/conversations/route';
import { POST as message } from '../app/api/eval/conversations/[id]/messages/route';
import { sharedTmsGate } from '../lib/db';
import { TmsClient } from '../lib/tms';

loadEnvConfig(process.cwd());
process.env.ENABLE_EVAL = 'true';
process.env.EVAL_ENCRYPTION_KEY = randomBytes(32).toString('hex');
async function main() {
  const key = process.env.TMS_API_KEY;
  if (!key) throw new Error('Sandbox key missing');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  const created = await client.request<{ ndr_id?: string; awb?: string; data?: { awb: string } }>('/v1/sandbox/ndr', { method: 'POST', idempotencyKey: randomUUID(), body: { reason_code: 'CUSTOMER_NOT_REACHABLE', language: 'en', customer_name: 'Test Customer' } });
  const awb = created.data?.awb ?? created.awb;
  if (!awb) throw new Error('Missing sandbox AWB');
  const opened = await start(new Request('http://localhost/api/eval/conversations', { method: 'POST', body: JSON.stringify({ awb, tms_api_key: key }) }));
  if (!opened.ok) throw new Error(`Start failed: ${opened.status}`);
  const data = await opened.json();
  if (!data.conversation_id || !Array.isArray(data.messages)) throw new Error('Unexpected start response');
  const stopped = await message(new Request('http://localhost/api/eval/conversations/id/messages', { method: 'POST', body: JSON.stringify({ text: 'STOP' }) }), { params: Promise.resolve({ id: data.conversation_id }) });
  if (!stopped.ok || (await stopped.json()).messages.length !== 0) throw new Error('STOP handling failed');
  const after = await message(new Request('http://localhost/api/eval/conversations/id/messages', { method: 'POST', body: JSON.stringify({ text: 'Hello' }) }), { params: Promise.resolve({ id: data.conversation_id }) });
  if (!after.ok || (await after.json()).messages.length !== 0) throw new Error('Opt-out not respected');
  console.log('Evaluator start and STOP smoke test passed on synthetic sandbox data.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
