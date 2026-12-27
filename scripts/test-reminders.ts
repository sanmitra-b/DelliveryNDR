import { loadEnvConfig } from '@next/env';
import { randomUUID } from 'node:crypto';
import { database } from '../lib/db';
import { processReminders } from '../lib/reminders';

loadEnvConfig(process.cwd());
async function main() {
  const sql = database();
  const shipment = `TEST-${randomUUID()}`;
  const id = randomUUID();
  try {
    await sql`INSERT INTO shipments (id, awb, reason_code) VALUES (${shipment}, ${shipment}, 'TEST')`;
    await sql`INSERT INTO conversations (id, shipment_id, reminder_due_at) VALUES (${id}, ${shipment}, now() - interval '1 minute')`;
    await processReminders(id);
    await processReminders(id);
    const messages = await sql`SELECT id FROM messages WHERE conversation_id = ${id} AND sender = 'agent'`;
    if (messages.length !== 1) throw new Error('Reminder was missing or duplicated');
    await sql`UPDATE conversations SET reminder_sent_at = now() - interval '31 minutes' WHERE id = ${id}`;
    await processReminders(id);
    const rows = await sql`SELECT status FROM conversations WHERE id = ${id}`;
    if (rows[0].status !== 'needs_review') throw new Error('No-response case was not escalated');
    console.log('Single reminder and no-response escalation checks passed.');
  } finally {
    await sql`DELETE FROM messages WHERE conversation_id = ${id}`;
    await sql`DELETE FROM conversations WHERE id = ${id}`;
    await sql`DELETE FROM shipments WHERE id = ${shipment}`;
  }
}
main().catch(() => { console.error('Reminder check failed.'); process.exitCode = 1; });
