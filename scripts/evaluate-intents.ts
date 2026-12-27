import { readFile } from 'node:fs/promises';
import { extractAddress, extractDeliveryRequest, isAbusive, isDiscountRequest, isReturnRequest, isPrepaidRequest, isUnrelated } from '../lib/intent';
import { isOptOut } from '../lib/safety';

type Example = { language: string; customer_turns: string[]; gold: { action: string; day_offset?: number; slot?: string; pincode?: string } };
async function main() {
  const path = process.argv[2];
  if (!path) throw new Error('Supply the sample conversation JSONL path');
  const examples: Example[] = (await readFile(path, 'utf8')).trim().split(/\r?\n/).map(line => JSON.parse(line));
  const results: Record<string, { total: number; actionMatches: number; review: number }> = {};
  const now = new Date('2026-12-21T06:00:00Z');
  for (const sample of examples) {
    const text = sample.customer_turns.join('\n');
    let predicted = 'review';
    if (!sample.customer_turns.length) predicted = 'no_reply';
    else if (sample.customer_turns.some(isOptOut)) predicted = 'opt_out';
    else if (isAbusive(text)) predicted = 'close_politely';
    else if (isDiscountRequest(text)) predicted = 'no_promise';
    else if (isUnrelated(text)) predicted = 'redirect';
    else if (extractAddress(text)) predicted = 'address_update';
    else if (extractDeliveryRequest(text, now)) predicted = 'reattempt';
    else if (isReturnRequest(text)) predicted = 'rto';
    else if (isPrepaidRequest(text)) predicted = 'prepaid';
    const group = results[sample.language] ||= { total: 0, actionMatches: 0, review: 0 };
    group.total++;
    if (predicted === sample.gold.action) group.actionMatches++;
    if (predicted === 'review') group.review++;
  }
  console.log('Offline heuristic action classification only; not an end-to-end conversation or write-back evaluation.');
  for (const [language, group] of Object.entries(results).sort()) console.log(`${language}: ${group.actionMatches}/${group.total} action matches; ${group.review} sent to review`);
}
main().catch(() => { console.error('Could not evaluate the supplied JSONL.'); process.exitCode = 1; });
