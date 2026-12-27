import { loadEnvConfig } from '@next/env';
import { randomBytes, randomUUID } from 'node:crypto';
import { TmsClient } from '../lib/tms';
import { database, sharedTmsGate } from '../lib/db';
import { startConversation } from '../lib/conversation-start';
import { POST as createLink } from '../app/api/ops/conversations/[id]/link/route';
import { POST as takeOver } from '../app/api/ops/conversations/[id]/takeover/route';
import { POST as operatorReply } from '../app/api/ops/conversations/[id]/messages/route';
import { POST as customerReply } from '../app/api/chat/[token]/route';

loadEnvConfig(process.cwd());
// Isolate synthetic contacts from the pilot's persistent opt-out records.
process.env.EVAL_ENCRYPTION_KEY = randomBytes(32).toString('hex');
const origin = 'http://localhost';
function request(path: string, text?: string) { return new Request(`${origin}${path}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: text ? JSON.stringify({ text }) : undefined }); }
async function main() {
  const key = process.env.TMS_API_KEY;
  if (!key) throw new Error('TMS key missing');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  const event = await client.request<{ awb?: string; data?: { awb: string } }>('/v1/sandbox/ndr', { method: 'POST', idempotencyKey: randomUUID(), body: { reason_code: 'CUSTOMER_NOT_REACHABLE', language: 'en', customer_name: 'Test Customer' } });
  const awb = event.data?.awb ?? event.awb;
  if (!awb) throw new Error('No sandbox shipment');
  const conversation = await startConversation(awb, key);
  if (!conversation) throw new Error('Start failed');
  const id = conversation.conversation_id;
  const context = { params: Promise.resolve({ id }) };
  const link = await createLink(request(`/api/ops/conversations/${id}/link`), context);
  if (!link.ok) throw new Error('Link creation failed');
  const { path } = await link.json();
  const token = path.split('/').pop();
  const customer = (text: string) => customerReply(request(`/api/chat/${token}`, text), { params: Promise.resolve({ token }) });
  if (!(await takeOver(request(`/api/ops/conversations/${id}/takeover`), context)).ok) throw new Error('Takeover failed');
  if (!(await customer('Please help me')).ok) throw new Error('Customer message failed');
  if (!(await operatorReply(request(`/api/ops/conversations/${id}/messages`, 'I can help you.'), context)).ok) throw new Error('Operator message failed');
  const messages = await database()`SELECT sender FROM messages WHERE conversation_id = ${id} ORDER BY id`;
  if (!messages.some(m => m.sender === 'customer') || !messages.some(m => m.sender === 'operator')) throw new Error('Messages not persisted');
  if (!(await customer('STOP')).ok) throw new Error('STOP failed');
  if ((await operatorReply(request(`/api/ops/conversations/${id}/messages`, 'Checking in.'), context)).status !== 409) throw new Error('Reply allowed after STOP');
  let blocked = false;
  try { await startConversation(awb, key); } catch { blocked = true; }
  if (!blocked) throw new Error('A new conversation was allowed after STOP');
  const sql = database();
  const shipment = await sql`SELECT s.id, s.contact_hash FROM shipments s JOIN conversations c ON c.shipment_id = s.id WHERE c.id = ${id}`;
  const shipmentId = shipment[0].id;
  await sql`DELETE FROM messages WHERE conversation_id = ${id}`;
  await sql`DELETE FROM timeline_events WHERE shipment_id = ${shipmentId}`;
  await sql`DELETE FROM tms_operations WHERE shipment_id = ${shipmentId}`;
  await sql`DELETE FROM conversations WHERE id = ${id}`;
  await sql`DELETE FROM shipments WHERE id = ${shipmentId}`;
  if (shipment[0].contact_hash) await sql`DELETE FROM contact_opt_outs WHERE contact_hash = ${shipment[0].contact_hash}`;
  console.log('Synthetic chat, takeover, operator reply and STOP checks passed.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
