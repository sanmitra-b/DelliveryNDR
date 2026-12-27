'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function StartButton({ awb }: { awb: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [optedOut, setOptedOut] = useState(false);
  const router = useRouter();
  async function start() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/ops/conversations/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ awb }) });
      if (response.status === 409) {
        const result = await response.json();
        if (result.code === 'OPTED_OUT') {
          setOptedOut(true);
          router.refresh();
          return;
        }
      }
      if (!response.ok) throw new Error('Unable to start');
      const result = await response.json();
      router.push(`/ops/conversations/${result.conversation_id}`);
    } catch { setError('Unable to start conversation.'); }
    finally { setBusy(false); }
  }
  if (optedOut) return <span role="status">Opted out</span>;
  return <><button className="table-button" type="button" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Open chat'}</button>{error && <p role="alert">{error}</p>}</>;
}
