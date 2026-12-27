import { createHash, randomBytes } from 'node:crypto';
import { database } from '../../../../../../lib/db';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403 });
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: 'Invalid conversation' }, { status: 400 });
  try {
    const token = randomBytes(32).toString('base64url');
    const hash = createHash('sha256').update(token).digest('hex');
    const sql = database();
    const updated = await sql`UPDATE conversations c SET customer_token_hash = ${hash} FROM shipments s
      WHERE c.id = ${id} AND c.shipment_id = s.id AND c.opted_out = false
      AND NOT EXISTS (SELECT 1 FROM contact_opt_outs o WHERE o.contact_hash = s.contact_hash) RETURNING c.id`;
    if (!updated.length) return Response.json({ error: 'Conversation unavailable' }, { status: 404 });
    return Response.json({ path: `/chat/${token}` }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Unable to create link' }, { status: 503 }); }
}
