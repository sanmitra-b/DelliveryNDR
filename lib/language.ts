export type Language = 'en' | 'hi' | 'hinglish' | 'ta';

export function detectLanguage(text: string, previous?: string | null): Language {
  if (/[\u0b80-\u0bff]/u.test(text)) return 'ta';
  if (/[\u0900-\u097f]/u.test(text)) return 'hi';
  if (/\b(?:haan|nahi|nahin|mera|mujhe|kal|parso|subah|shaam|hai|kiya|karna|theek)\b/iu.test(text)) return 'hinglish';
  return previous === 'hi' || previous === 'ta' || previous === 'hinglish' ? previous : 'en';
}

type Kind = 'greeting' | 'addressGreeting' | 'fallback' | 'invalidPin' | 'addressDone' | 'prepaidDone' | 'rtoDone' | 'confirmPrepaid' | 'confirmRto' | 'closePolitely' | 'redirect';
const phrases: Record<Kind, Record<Language, string>> = {
  greeting: { en: 'Hello, we could not complete your delivery. How can we help get your order to you?', hi: 'नमस्ते, आपकी डिलीवरी पूरी नहीं हो सकी। हम आपकी कैसे मदद कर सकते हैं?', hinglish: 'Namaste, aapki delivery poori nahi ho saki. Hum aapki kaise madad kar sakte hain?', ta: 'வணக்கம், உங்கள் டெலிவரியை முடிக்க முடியவில்லை. நாங்கள் எவ்வாறு உதவலாம்?' },
  addressGreeting: { en: 'Hello, we could not complete your delivery because of an address issue. Could you share the corrected address and landmark?', hi: 'नमस्ते, पते की समस्या के कारण डिलीवरी पूरी नहीं हो सकी। कृपया सही पता और नज़दीकी पहचान बताएं।', hinglish: 'Namaste, address ki dikkat se delivery poori nahi ho saki. Sahi address aur landmark batayein.', ta: 'வணக்கம், முகவரி பிரச்சினையால் டெலிவரி முடியவில்லை. சரியான முகவரி மற்றும் அடையாள இடத்தைக் கூறுங்கள்.' },
  fallback: { en: 'I will pass this to our team for help with your delivery.', hi: 'आपकी डिलीवरी में मदद के लिए मैं इसे हमारी टीम को भेजूँगा।', hinglish: 'Delivery mein madad ke liye main ise team ko bhejunga.', ta: 'உங்கள் டெலிவரிக்கு உதவ எங்கள் குழுவிடம் தெரிவிக்கிறேன்.' },
  invalidPin: { en: 'That pincode is not serviceable. Please check it or ask our team for help.', hi: 'इस पिनकोड पर सेवा उपलब्ध नहीं है। कृपया इसे जाँचें या हमारी टीम से मदद लें।', hinglish: 'Is pincode par service available nahi hai. Kripya check karein ya team se madad lein.', ta: 'இந்த அஞ்சல் குறியீட்டில் சேவை இல்லை. அதைச் சரிபார்க்கவும் அல்லது எங்கள் குழுவைத் தொடர்பு கொள்ளவும்.' },
  addressDone: { en: 'Your corrected address has been recorded.', hi: 'आपका सही पता दर्ज कर लिया गया है।', hinglish: 'Aapka sahi address record kar liya gaya hai.', ta: 'உங்கள் திருத்தப்பட்ட முகவரி பதிவு செய்யப்பட்டது.' },
  prepaidDone: { en: 'Your request to switch to prepaid has been recorded.', hi: 'प्रीपेड में बदलने का आपका अनुरोध दर्ज किया गया है।', hinglish: 'Prepaid par switch karne ka aapka request record ho gaya hai.', ta: 'முன்பணம் செலுத்தும் முறைக்கு மாற்றும் கோரிக்கை பதிவு செய்யப்பட்டது.' },
  rtoDone: { en: 'Your request to return this shipment has been recorded.', hi: 'इस शिपमेंट को वापस भेजने का आपका अनुरोध दर्ज किया गया है।', hinglish: 'Shipment return karne ka aapka request record ho gaya hai.', ta: 'இந்தப் பொருளைத் திருப்பி அனுப்பும் கோரிக்கை பதிவு செய்யப்பட்டது.' },
  confirmPrepaid: { en: 'Please confirm: would you like to switch this delivery to prepaid?', hi: 'कृपया पुष्टि करें: क्या आप इस डिलीवरी को प्रीपेड में बदलना चाहते हैं?', hinglish: 'Please confirm karein: kya aap delivery ko prepaid mein badalna chahte hain?', ta: 'உறுதிப்படுத்தவும்: இந்த டெலிவரியை முன்பணம் செலுத்தும் முறைக்கு மாற்ற விரும்புகிறீர்களா?' },
  confirmRto: { en: 'Please confirm: you did not place this order and want it returned. Is that correct?', hi: 'कृपया पुष्टि करें: आपने यह ऑर्डर नहीं किया और इसे वापस भेजना चाहते हैं। क्या यह सही है?', hinglish: 'Please confirm karein: aapne order nahi kiya aur ise return karna chahte hain. Kya yeh sahi hai?', ta: 'உறுதிப்படுத்தவும்: இந்த ஆர்டரை நீங்கள் செய்யவில்லை; அதைத் திருப்பி அனுப்ப விரும்புகிறீர்களா?' },
  closePolitely: { en: 'I understand. I will close this conversation now. Take care.', hi: 'मैं समझता हूँ। मैं अब यह बातचीत बंद करूँगा। धन्यवाद।', hinglish: 'Main samajhta hoon. Main ab yeh conversation band karunga. Dhanyavaad.', ta: 'புரிகிறது. இந்த உரையாடலை இப்போது முடிக்கிறேன். நன்றி.' },
  redirect: { en: 'I can help with this delivery. What would you like to do with your order?', hi: 'मैं इस डिलीवरी में मदद कर सकता हूँ। आप अपने ऑर्डर के लिए क्या करना चाहेंगे?', hinglish: 'Main is delivery mein madad kar sakta hoon. Aap apne order ke liye kya karna chahenge?', ta: 'இந்த டெலிவரிக்கு நான் உதவ முடியும். உங்கள் ஆர்டரில் என்ன செய்ய விரும்புகிறீர்கள்?' },
};
export function phrase(kind: Kind, language: Language) { return phrases[kind][language]; }
export function confirmSlot(language: Language, date: string, slot: string) {
  return { en: `Please confirm: ${date}, ${slot}. Is that correct?`, hi: `कृपया पुष्टि करें: ${date}, ${slot}। क्या यह सही है?`, hinglish: `Please confirm karein: ${date}, ${slot}. Kya yeh sahi hai?`, ta: `உறுதிப்படுத்தவும்: ${date}, ${slot}. இது சரியா?` }[language];
}
export function slotDone(language: Language, date: string, slot: string) {
  return { en: `Your re-attempt is scheduled for ${date}, ${slot}.`, hi: `अगली डिलीवरी ${date}, ${slot} के लिए तय है।`, hinglish: `Agli delivery ${date}, ${slot} ke liye schedule hai.`, ta: `மறுமுயற்சி ${date}, ${slot} நேரத்துக்கு திட்டமிடப்பட்டது.` }[language];
}
export function confirmAddress(language: Language, address: string) {
  return { en: `Please confirm this address: ${address}. Is that correct?`, hi: `कृपया इस पते की पुष्टि करें: ${address}। क्या यह सही है?`, hinglish: `Please address confirm karein: ${address}. Kya yeh sahi hai?`, ta: `இந்த முகவரியை உறுதிப்படுத்தவும்: ${address}. இது சரியா?` }[language];
}
