import { database } from '../../../../../../lib/db';
import { safeAgentReply } from '../../../../../../lib/safety';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403 });
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: 'Invalid conversation' }, { status: 400 });
  let body: { text?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000) return Response.json({ error: 'Invalid message' }, { status: 400 });
  if (safeAgentReply(body.text) !== body.text) return Response.json({ error: 'This message cannot be sent. Please review its wording.' }, { status: 400 });
  try {
    const sql = database();
    const rows = await sql`INSERT INTO messages (conversation_id, sender, text)
      SELECT c.id, 'operator', ${body.text} FROM conversations c JOIN shipments s ON s.id = c.shipment_id
      WHERE c.id = ${id} AND c.human_takeover = true AND c.opted_out = false
      AND NOT EXISTS (SELECT 1 FROM contact_opt_outs o WHERE o.contact_hash = s.contact_hash) RETURNING id`;
    if (!rows.length) return Response.json({ error: 'Conversation is unavailable for replies' }, { status: 409 });
    return Response.json({ sent: true });
  } catch { return Response.json({ error: 'Unable to send message' }, { status: 503 }); }
}
