import { loadEnvConfig } from '@next/env';
import { randomUUID } from 'node:crypto';
import { database } from '../lib/db';
import { POST } from '../app/api/ops/conversations/[id]/takeover/route';

loadEnvConfig(process.cwd());
async function main() {
  const sql = database();
  const shipment = `TEST-${randomUUID()}`;
  const id = randomUUID();
  try {
    await sql`INSERT INTO shipments (id, awb, reason_code) VALUES (${shipment}, ${shipment}, 'TEST')`;
    await sql`INSERT INTO conversations (id, shipment_id) VALUES (${id}, ${shipment})`;
    const request = () => new Request(`http://localhost/api/ops/conversations/${id}/takeover`, { method: 'POST', headers: { origin: 'http://localhost' } });
    const response = await POST(request(), { params: Promise.resolve({ id }) });
    if (response.status !== 200) throw new Error('Takeover failed');
    const rows = await sql`SELECT human_takeover, status FROM conversations WHERE id = ${id}`;
    const events = await sql`SELECT event_type FROM timeline_events WHERE shipment_id = ${shipment}`;
    if (!rows[0]?.human_takeover || rows[0]?.status !== 'human_takeover' || events.length !== 1 || events[0].event_type !== 'human_takeover') throw new Error('Takeover state is inconsistent');
    const duplicate = await POST(request(), { params: Promise.resolve({ id }) });
    if (duplicate.status !== 409) throw new Error('Duplicate takeover accepted');
    console.log('Takeover state and timeline check passed.');
  } finally {
    await sql`DELETE FROM timeline_events WHERE shipment_id = ${shipment}`;
    await sql`DELETE FROM conversations WHERE id = ${id}`;
    await sql`DELETE FROM shipments WHERE id = ${shipment}`;
  }
}
main().catch(() => { console.error('Takeover test failed.'); process.exitCode = 1; });
