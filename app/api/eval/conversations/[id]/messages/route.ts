import { processCustomerMessage } from '../../../../../../lib/customer-message';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (process.env.ENABLE_EVAL !== 'true') return Response.json({ error: 'Not found' }, { status: 404 });
  return processCustomerMessage(request, context);
}
