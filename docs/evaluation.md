# Evaluation notes

## Offline intent check

The provided 300-conversation file was evaluated with `scripts/evaluate-intents.ts`. This checks whether local rules identify the gold action from the combined customer turns. It is not an end-to-end evaluation: it does not verify the proposed address, date or slot, the confirmation flow, TMS write-back, or the generated reply. For safety, the check prioritizes the word STOP even when a sample labels the same message as a polite close.

| Language | Gold action matches | Sent to review | Samples |
| --- | ---: | ---: | ---: |
| English | 89 | 1 | 94 |
| Hindi | 65 | 4 | 69 |
| Hinglish | 83 | 5 | 88 |
| Tamil | 49 | 0 | 49 |
| Total | 286 | 10 | 300 |

The 95.3% action match rate measures the supplied development samples, which also helped refine the extraction rules. Confirmation is checked separately in unit tests. Unclear messages can be reviewed by the desk.

## Integration checks

Earlier sandbox smoke tests exercised a confirmed re-attempt, prepaid, a return request, an address write, customer chat, operator replies and STOP. The re-attempt check read back the exact date and slot from the TMS. Neon checks covered the 2,000-event sync, rate spacing, takeover and reminders. The Gemini adapter returned a response to a fixed prompt before the operator chat integration was added.

The final local pass covered the unit tests, production build and HTTP access checks. The current session could not resolve the hosted services, so final live regression checks remain open. Run `npx tsx scripts/test-reattempt.ts --drop-response` to discard a successful synthetic sandbox response in the test client and check that the retry uses the same key.
