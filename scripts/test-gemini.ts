import { loadEnvConfig } from '@next/env';
import { renderAgentMessage } from '../lib/gemini';
loadEnvConfig(process.cwd());
renderAgentMessage('greeting', 'en').then(message => {
  if (!message.trim()) throw new Error('Empty response');
  console.log('Gemini returned a nonempty response to a PII-free test prompt.');
}).catch(error => {
  const status = error?.status || error?.code;
  console.error(`Gemini test failed${status ? ` (status: ${status})` : ''}.`);
  process.exitCode = 1;
});
