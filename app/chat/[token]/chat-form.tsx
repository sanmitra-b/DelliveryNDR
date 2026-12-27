'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ChatForm({ token }: { token: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError('');
    try {
      const result = await fetch(`/api/chat/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!result.ok) throw new Error('Message failed');
      setText(''); router.refresh();
    } catch { setError('Your message could not be sent. Please try again.'); }
    finally { setBusy(false); }
  }
  return <form className="chat-form" onSubmit={send}><label className="sr-only" htmlFor="message">Your message</label><input id="message" value={text} maxLength={4000} onChange={e => setText(e.target.value)} placeholder="Type your message" autoComplete="off"/><button disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</button>{error && <p role="alert">{error}</p>}</form>;
}
