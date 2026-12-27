import { loadEnvConfig } from '@next/env';
import { randomUUID } from 'node:crypto';
import { database, sharedTmsGate } from '../lib/db';
import { TmsClient } from '../lib/tms';
import { writeOutcome } from '../lib/writeback';

loadEnvConfig(process.cwd());
async function main() {
  const key = process.env.TMS_API_KEY;
  if (!key) throw new Error('Sandbox key missing');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  const created = await client.request<{ ndr_id?: string; awb?: string; data?: { ndr_id: string; awb: string } }>('/v1/sandbox/ndr', {
    method: 'POST', idempotencyKey: randomUUID(), body: { reason_code: 'CUSTOMER_NOT_REACHABLE', language: 'en', customer_name: 'Test Customer' },
  });
  const event = created.data ?? created;
  if (!event.ndr_id || !event.awb) throw new Error('Unexpected sandbox event response');
  const sql = database();
  await sql`INSERT INTO shipments (id, awb, reason_code) VALUES (${event.ndr_id}, ${event.awb}, 'CUSTOMER_NOT_REACHABLE') ON CONFLICT DO NOTHING`;
  const operationId = randomUUID();
  await writeOutcome(event.ndr_id, event.awb, operationId, { type: 'opt-out' });
  await writeOutcome(event.ndr_id, event.awb, operationId, { type: 'opt-out' });
  const rows = await sql`SELECT state FROM tms_operations WHERE id = ${operationId}`;
  if (rows[0]?.state !== 'completed') throw new Error('Operation was not marked completed');
  console.log('Opt-out write-back and repeated operation completed on a fresh sandbox shipment.');
}
main().catch(() => { console.error('Sandbox write-back test failed.'); process.exitCode = 1; });
