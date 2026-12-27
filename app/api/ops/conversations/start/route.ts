import { CustomerOptedOut, startConversation } from '../../../../../lib/conversation-start';

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403 });
  let body: { awb?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  const key = process.env.TMS_API_KEY;
  if (!key || typeof body.awb !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(body.awb)) return Response.json({ error: 'Invalid request or missing configuration' }, { status: 400 });
  try {
    const result = await startConversation(body.awb, key);
    return result ? Response.json(result) : Response.json({ error: 'NDR not found' }, { status: 404 });
  } catch (error) {
    if (error instanceof CustomerOptedOut) {
      return Response.json({ code: 'OPTED_OUT', error: 'Customer opted out' }, { status: 409 });
    }
    return Response.json({ error: 'Unable to start conversation' }, { status: 503 });
  }
}
