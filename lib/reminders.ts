import { database } from './db';
import { unseal } from './vault';
import { writeOutcome } from './writeback';

/** Queue at most one web-chat reminder, then flag unanswered cases for review. */
export async function processReminders(scopeId?: string) {
  const sql = database();
  const reminders = await sql`WITH candidates AS (
    SELECT c.id FROM conversations c JOIN shipments s ON s.id = c.shipment_id
    WHERE (${scopeId ?? null}::uuid IS NULL OR c.id = ${scopeId ?? null}::uuid)
      AND c.reminder_due_at <= now() AND c.reminder_sent_at IS NULL AND c.opted_out = false
      AND c.human_takeover = false AND c.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender = 'customer')
      AND NOT EXISTS (SELECT 1 FROM contact_opt_outs o WHERE o.contact_hash = s.contact_hash)
    ORDER BY c.reminder_due_at LIMIT 50 FOR UPDATE OF c SKIP LOCKED
  ), marked AS (
    UPDATE conversations c SET reminder_sent_at = now(), updated_at = now()
    FROM candidates WHERE c.id = candidates.id RETURNING c.id, c.language
  ) INSERT INTO messages (conversation_id, sender, text)
    SELECT id, 'agent', CASE language
      WHEN 'hi' THEN 'नमस्ते, क्या आपको अपनी डिलीवरी के लिए अभी भी मदद चाहिए?'
      WHEN 'hinglish' THEN 'Namaste, kya aapko delivery ke liye abhi bhi madad chahiye?'
      WHEN 'ta' THEN 'வணக்கம், உங்கள் டெலிவரிக்கு இன்னும் உதவி தேவையா?'
      ELSE 'Hello, do you still need help with your delivery?' END
    FROM marked RETURNING id`;
  const escalated = await sql`UPDATE conversations c SET status = 'needs_review', updated_at = now()
    WHERE (${scopeId ?? null}::uuid IS NULL OR c.id = ${scopeId ?? null}::uuid)
      AND c.reminder_sent_at <= now() - interval '30 minutes' AND c.status = 'active'
      AND c.opted_out = false AND c.human_takeover = false
      AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender = 'customer')
    RETURNING id`;
  return { reminders: reminders.length, escalated: escalated.length };
}

/** Retry opt-out write-backs using their original operation IDs. */
export async function reconcileOptOuts() {
  const sql = database();
  const rows = await sql`SELECT c.shipment_id, c.opt_out_operation_id, c.eval_credential, s.awb
    FROM conversations c JOIN shipments s ON s.id = c.shipment_id
    LEFT JOIN tms_operations o ON o.id = c.opt_out_operation_id
    WHERE c.opted_out = true AND c.opt_out_operation_id IS NOT NULL AND c.eval_credential IS NOT NULL
      AND (o.state IS NULL OR o.state <> 'completed') ORDER BY c.updated_at LIMIT 10`;
  let completed = 0;
  for (const row of rows) {
    try {
      await writeOutcome(row.shipment_id, row.awb, row.opt_out_operation_id, { type: 'opt-out' }, unseal(row.eval_credential));
      completed++;
    } catch { /* Remain locally suppressed; retry on the next run. */ }
  }
  return completed;
}
