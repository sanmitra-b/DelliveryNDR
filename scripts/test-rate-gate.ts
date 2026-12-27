import { loadEnvConfig } from '@next/env';
import { createHash, randomUUID } from 'node:crypto';
import { database, sharedTmsGate } from '../lib/db';

loadEnvConfig(process.cwd());
async function main() {
  const testKey = `rate-test-${randomUUID()}`;
  const hash = createHash('sha256').update(testKey).digest('hex');
  const gate = sharedTmsGate(testKey);
  const times: number[] = [];
  try {
    await Promise.all(Array.from({ length: 3 }, async () => { await gate(); times.push(Date.now()); }));
    times.sort((a, b) => a - b);
    if (times[1] - times[0] < 1600 || times[2] - times[1] < 1600) throw new Error('Rate gate allowed requests too close together');
    console.log('Concurrent rate-gate checks passed.');
  } finally { await database()`DELETE FROM tms_rate_slots WHERE key_hash = ${hash}`; }
}
main().catch(() => { console.error('Rate-gate check failed.'); process.exitCode = 1; });
