'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function OperatorForm({ id }: { id: string }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function send(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch(`/api/ops/conversations/${id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!response.ok) throw new Error('Unable to send');
      setText(''); router.refresh();
    } catch { setError('Unable to send this message. Check the conversation status and wording.'); }
    finally { setBusy(false); }
  }
  return <form className="chat-form" onSubmit={send}><label className="sr-only" htmlFor="operator-message">Reply to customer</label><input id="operator-message" value={text} onChange={event => setText(event.target.value)} maxLength={4000} placeholder="Write a reply"/><button disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send reply'}</button>{error && <p role="alert">{error}</p>}</form>;
}
