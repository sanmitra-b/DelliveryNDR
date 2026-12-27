'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function TakeoverButton({ id }: { id: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function takeOver() {
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/ops/conversations/${id}/takeover`, { method: 'POST' });
      if (!response.ok) throw new Error('Takeover could not be completed.');
      router.refresh();
    } catch { setError('Takeover could not be completed. Please refresh and try again.'); }
    finally { setBusy(false); }
  }
  return <div><button className="action-button" type="button" disabled={busy} onClick={takeOver}>{busy ? 'Taking over…' : 'Take over conversation'}</button>{error && <p role="alert">{error}</p>}</div>;
}
