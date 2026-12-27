# Dellivery NDR rescue

A sandbox operations desk for managing failed deliveries. Open a shipment from the dashboard, create a private customer chat link and follow the conversation or take over from the desk.

## Local setup

Use Node.js 22 or newer, Neon Postgres and a TMS sandbox tenant. Copy `.env.example` to `.env.local` and set the values privately. Use independent random secrets for `CRON_SECRET` and `EVAL_ENCRYPTION_KEY`. The encryption key requires 32 bytes written as 64 hex characters. Keep it stable between deployments so existing conversations remain readable.

```sh
npm ci
node scripts/apply-schema.mjs
npm test
npm run dev
```

Open `http://localhost:3000`. The official Dellivery sandbox opens without a test login. Use synthetic data only in this public workspace. To restore login after judging, set `REQUIRE_OPS_LOGIN=true` and configure `OPS_USERNAME` and `OPS_PASSWORD`. A different TMS base URL always requires login.

Enter a sandbox AWB or brand in the dashboard search. Select **Open chat**, then **Create customer chat link** on the conversation page. The link opens the customer view. After **Take over conversation**, operator replies appear in that view.

## Vercel

Import the public GitHub repository as a Next.js project. Set the production variables listed in `.env.example` in Vercel. Set `ENABLE_EVAL=true` when running the evaluator against the sandbox deployment. The two evaluation routes are `POST /api/eval/conversations` with `awb` and `tms_api_key`, and `POST /api/eval/conversations/{id}/messages` with `text`.

Set `APP_BASE_URL` and `CRON_SECRET` as repository Actions secrets. Match the Vercel secret value. Run **Reconcile sandbox events** once from the Actions tab and verify completion. The scheduler resumes the saved cursor after a partial scan.

## Checks and limitations

- `npm test` covers scheduling rules, intent extraction, STOP, prohibited promises, encrypted credential storage and retry key reuse.
- `npm run build` checks the deployable Next.js bundle. The `scripts/test-*.ts` checks exercise the configured sandbox, database and Gemini. The sandbox checks create synthetic shipments.
- `npx tsx scripts/evaluate-intents.ts /path/to/sample_conversations.jsonl` runs the offline action check. See [evaluation notes](docs/evaluation.md) and the [checklist](TODO.md) for tested paths and remaining work.
- Customer links and reminders are web-only. The recovery-action counter counts sandbox write-backs. Measuring deliveries actually recovered requires TMS delivery completion events.

See [architecture](ARCHITECTURE.md) and [discovery](docs/discovery.md) for the main design choices. Codex assisted with planning, implementation, documentation and test scripts.
