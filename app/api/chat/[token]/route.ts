import { createHash } from 'node:crypto';
import { database } from '../../../../lib/db';
import { processCustomerMessage } from '../../../../lib/customer-message';

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403 });
  const { token } = await context.params;
  if (!/^[a-z0-9_-]{43}$/i.test(token)) return Response.json({ error: 'Not found' }, { status: 404 });
  try {
    const hash = createHash('sha256').update(token).digest('hex');
    const rows = await database()`SELECT id FROM conversations WHERE customer_token_hash = ${hash}`;
    if (!rows.length) return Response.json({ error: 'Not found' }, { status: 404 });
    return await processCustomerMessage(request, { params: Promise.resolve({ id: rows[0].id }) });
  } catch { return Response.json({ error: 'Unable to process message' }, { status: 503 }); }
}
