# Implementation checklist

## Implemented and checked locally

- [x] Build the Next.js operator dashboard and private customer chat.
- [x] Protect the operator dashboard and API. Check 401 without credentials, 200 with valid credentials, and 404 for a disabled evaluator.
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
- [ ] Run hosted chat, login, TMS write and Gemini smoke checks against the deployed build. Run the synthetic lost-response regression against the sandbox.
- [ ] Set the GitHub Actions secrets and verify a scheduled reconciliation cycle on Vercel.
- [ ] Confirm the public URL works and share the operator login through a private channel.

The hosted release is pending. This session could not resolve GitHub, Neon or Gemini from the terminal and had no browser connection available. The local production build, unit checks and HTTP access checks passed. Earlier live smoke results are recorded in `docs/evaluation.md`. The pilot uses web chat with operator-distributed links and does not send WhatsApp or SMS.
