import { timingSafeEqual } from 'node:crypto';
import { syncOpenNdrs } from '../../../../lib/sync';
import { processReminders, reconcileOptOuts } from '../../../../lib/reminders';

export const maxDuration = 300;

function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get('authorization'))) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const reminders = await processReminders();
    const optOuts = await reconcileOptOuts();
    const sync = await syncOpenNdrs();
    return Response.json({ ...sync, ...reminders, optOuts });
  } catch {
    return Response.json({ error: 'Sync failed. Check service configuration and server diagnostics.' }, { status: 503 });
  }
}
