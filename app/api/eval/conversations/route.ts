import { startConversation } from '../../../../lib/conversation-start';

export async function POST(request: Request) {
  if (process.env.ENABLE_EVAL !== 'true') return Response.json({ error: 'Not found' }, { status: 404 });
  let body: { awb?: unknown; tms_api_key?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  if (typeof body.awb !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(body.awb) || typeof body.tms_api_key !== 'string' || body.tms_api_key.length < 4 || body.tms_api_key.length > 500) return Response.json({ error: 'Invalid request' }, { status: 400 });
  try {
    const result = await startConversation(body.awb, body.tms_api_key, 'eval');
    return result ? Response.json(result) : Response.json({ error: 'NDR not found' }, { status: 404 });
  } catch { return Response.json({ error: 'Unable to start conversation' }, { status: 503 }); }
}
