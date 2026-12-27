export const TMS_SANDBOX_URL = 'https://d2fx6o52qv8n2b.cloudfront.net';

/** TMS API transport. A caller must coordinate rate limits across instances. */
export class TmsError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

type RequestOptions = { method?: 'GET' | 'POST'; body?: unknown; idempotencyKey?: string };
type Gate = () => Promise<void>;

export class TmsClient {
  private apiKey: string;
  private gate: Gate;
  private baseUrl: string;
  constructor(apiKey: string, gate: Gate, baseUrl = TMS_SANDBOX_URL) {
    if (!apiKey || !gate) throw new Error('TMS key and shared rate gate are required');
    this.apiKey = apiKey; this.gate = gate; this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    if (method === 'POST' && !options.idempotencyKey) throw new Error('Writes require a stable idempotency key');
    for (let attempt = 0; attempt < 4; attempt++) {
      await this.gate();
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}${path}`, {
          method, headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json', ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}) },
          body: options.body === undefined ? undefined : JSON.stringify(options.body), cache: 'no-store', signal: AbortSignal.timeout(12000),
        });
      } catch (error) {
        if (attempt === 3) throw error;
        await delay(250 * 2 ** attempt + Math.random() * 200);
        continue;
      }
      if (response.ok) return response.json() as Promise<T>;
      if (attempt === 3 || (response.status !== 429 && response.status < 500)) throw new TmsError('TMS request failed', response.status);
      const retryAfter = response.headers.get('retry-after');
      const seconds = retryAfter ? Number(retryAfter) : NaN;
      const dateDelay = retryAfter ? Date.parse(retryAfter) - Date.now() : NaN;
      const wait = Number.isFinite(seconds) ? seconds * 1000 : Number.isFinite(dateDelay) ? Math.max(0, dateDelay) : 250 * 2 ** attempt + Math.random() * 200;
      // Never retry earlier than Retry-After; leave long delays for a later job.
      if (wait > 60000) throw new TmsError('TMS retry delay exceeds request budget', response.status);
      await delay(Math.max(0, wait));
    }
    throw new Error('TMS request failed');
  }

  async *openNdrPages<T>(): AsyncGenerator<T[]> {
    let page: number | null = 1;
    const seen = new Set<number>();
    while (page !== null) {
      if (seen.has(page)) throw new Error('TMS pagination loop detected');
      seen.add(page);
      const result: { events?: T[]; ndrs?: T[]; data?: T[]; next_page: number | null } = await this.request(`/v1/ndr?status=open&page=${page}&per_page=50`);
      const events = result.events ?? result.ndrs ?? result.data;
      if (!Array.isArray(events) || !('next_page' in result)) throw new Error('Unexpected TMS pagination response');
      yield events;
      page = result.next_page;
    }
  }
}

function delay(ms: number) { return new Promise(resolve => setTimeout(resolve, ms)); }
