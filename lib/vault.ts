import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

function key(): Buffer {
  const encoded = process.env.EVAL_ENCRYPTION_KEY || '';
  if (!/^[0-9a-f]{64}$/i.test(encoded)) throw new Error('EVAL_ENCRYPTION_KEY must be 32 bytes in hex');
  return Buffer.from(encoded, 'hex');
}

export function seal(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
}

export function unseal(value: string): string {
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.length < 29) throw new Error('Invalid credential');
  const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}

export function contactHash(phone: string): string {
  let normalized = phone.replace(/\D/g, '');
  if (normalized.length === 12 && normalized.startsWith('91')) normalized = normalized.slice(2);
  if (normalized.length < 10 || normalized.length > 15) throw new Error('Invalid contact identifier');
  return createHmac('sha256', key()).update(normalized).digest('hex');
}
