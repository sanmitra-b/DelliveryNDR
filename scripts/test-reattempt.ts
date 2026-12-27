import { loadEnvConfig } from '@next/env';
import { randomBytes, randomUUID } from 'node:crypto';
import { POST as start } from '../app/api/eval/conversations/route';
import { POST as send } from '../app/api/eval/conversations/[id]/messages/route';
import { sharedTmsGate } from '../lib/db';
import { TmsClient } from '../lib/tms';

loadEnvConfig(process.cwd());
process.env.ENABLE_EVAL = 'true';
process.env.EVAL_ENCRYPTION_KEY = randomBytes(32).toString('hex');
async function main() {
  const key = process.env.TMS_API_KEY;
  if (!key) throw new Error('Sandbox key missing');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  const created = await client.request<{ awb?: string; data?: { awb: string } }>('/v1/sandbox/ndr', { method: 'POST', idempotencyKey: randomUUID(), body: { reason_code: 'CUSTOMER_NOT_REACHABLE', language: 'en', customer_name: 'Test Customer' } });
  const awb = created.data?.awb ?? created.awb;
  if (!awb) throw new Error('Missing synthetic shipment');
  const opened = await start(new Request('http://localhost/api/eval/conversations', { method: 'POST', body: JSON.stringify({ awb, tms_api_key: key }) }));
  if (!opened.ok) throw new Error('Start failed');
  const conversation = await opened.json();
  const id = conversation.conversation_id;
  const current = new Date(Date.now() + 330 * 60_000);
  const day = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate()));
  if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
  const date = day.toISOString().slice(0, 10);
  const message = (text: string) => send(new Request('http://localhost/api/eval/conversations/id/messages', { method: 'POST', body: JSON.stringify({ text }) }), { params: Promise.resolve({ id }) });
  const proposal = await message(`${date} morning`);
  if (!proposal.ok || !(await proposal.json()).messages[0]?.text.includes('confirm')) throw new Error('Confirmation prompt failed');
  const realFetch = globalThis.fetch;
  const writeKeys: string[] = [];
  let dropped = false;
  if (process.argv.includes('--drop-response')) {
    globalThis.fetch = async (input, init) => {
      const response = await realFetch(input, init);
      if (init?.method !== 'POST' || !String(input).endsWith('/reattempt')) return response;
      writeKeys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
      if (response.ok && !dropped) {
        dropped = true;
        await response.arrayBuffer();
        throw new Error('Simulated lost write response');
      }
      return response;
    };
  }
  let confirmed: Response;
  try {
    confirmed = await message('Yes, correct');
  } finally {
    globalThis.fetch = realFetch;
  }
  if (!confirmed.ok || !(await confirmed.json()).messages[0]?.text.includes('scheduled')) throw new Error('Confirmed write failed');
  if (process.argv.includes('--drop-response') && (!dropped || writeKeys.length < 2 || !writeKeys[0] || new Set(writeKeys).size !== 1)) {
    throw new Error('Lost-response retry did not reuse the same operation key');
  }
  const shipment = await client.request<{ next_attempt?: { date?: string; slot?: string }; timeline?: unknown[] }>(`/v1/shipments/${encodeURIComponent(awb)}`);
  if (shipment.next_attempt?.date !== date || shipment.next_attempt?.slot !== 'morning' || !Array.isArray(shipment.timeline)) throw new Error('TMS did not show the confirmed re-attempt');
  console.log('Re-attempt date, slot and timeline were verified in the sandbox.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
