import { createHash, randomUUID } from 'node:crypto';
import { database, sharedTmsGate } from './db';
import { TmsClient } from './tms';
import { validReattempt } from './rules';

type Outcome =
  | { type: 'reattempt'; date: string; slot: string }
  | { type: 'address'; line1: string; landmark: string; city: string; pincode: string }
  | { type: 'prepaid' }
  | { type: 'rto'; reason: string }
  | { type: 'opt-out' };

/** operationId must be persisted by the caller before any write is attempted. */
export async function writeOutcome(shipmentId: string, awb: string, operationId: string, outcome: Outcome, suppliedKey?: string) {
  const key = suppliedKey || process.env.TMS_API_KEY;
  if (!key) throw new Error('TMS_API_KEY is not configured');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId)) throw new Error('Invalid operation ID');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  let endpoint: string;
  let payload: Record<string, string>;
  switch (outcome.type) {
    case 'reattempt':
      if (!validReattempt(outcome.date, outcome.slot)) throw new Error('Invalid delivery date or slot');
      endpoint = 'reattempt'; payload = { date: outcome.date, slot: outcome.slot, note: 'Customer confirmed via chat' }; break;
    case 'address':
      if (!outcome.line1.trim() || !outcome.landmark.trim() || !outcome.city.trim() || !/^\d{6}$/.test(outcome.pincode)) throw new Error('Incomplete address');
      endpoint = 'address'; payload = { line1: outcome.line1, landmark: outcome.landmark, city: outcome.city, pincode: outcome.pincode }; break;
    case 'prepaid': endpoint = 'payment-mode'; payload = { mode: 'prepaid' }; break;
    case 'rto': if (!outcome.reason.trim()) throw new Error('RTO reason required'); endpoint = 'rto'; payload = { reason: outcome.reason }; break;
    case 'opt-out': endpoint = 'opt-out'; payload = {}; break;
  }
  const digest = createHash('sha256').update(JSON.stringify({ shipmentId, awb, endpoint, payload })).digest('hex');
  const sql = database();
  await sql`INSERT INTO tms_operations (id, shipment_id, operation, idempotency_key, payload_hash)
    VALUES (${operationId}, ${shipmentId}, ${endpoint}, ${operationId}, ${digest}) ON CONFLICT (id) DO NOTHING`;
  const rows = await sql`SELECT shipment_id, operation, state, payload_hash FROM tms_operations WHERE id = ${operationId}`;
  if (!rows.length || rows[0].shipment_id !== shipmentId || rows[0].operation !== endpoint || rows[0].payload_hash !== digest) throw new Error('Operation ID does not match the requested action');
  if (rows[0].state === 'completed') return;
  const lease = outcome.type === 'reattempt' ? randomUUID() : null;
  if (lease) {
    const acquired = await sql`INSERT INTO shipment_write_leases (shipment_id, lease_id, lease_until)
      VALUES (${shipmentId}, ${lease}, now() + interval '5 minutes')
      ON CONFLICT (shipment_id) DO UPDATE SET lease_id = EXCLUDED.lease_id, lease_until = EXCLUDED.lease_until
      WHERE shipment_write_leases.lease_until < now() RETURNING shipment_id`;
    if (!acquired.length) throw new Error('A shipment write is already in progress');
  }
  try {
    let alreadyScheduled = false;
    if (outcome.type === 'reattempt') {
      const shipment = await client.request<{ next_attempt?: { date?: string; slot?: string } | null }>(`/v1/shipments/${encodeURIComponent(awb)}`);
      if (shipment.next_attempt) {
        alreadyScheduled = shipment.next_attempt.date === outcome.date && shipment.next_attempt.slot === outcome.slot;
        if (!alreadyScheduled) throw new Error('Existing re-attempt requires human review');
      }
    }
    if (outcome.type === 'address') {
      const service = await client.request<{ serviceable?: boolean }>(`/v1/pincodes/${outcome.pincode}`);
      if (service.serviceable !== true) throw new Error('Pincode is not confirmed serviceable');
    }
    if (!alreadyScheduled) await client.request(`/v1/shipments/${encodeURIComponent(awb)}/${endpoint}`, { method: 'POST', body: payload, idempotencyKey: operationId });
    await sql`WITH completed AS (
      UPDATE tms_operations SET state = 'completed', updated_at = now()
      WHERE id = ${operationId} AND state <> 'completed' RETURNING shipment_id, operation
    ) INSERT INTO timeline_events (shipment_id, event_type, details)
      SELECT shipment_id, 'tms_write_completed', jsonb_build_object('operation', operation) FROM completed`;
  } finally {
    if (lease) await sql`DELETE FROM shipment_write_leases WHERE shipment_id = ${shipmentId} AND lease_id = ${lease}`;
  }
}
