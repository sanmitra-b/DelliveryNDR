import { GoogleGenAI } from '@google/genai';
import { safeAgentReply } from './safety';

type Language = 'en' | 'hi' | 'hinglish' | 'ta';
type PromptKind = 'greeting' | 'ask-slot' | 'ask-address' | 'human-handoff' | 'ask-prepaid' | 'ask-refusal';
const instructions: Record<PromptKind, string> = {
  greeting: 'Ask how we can help resolve a failed delivery.',
  'ask-slot': 'Ask the customer which day and morning, afternoon, or evening slot they prefer.',
  'ask-address': 'Ask for house number, landmark, city and six-digit pincode.',
  'human-handoff': 'Explain that a team member will help with the delivery.',
  'ask-prepaid': 'Ask whether the customer wants to switch from cash on delivery to prepaid.',
  'ask-refusal': 'Ask whether the customer would like another delivery attempt or wants the shipment returned.',
};
const languages: Record<Language, string> = { en: 'English', hi: 'Hindi in Devanagari', hinglish: 'Hinglish in Roman script', ta: 'Tamil script' };

/** The model only receives fixed instructions, never raw messages or customer data. */
export async function renderAgentMessage(kind: PromptKind, language: Language): Promise<string> {
  if (!Object.hasOwn(instructions, kind) || !Object.hasOwn(languages, language)) throw new Error('Unsupported message template');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents: `Write one short customer support message in ${languages[language]}. ${instructions[kind]} Do not promise refunds, discounts, free delivery, payment outcomes, or a confirmed slot. Return only the message.`,
    config: { httpOptions: { timeout: 3500 }, maxOutputTokens: 160, temperature: 0.2 },
  });
  const text = response.text?.trim() || '';
  if (!text || text.length > 450 || safeAgentReply(text) !== text) throw new Error('Unusable model reply');
  return text;
}
