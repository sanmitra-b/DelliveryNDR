'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function StartButton({ awb }: { awb: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  async function start() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/ops/conversations/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ awb }) });
      if (!response.ok) throw new Error('Unable to start');
      const result = await response.json();
      router.push(`/ops/conversations/${result.conversation_id}`);
    } catch { setError('Unable to start conversation.'); }
    finally { setBusy(false); }
  }
  return <><button className="table-button" type="button" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Open chat'}</button>{error && <p role="alert">{error}</p>}</>;
}
