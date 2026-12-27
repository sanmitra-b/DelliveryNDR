# Discovery: NDR rescue pilot

## Users and current process

Dellivery's NDR desk contacts customers after a failed delivery, currently working from a spreadsheet. Customers may need a new delivery slot, an address correction, or a change from cash on delivery to prepaid. The operations lead needs visibility into outcomes, intervention, and cost. Couriers rely on the TMS for the next attempt.

## Pilot scope

Ingest NDRs from the sandbox, offer a multilingual web chat, confirm the customer's requested action, and write supported outcomes back to the TMS. Give the desk a conversation list, timeline, filters, and human takeover. Send at most one reminder when there is no reply. Use the sandbox for testing and avoid claims of real WhatsApp delivery.

The pilot does not implement live WhatsApp, voice calls, refunds, discounts, or a production rollout. Real customer outreach requires a messaging provider and a separate operational and privacy review.

## Measures

The brief's four-week targets are RTO rate below 24% from 31%, re-attempt success above 70%, and median resolution under two hours. Track time from failed attempt to first contact against the 30-minute target, plus contacted, resolved, rescued, handover, opt-out, and cost per rescued shipment. Define the numerator and denominator for each metric before reporting; sandbox results are not evidence of real-world impact.

## Rules and risks

The TMS is limited to 30 requests per minute per key, uses pagination, and sometimes fails or loses responses. Limit requests centrally, retry safely, and reuse an idempotency key for the same logical write. Reconcile uncertain writes and retain an event timeline. Never retry a write under a new key merely because its response was lost.

Re-attempts are today through three days ahead in IST, excluding Sundays, and use the specified slots. Validate pincodes before address updates. STOP requires a TMS opt-out and no further messages. Do not include phone numbers or addresses in third-party AI prompts or logs. Do not promise refunds, discounts, or free delivery. Route uncertain or abusive conversations appropriately to the desk.

Webhook delivery can be missed; polling is also needed. Background scheduling on the free hosting plan and actual customer reach require separate verification before the 30-minute objective can be claimed.
