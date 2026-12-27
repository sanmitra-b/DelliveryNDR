/** These checks are deterministic guardrails, not a substitute for an agent. */
const OPT_OUT = /(?:^|[^\p{L}\p{N}])(?:stop|unsubscribe|opt\s*out)(?=$|[^\p{L}\p{N}])/iu;
const PROMISE = /\b(?:refund(?:ed|s)?|discount(?:s|ed)?|free\s+(?:delivery|shipping)|cashback)\b/iu;

export function isOptOut(text: string): boolean {
  return OPT_OUT.test(text.normalize('NFKC'));
}

/** Block the whole reply if it mentions an unauthorized financial promise. */
export function safeAgentReply(text: string): string {
  if (!text.trim() || PROMISE.test(text)) return 'I can help with your delivery or connect you with our team.';
  return text;
}

/** Never send free-form customer text to a third party without a validated privacy strategy. */
export function canSendFreeTextToModel(): false { return false; }
