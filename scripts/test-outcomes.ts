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
  for (const [name, customerText] of [['prepaid', 'I can pay online'], ['order denial', 'I never ordered this'], ['address', 'The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM, pincode 560038']]) {
    const created = await client.request<{ awb?: string; data?: { awb: string } }>('/v1/sandbox/ndr', { method: 'POST', idempotencyKey: randomUUID(), body: { reason_code: 'ADDRESS_ISSUE', language: 'en', customer_name: 'Test Customer' } });
    const awb = created.data?.awb ?? created.awb;
    if (!awb) throw new Error(`${name}: missing synthetic shipment`);
    const opened = await start(new Request('http://localhost/api/eval/conversations', { method: 'POST', body: JSON.stringify({ awb, tms_api_key: key }) }));
    if (!opened.ok) throw new Error(`${name}: start failed`);
    const { conversation_id: id } = await opened.json();
    const message = (text: string) => send(new Request('http://localhost/api/eval/conversations/id/messages', { method: 'POST', body: JSON.stringify({ text }) }), { params: Promise.resolve({ id }) });
    const proposal = await message(customerText);
    if (!proposal.ok || !(await proposal.json()).messages[0]?.text.toLowerCase().includes('confirm')) throw new Error(`${name}: confirmation prompt failed`);
    const confirmed = await message('yes');
    if (!confirmed.ok || !(await confirmed.json()).messages[0]?.text.toLowerCase().includes('recorded')) throw new Error(`${name}: write failed`);
    console.log(`${name}: confirmation and write completed.`);
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
