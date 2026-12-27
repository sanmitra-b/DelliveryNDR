import { randomUUID } from 'node:crypto';
import { database, sharedTmsGate } from './db';
import { isOptOut } from './safety';
import { unseal } from './vault';
import { writeOutcome } from './writeback';
import { extractAddress, extractDeliveryRequest, isAbusive, isAffirmation, isDiscountRequest, isReturnRequest, isPrepaidRequest, isUnrelated } from './intent';
import { validReattempt } from './rules';
import { TmsClient } from './tms';
import { confirmAddress, confirmSlot, detectLanguage, phrase, slotDone } from './language';

export async function processCustomerMessage(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: 'Invalid conversation' }, { status: 400 });
  let body: { text?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000) return Response.json({ error: 'Invalid message' }, { status: 400 });
  try {
    const sql = database();
    const rows = await sql`SELECT c.shipment_id, c.eval_credential, c.opted_out, c.human_takeover, c.status, c.language, c.pending_outcome, c.pending_operation_id, s.awb, s.city, s.contact_hash,
      EXISTS (SELECT 1 FROM contact_opt_outs o WHERE o.contact_hash = s.contact_hash) AS contact_blocked
      FROM conversations c JOIN shipments s ON s.id = c.shipment_id WHERE c.id = ${id}`;
    const conversation = rows[0];
    if (!conversation || !conversation.eval_credential) return Response.json({ error: 'Conversation not found' }, { status: 404 });
    if (isOptOut(body.text)) {
      const operation = randomUUID();
      const marked = await sql`WITH marked AS (
        UPDATE conversations c SET opted_out = true, status = 'opted_out',
          opt_out_operation_id = COALESCE(c.opt_out_operation_id, ${operation}), updated_at = now()
        FROM shipments s WHERE c.id = ${id} AND s.id = c.shipment_id RETURNING c.opt_out_operation_id, s.contact_hash
      ), blocked AS (
        INSERT INTO contact_opt_outs (contact_hash) SELECT contact_hash FROM marked WHERE contact_hash IS NOT NULL
        ON CONFLICT DO NOTHING RETURNING contact_hash
      ) SELECT opt_out_operation_id FROM marked`;
      await writeOutcome(conversation.shipment_id, conversation.awb, marked[0].opt_out_operation_id, { type: 'opt-out' }, unseal(conversation.eval_credential));
      return Response.json({ messages: [] });
    }
    if (conversation.opted_out || conversation.contact_blocked) return Response.json({ messages: [] });
    if (['closed', 'resolved', 'writing'].includes(conversation.status)) return Response.json({ messages: [] });
    if (conversation.human_takeover) {
      await sql`INSERT INTO messages (conversation_id, sender, text) VALUES (${id}, 'customer', ${body.text})`;
      await sql`UPDATE conversations SET updated_at = now() WHERE id = ${id}`;
      return Response.json({ messages: [] });
    }
    const language = detectLanguage(body.text, conversation.language);
    await sql`UPDATE conversations SET language = ${language} WHERE id = ${id}`;
    await sql`INSERT INTO messages (conversation_id, sender, text) VALUES (${id}, 'customer', ${body.text})`;
    const publish = async (text: string) => {
      const inserted = await sql`INSERT INTO messages (conversation_id, sender, text)
        SELECT c.id, 'agent', ${text} FROM conversations c JOIN shipments s ON s.id = c.shipment_id WHERE c.id = ${id} AND c.opted_out = false AND c.human_takeover = false AND NOT EXISTS (SELECT 1 FROM contact_opt_outs o WHERE o.contact_hash = s.contact_hash) RETURNING id`;
      return Response.json({ messages: inserted.length ? [{ text }] : [] });
    };
    if (isAbusive(body.text)) {
      await sql`UPDATE conversations SET status = 'closed', updated_at = now() WHERE id = ${id} AND opted_out = false AND human_takeover = false`;
      return await publish(phrase('closePolitely', language));
    }
    if (isDiscountRequest(body.text) || isUnrelated(body.text)) return await publish(phrase('redirect', language));
    const pending = conversation.pending_outcome as { type?: string; date?: string; slot?: string; line1?: string; landmark?: string; city?: string; pincode?: string } | null;
    if (isAffirmation(body.text) && ['awaiting_confirmation', 'write_retry'].includes(conversation.status) && pending?.type === 'address' && pending.line1 && pending.landmark && pending.city && pending.pincode && conversation.pending_operation_id) {
      const claimed = await sql`UPDATE conversations SET status = 'writing', updated_at = now() WHERE id = ${id} AND status IN ('awaiting_confirmation', 'write_retry') AND pending_operation_id = ${conversation.pending_operation_id} AND opted_out = false AND human_takeover = false RETURNING id`;
      if (!claimed.length) return Response.json({ messages: [] });
      try {
        await writeOutcome(conversation.shipment_id, conversation.awb, conversation.pending_operation_id, { type: 'address', line1: pending.line1, landmark: pending.landmark, city: pending.city, pincode: pending.pincode }, unseal(conversation.eval_credential));
        await sql.transaction([
          sql`UPDATE conversations SET status = 'resolved', updated_at = now() WHERE id = ${id} AND status = 'writing' AND opted_out = false AND human_takeover = false`,
          sql`UPDATE shipments SET status = 'resolved', updated_at = now() WHERE id = ${conversation.shipment_id}`,
        ]);
        return await publish(phrase('addressDone', language));
      } catch {
        await sql`UPDATE conversations SET status = 'write_retry', updated_at = now() WHERE id = ${id} AND status = 'writing'`;
        return Response.json({ error: 'Unable to complete write-back' }, { status: 503 });
      }
    }
    if (isAffirmation(body.text) && ['awaiting_confirmation', 'write_retry'].includes(conversation.status) && (pending?.type === 'prepaid' || pending?.type === 'rto') && conversation.pending_operation_id) {
      const claimed = await sql`UPDATE conversations SET status = 'writing', updated_at = now()
        WHERE id = ${id} AND status IN ('awaiting_confirmation', 'write_retry') AND pending_operation_id = ${conversation.pending_operation_id}
          AND opted_out = false AND human_takeover = false RETURNING id`;
      if (!claimed.length) return Response.json({ messages: [] });
      try {
        const outcome = pending.type === 'prepaid' ? { type: 'prepaid' as const } : { type: 'rto' as const, reason: 'Customer confirmed a return' };
        await writeOutcome(conversation.shipment_id, conversation.awb, conversation.pending_operation_id, outcome, unseal(conversation.eval_credential));
        await sql.transaction([
          sql`UPDATE conversations SET status = 'resolved', updated_at = now() WHERE id = ${id} AND status = 'writing' AND opted_out = false AND human_takeover = false`,
          sql`UPDATE shipments SET status = 'resolved', updated_at = now() WHERE id = ${conversation.shipment_id}`,
        ]);
        return await publish(phrase(pending.type === 'prepaid' ? 'prepaidDone' : 'rtoDone', language));
      } catch {
        await sql`UPDATE conversations SET status = 'write_retry', updated_at = now() WHERE id = ${id} AND status = 'writing'`;
        return Response.json({ error: 'Unable to complete write-back' }, { status: 503 });
      }
    }
    if (isAffirmation(body.text) && ['awaiting_confirmation', 'write_retry'].includes(conversation.status) && pending?.type === 'reattempt' && pending.date && pending.slot && conversation.pending_operation_id) {
      const claimed = await sql`UPDATE conversations SET status = 'writing', updated_at = now()
        WHERE id = ${id} AND status IN ('awaiting_confirmation', 'write_retry') AND pending_operation_id = ${conversation.pending_operation_id}
          AND opted_out = false AND human_takeover = false RETURNING id`;
      if (!claimed.length) return Response.json({ messages: [] });
      try {
        await writeOutcome(conversation.shipment_id, conversation.awb, conversation.pending_operation_id, { type: 'reattempt', date: pending.date, slot: pending.slot }, unseal(conversation.eval_credential));
        await sql.transaction([
          sql`UPDATE conversations SET status = 'resolved', updated_at = now() WHERE id = ${id} AND status = 'writing' AND opted_out = false AND human_takeover = false`,
          sql`UPDATE shipments SET status = 'resolved', updated_at = now() WHERE id = ${conversation.shipment_id}`,
        ]);
        return await publish(slotDone(language, pending.date, pending.slot));
      } catch {
        await sql`UPDATE conversations SET status = 'write_retry', updated_at = now() WHERE id = ${id} AND status = 'writing'`;
        return Response.json({ error: 'Unable to complete write-back' }, { status: 503 });
      }
    }
    if (conversation.status === 'write_retry') {
      return await publish(phrase('fallback', language));
    }
    const proposed = extractDeliveryRequest(body.text);
    if (proposed && validReattempt(proposed.date, proposed.slot)) {
      const operation = randomUUID();
      const updated = await sql`UPDATE conversations SET pending_outcome = ${JSON.stringify({ type: 'reattempt', ...proposed })}::jsonb,
        pending_operation_id = ${operation}, status = 'awaiting_confirmation', updated_at = now()
        WHERE id = ${id} AND opted_out = false AND human_takeover = false AND status NOT IN ('writing', 'write_retry', 'resolved', 'closed') RETURNING id`;
      if (!updated.length) return Response.json({ messages: [] });
      return await publish(confirmSlot(language, proposed.date, proposed.slot));
    }
    const address = extractAddress(body.text);
    if (address && conversation.city) {
      if (!/^\d{6}$/.test(address.pincode)) return await publish(phrase('invalidPin', language));
      const key = unseal(conversation.eval_credential);
      const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
      const checked = await client.request<{ serviceable?: boolean }>(`/v1/pincodes/${address.pincode}`);
      if (checked.serviceable !== true) return await publish(phrase('invalidPin', language));
      const operation = randomUUID();
      const candidate = { type: 'address', ...address, city: conversation.city };
      const updated = await sql`UPDATE conversations SET pending_outcome = ${JSON.stringify(candidate)}::jsonb,
        pending_operation_id = ${operation}, status = 'awaiting_confirmation', updated_at = now()
        WHERE id = ${id} AND opted_out = false AND human_takeover = false AND status NOT IN ('writing', 'write_retry', 'resolved', 'closed') RETURNING id`;
      if (!updated.length) return Response.json({ messages: [] });
      return await publish(confirmAddress(language, `${address.line1}, ${address.landmark}, ${conversation.city}, ${address.pincode}`));
    }
    const action = isReturnRequest(body.text) ? 'rto' : isPrepaidRequest(body.text) ? 'prepaid' : null;
    if (action) {
      const operation = randomUUID();
      const updated = await sql`UPDATE conversations SET pending_outcome = ${JSON.stringify({ type: action })}::jsonb,
        pending_operation_id = ${operation}, status = 'awaiting_confirmation', updated_at = now()
        WHERE id = ${id} AND opted_out = false AND human_takeover = false AND status NOT IN ('writing', 'write_retry', 'resolved', 'closed') RETURNING id`;
      if (!updated.length) return Response.json({ messages: [] });
      return await publish(phrase(action === 'rto' ? 'confirmRto' : 'confirmPrepaid', language));
    }
    await sql`UPDATE conversations SET status = 'needs_review', updated_at = now() WHERE id = ${id} AND opted_out = false AND human_takeover = false AND status NOT IN ('writing', 'write_retry', 'resolved', 'closed')`;
    return await publish(phrase('fallback', language));
  } catch { return Response.json({ error: 'Unable to process message' }, { status: 503 }); }
}
