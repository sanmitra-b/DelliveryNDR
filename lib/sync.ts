import { database, sharedTmsGate } from './db';
import { TmsClient } from './tms';
import { randomUUID } from 'node:crypto';

interface NdrEvent {
  ndr_id: string;
  awb: string;
  brand?: string;
  reason_code: string;
  attempted_at?: string;
}

/** Reconcile up to five pages, saving progress after each complete page. */
export async function syncOpenNdrs() {
  const key = process.env.TMS_API_KEY;
  if (!key) throw new Error('TMS_API_KEY is not configured');
  const client = new TmsClient(key, sharedTmsGate(key), process.env.TMS_BASE_URL);
  const sql = database();
  const lease = randomUUID();
  await sql`INSERT INTO sync_state (name) VALUES ('open-ndr') ON CONFLICT DO NOTHING`;
  const claimed = await sql`UPDATE sync_state SET lease_id = ${lease}, lease_until = now() + interval '10 minutes'
    WHERE name = 'open-ndr' AND (lease_until IS NULL OR lease_until < now()) RETURNING next_page`;
  if (!claimed.length) throw new Error('Sync already in progress');
  let page = Number(claimed[0].next_page);
  let count = 0;
  let complete = false;
  try {
    for (let batch = 0; batch < 5; batch++) {
      const result = await client.request<{ data: NdrEvent[]; next_page: number | null }>(`/v1/ndr?status=open&page=${page}&per_page=50`);
      if (!Array.isArray(result.data) || !('next_page' in result) || (result.next_page !== null && (!Number.isInteger(result.next_page) || result.next_page <= page))) throw new Error('Unexpected TMS pagination response');
      for (const event of result.data) {
        if (!event.ndr_id || !event.awb || !event.reason_code) throw new Error('Unexpected TMS event shape');
        await sql`INSERT INTO shipments (id, awb, brand, reason_code, attempted_at)
          VALUES (${event.ndr_id}, ${event.awb}, ${event.brand ?? null}, ${event.reason_code}, ${event.attempted_at ?? null})
          ON CONFLICT (id) DO UPDATE SET brand = EXCLUDED.brand, reason_code = EXCLUDED.reason_code,
            attempted_at = EXCLUDED.attempted_at, updated_at = now()`;
        count++;
      }
      complete = result.next_page === null;
      page = result.next_page ?? 1;
      await sql`UPDATE sync_state SET next_page = ${page}, updated_at = now() WHERE name = 'open-ndr' AND lease_id = ${lease}`;
      if (complete) break;
    }
    return { count, complete, nextPage: page };
  } finally {
    await sql`UPDATE sync_state SET lease_id = NULL, lease_until = NULL WHERE name = 'open-ndr' AND lease_id = ${lease}`;
  }
}
