import { randomUUID } from 'node:crypto';
import { database, sharedTmsGate } from './db';
import { TmsClient } from './tms';
import { seal, contactHash } from './vault';
import { phrase, type Language } from './language';
import { renderAgentMessage } from './gemini';

type Ndr = { ndr_id: string; awb: string; brand?: string; reason_code: string; attempted_at?: string; address?: { city?: string }; customer?: { preferred_language?: string | null; phone?: string } };

export class CustomerOptedOut extends Error {}

export async function startConversation(awb: string, tmsApiKey: string, channel: 'eval' | 'ops' = 'ops') {
  const credential = seal(tmsApiKey);
  const client = new TmsClient(tmsApiKey, sharedTmsGate(tmsApiKey), process.env.TMS_BASE_URL);
  const result = await client.request<{ data: Ndr[] }>(`/v1/ndr?awb=${encodeURIComponent(awb)}&page=1&per_page=50`);
  const event = result.data?.find(item => item.awb === awb);
  if (!event || !event.ndr_id || !event.reason_code) return null;
  const sql = database();
  if (!event.customer?.phone) throw new Error('Customer contact is missing');
  const contact = contactHash(event.customer.phone);
  const [blocked] = await sql`SELECT
    EXISTS (SELECT 1 FROM contact_opt_outs WHERE contact_hash = ${contact})
    OR EXISTS (SELECT 1 FROM conversations WHERE shipment_id = ${event.ndr_id} AND opted_out) AS opted_out`;
  if (blocked.opted_out) throw new CustomerOptedOut('Customer opted out');
  const id = randomUUID();
  const preferred = event.customer?.preferred_language;
  const language: Language = preferred === 'hi' || preferred === 'hinglish' || preferred === 'ta' ? preferred : 'en';
  const opening = {
    ADDRESS_ISSUE: 'ask-address',
    COD_NOT_READY: 'ask-prepaid',
    FUTURE_DELIVERY_REQUESTED: 'ask-slot',
    CUSTOMER_REFUSED: 'ask-refusal',
  } as const;
  const kind = opening[event.reason_code as keyof typeof opening] ?? 'greeting';
  const fallback = phrase(event.reason_code === 'ADDRESS_ISSUE' ? 'addressGreeting' : 'greeting', language);
  const text = process.env.GEMINI_API_KEY && channel === 'ops'
    ? await renderAgentMessage(kind, language).catch(() => fallback)
    : fallback;
  await sql.transaction([
    sql`INSERT INTO shipments (id, awb, brand, reason_code, attempted_at, city, contact_hash) VALUES (${event.ndr_id}, ${event.awb}, ${event.brand ?? null}, ${event.reason_code}, ${event.attempted_at ?? null}, ${event.address?.city ?? null}, ${contact}) ON CONFLICT (id) DO UPDATE SET city = COALESCE(EXCLUDED.city, shipments.city), contact_hash = EXCLUDED.contact_hash`,
    sql`INSERT INTO conversations (id, shipment_id, eval_credential, language, reminder_due_at) VALUES (${id}, ${event.ndr_id}, ${credential}, ${language}, CASE WHEN ${channel} = 'ops' THEN now() + interval '30 minutes' ELSE NULL END)`,
    sql`INSERT INTO messages (conversation_id, sender, text) VALUES (${id}, 'agent', ${text})`,
    sql`INSERT INTO timeline_events (shipment_id, event_type) VALUES (${event.ndr_id}, 'conversation_started')`,
  ]);
  return { conversation_id: id, messages: [{ text }] };
}
