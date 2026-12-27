# Architecture

```mermaid
flowchart LR
  TMS[TMS sandbox] -->|Open shipment feed| Sync[Reconciliation endpoint]
  GH[GitHub Actions] -->|Scheduled POST| Sync
  Sync --> PG[(Neon Postgres)]
  Ops[Operator dashboard] --> PG
  Web[Private customer chat] --> Agent[Conversation workflow]
  Eval[Evaluator routes] --> Agent
  Agent --> PG
  Agent -->|Confirmed action and stable idempotency key| TMS
  Ops -->|Fixed opening prompt and language| Gemini[Gemini]
```

The Next.js app runs on Vercel. Neon stores shipments, conversations, messages, timeline events, write operations and reconciliation checkpoints. The TMS client spaces requests per tenant key using a shared database reservation. The sync job checkpoints each complete page and can resume a partial scan. GitHub Actions calls the protected sync route every 15 minutes when configured. Schedule timing is best effort.

The conversation workflow interprets common phrases locally in English, Hindi, Hinglish and Tamil. It asks for confirmation before writing a delivery slot, corrected address, prepaid conversion or return request. Out-of-scope and unclear requests can be reviewed by an operator. Gemini can write the opening line for operator-started chats using only a fixed prompt and the selected language. A local reply covers provider failures. Conversation text, contact details and addresses stay on the application side of the AI integration.

Each confirmed write has a persisted operation ID. Retries reuse that ID. A shipment lease and a check of its existing next attempt guard against competing re-attempts. Opt-out suppresses messages locally and queues a retry if the TMS write fails. The operator console using the official TMS sandbox is public for evaluation with synthetic records. Other TMS hosts require HTTPS Basic authentication. Creating a new customer chat link invalidates the old link.

The customer channel is web chat. Operators distribute links separately. Reminders appear inside that chat, and the pilot cannot measure actual WhatsApp or SMS reach. A recovery action is a sandbox write for a re-attempt, address change or prepaid conversion. Final delivery success and real RTO impact require downstream delivery events.
