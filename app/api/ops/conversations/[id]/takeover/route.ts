import { database } from '../../../../../../lib/db';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403 });
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: 'Invalid conversation' }, { status: 400 });
  try {
    const sql = database();
    const rows = await sql`WITH taken AS (
      UPDATE conversations SET human_takeover = true, status = 'human_takeover', updated_at = now()
      WHERE id = ${id} AND opted_out = false AND human_takeover = false RETURNING shipment_id
    ) INSERT INTO timeline_events (shipment_id, event_type)
      SELECT shipment_id, 'human_takeover' FROM taken RETURNING shipment_id`;
    if (!rows.length) return Response.json({ error: 'Conversation unavailable for takeover' }, { status: 409 });
    return Response.json({ status: 'human_takeover' });
  } catch { return Response.json({ error: 'Unable to take over conversation' }, { status: 503 }); }
}
