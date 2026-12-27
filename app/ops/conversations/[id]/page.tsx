import Link from 'next/link';
import { notFound } from 'next/navigation';
import { database } from '../../../../lib/db';
import TakeoverButton from './takeover-button';
import LinkButton from './link-button';
import OperatorForm from './operator-form';
import Refresh from '../../../refresh';

export const dynamic = 'force-dynamic';
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const sql = database();
  const rows = await sql`SELECT c.id, c.status, c.human_takeover, c.opted_out, s.id AS shipment_id, s.awb, s.brand, s.reason_code
    FROM conversations c JOIN shipments s ON s.id = c.shipment_id WHERE c.id = ${id}`;
  if (!rows.length) notFound();
  const conversation = rows[0];
  const messages = await sql`SELECT id, sender, text, created_at FROM messages WHERE conversation_id = ${id} ORDER BY id ASC LIMIT 200`;
  const timeline = await sql`SELECT id, event_type, created_at FROM timeline_events WHERE shipment_id = ${conversation.shipment_id} ORDER BY id DESC LIMIT 100`;
  return <main className="detail-shell"><Refresh/><Link href="/" className="back-link">← Back to overview</Link><div className="detail-heading"><div><div className="eyebrow">CONVERSATION</div><h1>{conversation.awb}</h1><p>{conversation.brand || 'Shipment'} · {conversation.reason_code.replaceAll('_', ' ').toLowerCase()}</p></div>{!conversation.human_takeover && !conversation.opted_out && <TakeoverButton id={id}/>}</div>{!conversation.opted_out && <LinkButton id={id}/>}<div className="panel conversation-panel"><div className="panel-head"><div><h2>Conversation history</h2><p>Status: {conversation.status.replaceAll('_', ' ')}</p></div></div><div className="message-list">{messages.length ? messages.map(m => <div key={m.id} className={`message ${m.sender === 'customer' ? 'customer' : 'agent'}`}><span>{m.sender}</span><p>{m.text}</p></div>) : <p>No messages yet.</p>}</div>{conversation.human_takeover && !conversation.opted_out && <OperatorForm id={id}/>}</div><div className="panel conversation-panel"><div className="panel-head"><div><h2>Shipment timeline</h2><p>Recorded events for this shipment.</p></div></div><div className="timeline-list">{timeline.length ? timeline.map(e => <div key={e.id}><strong>{e.event_type.replaceAll('_', ' ')}</strong><time>{new Date(e.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</time></div>) : <p>No events recorded yet.</p>}</div></div></main>;
}
