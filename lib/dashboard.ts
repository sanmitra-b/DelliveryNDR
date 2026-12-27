import { database } from './db';

export type DashboardData = { open: number; contacted: number; resolved: number; rescued: number; resolutionMinutes: number | null; shipments: { id: string; awb: string; brand: string | null; reason_code: string; status: string }[]; conversations: { id: string; awb: string; status: string; human_takeover: boolean }[] };

export async function getDashboard(search = '', status = ''): Promise<DashboardData | null> {
  if (!process.env.DATABASE_URL) return null;
  const sql = database();
  const [totals] = await sql`SELECT
    (SELECT count(*)::int FROM shipments WHERE status = 'open') AS open,
    (SELECT count(DISTINCT shipment_id)::int FROM conversations WHERE EXISTS (SELECT 1 FROM messages WHERE messages.conversation_id = conversations.id AND sender = 'customer')) AS contacted,
    (SELECT count(*)::int FROM shipments WHERE status = 'resolved') AS resolved,
    (SELECT count(DISTINCT shipment_id)::int FROM tms_operations WHERE state = 'completed' AND operation IN ('reattempt', 'address', 'payment-mode')) AS rescued,
    (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (o.updated_at - s.attempted_at)) / 60)
      FROM tms_operations o JOIN shipments s ON s.id = o.shipment_id
      WHERE o.state = 'completed' AND o.operation IN ('reattempt', 'address', 'payment-mode', 'rto') AND s.attempted_at IS NOT NULL AND o.updated_at >= s.attempted_at) AS resolution_minutes`;
  const query = `%${search.slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`;
  const selectedStatus = ['open', 'resolved'].includes(status) ? status : '';
  const shipments = await sql`SELECT id, awb, brand, reason_code, status FROM shipments
    WHERE (${search === ''} OR awb ILIKE ${query} OR brand ILIKE ${query})
    AND (${selectedStatus} = '' OR status = ${selectedStatus}) ORDER BY updated_at DESC LIMIT 50`;
  const conversations = await sql`SELECT c.id, s.awb, c.status, c.human_takeover FROM conversations c JOIN shipments s ON s.id = c.shipment_id ORDER BY c.updated_at DESC LIMIT 30`;
  return { open: totals.open, contacted: totals.contacted, resolved: totals.resolved, rescued: totals.rescued, resolutionMinutes: totals.resolution_minutes == null ? null : Math.round(Number(totals.resolution_minutes)), shipments: shipments as DashboardData['shipments'], conversations: conversations as DashboardData['conversations'] };
}
