# Implementation checklist

## Implemented and checked locally

- [x] Build the Next.js operator dashboard and private customer chat.
- [x] Allow credential-free access to the full Dellivery sandbox and retain operator authentication for other TMS hosts.
- [x] Apply the pilot schema to Neon and exercise shipment, conversation, write and timeline records.
- [x] Sync the 2,000-event sandbox dataset using bounded pagination and saved checkpoints.
- [x] Exercise the shared TMS rate gate and write retry with a stable idempotency key.
- [x] Exercise re-attempt, prepaid, address and return writes on synthetic sandbox shipments. Read back the scheduled date and slot.
- [x] Exercise link creation, human takeover, operator replies, STOP and suppression of new conversations for an opted-out synthetic contact.
- [x] Exercise single web-chat reminder and no-response escalation in Neon.
- [x] Add evaluator routes, language-specific replies and conservative confirmation rules.
- [x] Verify the Gemini key with a fixed prompt. Connect PII-free Gemini opening messages to operator-started chats with a local fallback.
- [x] Run the 300-example offline intent check and document its scope and results.
- [x] Prepare the GitHub Actions reconciliation workflow and document Vercel setup.

## Release checks

- [ ] Push the reviewed source to the GitHub repository.
- [ ] Import the repository into Vercel and set the production environment variables.
- [ ] Run hosted chat, TMS write and Gemini smoke checks against the deployed build. Run the synthetic lost-response regression against the sandbox.
- [ ] Set the GitHub Actions secrets and verify a scheduled reconciliation cycle on Vercel.
- [ ] Verify the redeployed sandbox opens in incognito without an operator login.

The hosted release is pending. This session could not resolve GitHub, Neon or Gemini from the terminal and had no browser connection available. The local production build, unit checks and HTTP access checks passed. Earlier live smoke results are recorded in `docs/evaluation.md`. The pilot uses web chat with operator-distributed links and does not send WhatsApp or SMS.
