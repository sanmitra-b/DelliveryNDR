import { loadEnvConfig } from '@next/env';
import { syncOpenNdrs } from '../lib/sync';

loadEnvConfig(process.cwd());
syncOpenNdrs().then(result => {
  console.log(`Synced ${result.count} events; cycle complete: ${result.complete}; next page: ${result.nextPage}`);
}).catch(() => {
  console.error('Sync failed. See service configuration and retry.');
  process.exitCode = 1;
});
