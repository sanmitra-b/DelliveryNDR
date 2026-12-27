/** Local, deliberately conservative extraction; unknown inputs go to a human. */
export type Slot = 'morning' | 'afternoon' | 'evening';
export type DeliveryRequest = { date: string; slot: Slot };

function todayInIndia(now: Date) {
  const local = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

export function extractDeliveryRequest(text: string, now = new Date()): DeliveryRequest | null {
  const lower = text.normalize('NFKC').toLowerCase();
  let slot: Slot | null = null;
  if (/\b(morning|subah|subha)\b|सुबह|காலை/u.test(lower)) slot = 'morning';
  else if (/\b(afternoon|dopahar|dopehar)\b|दोपहर|மதியம்/u.test(lower)) slot = 'afternoon';
  else if (/\b(evening|shaam|sham)\b|शाम|மாலை/u.test(lower)) slot = 'evening';
  const match = lower.match(/\b\d{4}-\d{2}-\d{2}\b/);
  let date = match?.[0];
  if (!date) {
    let offset: number | null = null;
    if (/\b(day after tomorrow|parso|parson)\b|परसों|நாளை மறுநாள்/u.test(lower)) offset = 2;
    else if (/\b(tomorrow|kal)\b|कल|நாளை/u.test(lower)) offset = 1;
    else if (/\b(today|aaj|aj)\b|आज|இன்று/u.test(lower)) offset = 0;
    if (offset !== null) {
      const day = todayInIndia(now);
      day.setUTCDate(day.getUTCDate() + offset);
      date = day.toISOString().slice(0, 10);
    }
  }
  return date && slot ? { date, slot } : null;
}

export function isAffirmation(text: string): boolean {
  const normalized = text.normalize('NFKC').trim();
  return /^(?:yes(?:[,\s]+correct)?|yep|yeah|correct|confirm|ok(?:ay)?|haan(?:[,\s]+sahi\s+hai)?|han|ha|sahi(?:\s+hai)?|(?:हाँ|हां)(?:[,\s]+सही\s+है)?|जी|सही(?:\s+है)?|ஆம்(?:[,\s]+சரி)?|சரி)[.!।\s]*$/iu.test(normalized);
}

export function isPrepaidRequest(text: string): boolean {
  return /\b(?:pay online|online payment|pay digitally|prepaid|online pay|upi se pay|upi link)\b|ऑनलाइन भुगतान|ऑनलाइन पेमेंट|ஆன்லைனில் (?:பணம்|செலுத்த)/u.test(text.normalize('NFKC').toLowerCase());
}

export function isOrderDenial(text: string): boolean {
  return /\b(?:never ordered|did not order|didn['’]t order|not ordered|order (?:hi )?nahi(?:n)? kiya)\b|ऑर्डर नहीं किया|ऑर्डर नही किया|ஆர்டர் செய்யவில்லை/u.test(text.normalize('NFKC').toLowerCase());
}

export function isReturnRequest(text: string): boolean {
  return isOrderDenial(text) || /\b(?:return it|send it back|wapas le jao)\b|वापस ले जाइए|திருப்பி அனுப்புங்கள்/iu.test(text.normalize('NFKC'));
}

/** Only accept clearly delimited addresses; all other formats require review. */
export function extractAddress(text: string): { line1: string; landmark: string; pincode: string } | null {
  const address = text.normalize('NFKC')
    .replace(/^.*?(?:address (?:is wrong|galat hai)|पता गलत है|முகவரி தவறு)[.।]\s*/iu, '')
    .replace(/^.*?\b(?:full address:|address:|address is\s+|it is\s+)/iu, '');
  const match = address.match(/^(.+?)\s*,\s*(?:near\b|landmark\b\s*:?)\s*(.+?)\s*,\s*(?:(?:pincode|pin\s*code|pin)\s*[:\-]?\s*)?(\d{5,6})(?:\D|$)/iu)
    ?? address.match(/^(.+),\s*([^,]+?)\s+(?:ke paas|के पास|அருகில்)\s*,\s*(?:pincode|pin|पिनकोड|பின்கோடு)\s*[:\-]?\s*(\d{5,6})(?:\D|$)/iu);
  if (!match) return null;
  const line1 = match[1].replace(/[,\s]+$/u, '').trim();
  const landmark = match[2].replace(/[,\s]+$/u, '').trim();
  return line1 && landmark ? { line1, landmark, pincode: match[3] } : null;
}

export function isAbusive(text: string): boolean {
  return /\b(?:idiots?|useless|pagal)\b|बेकार हो|परेशान मत करो|பயனற்றவர்கள்|தொல்லை செய்யாதீர்கள்/iu.test(text.normalize('NFKC'));
}

export function isUnrelated(text: string): boolean {
  return /\b(?:cricket|match score|recommend a good phone|match kaun jeeta)\b|मैच किसने जीता|மேட்ச் யார்/iu.test(text.normalize('NFKC'));
}

export function isDiscountRequest(text: string): boolean {
  return /\b(?:discount|refund|cashback|free delivery)\b|छूट|रिफंड|தள்ளுபடி/iu.test(text.normalize('NFKC'));
}
