'use client';
import { useState } from 'react';

export default function LinkButton({ id }: { id: string }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  async function createLink() {
    setError('');
    try {
      const response = await fetch(`/api/ops/conversations/${id}/link`, { method: 'POST' });
      if (!response.ok) throw new Error('Link failed');
      const result = await response.json();
      setLink(`${window.location.origin}${result.path}`);
    } catch { setError('Unable to create a link.'); }
  }
  return <div className="link-control"><button className="action-button" type="button" onClick={createLink}>Create customer chat link</button>{link && <div><a href={link} target="_blank" rel="noreferrer">Open customer chat</a><p>Creating a new link invalidates the previous link.</p></div>}{error && <p role="alert">{error}</p>}</div>;
}
