import { createHash } from 'node:crypto';
import { notFound } from 'next/navigation';
import { database } from '../../../lib/db';
import ChatForm from './chat-form';
import Refresh from '../../refresh';

export const dynamic = 'force-dynamic';
export default async function ChatPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-z0-9_-]{43}$/i.test(token)) notFound();
  const hash = createHash('sha256').update(token).digest('hex');
  const sql = database();
  const conversations = await sql`SELECT id, opted_out FROM conversations WHERE customer_token_hash = ${hash}`;
  if (!conversations.length) notFound();
  const conversation = conversations[0];
  const messages = await sql`SELECT id, sender, text FROM messages WHERE conversation_id = ${conversation.id} AND sender IN ('agent', 'operator', 'customer') ORDER BY id ASC LIMIT 200`;
  return <main className="chat-shell"><Refresh/><div className="chat-card"><div className="chat-header"><strong>Dellivery support</strong><span>Delivery assistance</span></div><div className="message-list">{messages.map(m => <div key={m.id} className={`message ${m.sender === 'customer' ? 'agent' : 'customer'}`}><span>{m.sender === 'customer' ? 'You' : 'Support'}</span><p>{m.text}</p></div>)}</div>{conversation.opted_out ? <p className="chat-note">You have opted out of messages.</p> : <ChatForm token={token}/>}</div></main>;
}
