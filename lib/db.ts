import { neon } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';

export function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not configured');
  return neon(url);
}

/** Reserve requests 2.2 seconds apart per tenant, shared across all instances. */
export function sharedTmsGate(apiKey: string) {
  const keyHash = createHash('sha256').update(apiKey).digest('hex');
  return async () => {
    const sql = database();
    const rows = await sql`INSERT INTO tms_rate_slots (key_hash, next_at)
      VALUES (${keyHash}, clock_timestamp() + interval '2.2 seconds')
      ON CONFLICT (key_hash) DO UPDATE SET next_at = GREATEST(tms_rate_slots.next_at, clock_timestamp()) + interval '2.2 seconds'
      RETURNING GREATEST(0, EXTRACT(EPOCH FROM (next_at - interval '2.2 seconds' - clock_timestamp())) * 1000) AS wait_ms`;
    const wait = Number(rows[0].wait_ms);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  };
}
