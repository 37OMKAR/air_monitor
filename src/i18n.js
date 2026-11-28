export const LANGS = { en: 'English', hi: 'हिन्दी', mr: 'मराठी', pa: 'ਪੰਜਾਬੀ' };
export const VOICE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', pa: 'pa-IN' };
const D = {
  today: { en: 'Today', hi: 'आज', mr: 'आज', pa: 'ਅੱਜ' },
  plans: { en: 'Plans', hi: 'योजना', mr: 'योजना', pa: 'ਯੋਜਨਾ' },
  room: { en: 'Room', hi: 'कमरा', mr: 'खोली', pa: 'ਕਮਰਾ' },
  sky: { en: 'Sky Check', hi: 'आसमान जाँच', mr: 'आकाश तपासणी', pa: 'ਅਸਮਾਨ ਜਾਂਚ' },
  family: { en: 'Your family', hi: 'आपका परिवार', mr: 'तुमचे कुटुंब', pa: 'ਤੁਹਾਡਾ ਪਰਿਵਾਰ' },
  name: { en: 'Name', hi: 'नाम', mr: 'नाव', pa: 'ਨਾਮ' },
  age: { en: 'Age', hi: 'उम्र', mr: 'वय', pa: 'ਉਮਰ' },
  activity: { en: 'Outdoor activity', hi: 'बाहर की गतिविधि', mr: 'बाहेरची क्रिया', pa: 'ਬਾਹਰੀ ਗਤੀਵਿਧੀ' },
  startHour: { en: 'Usual start hour (0–23)', hi: 'आम शुरू समय (0–23)', mr: 'नेहमीची वेळ (0–23)', pa: 'ਆਮ ਸ਼ੁਰੂ ਸਮਾਂ (0–23)' },
  hours: { en: 'Hours outside', hi: 'बाहर घंटे', mr: 'बाहेर तास', pa: 'ਬਾਹਰ ਘੰਟੇ' },
  add: { en: '+ Add person', hi: '+ सदस्य जोड़ें', mr: '+ सदस्य जोडा', pa: '+ ਮੈਂਬਰ ਜੋੜੋ' },
  locate: { en: 'Use my location', hi: 'मेरा स्थान लें', mr: 'माझे स्थान वापरा', pa: 'ਮੇਰਾ ਸਥਾਨ ਵਰਤੋ' },
  start: { en: 'Start', hi: 'शुरू करें', mr: 'सुरू करा', pa: 'ਸ਼ੁਰੂ ਕਰੋ' },
  getPlan: { en: 'Make today\'s plan', hi: 'आज की योजना बनाएँ', mr: 'आजची योजना करा', pa: 'ਅੱਜ ਦੀ ਯੋਜਨਾ ਬਣਾਓ' },
  listen: { en: '🔊 Read aloud', hi: '🔊 सुनें', mr: '🔊 ऐका', pa: '🔊 ਸੁਣੋ' },
  share: { en: 'Share to WhatsApp', hi: 'WhatsApp पर भेजें', mr: 'WhatsApp वर पाठवा', pa: 'WhatsApp ਤੇ ਭੇਜੋ' },
  saved: { en: 'Dose saved', hi: 'बची खुराक', mr: 'वाचलेली मात्रा', pa: 'ਬਚੀ ਖੁਰਾਕ' },
  cig: { en: 'cigarettes', hi: 'सिगरेट के बराबर', mr: 'सिगारेट समतुल्य', pa: 'ਸਿਗਰਟ ਬਰਾਬਰ' },
  trapped: { en: 'Smog trapped', hi: 'धुआँ फँसा है', mr: 'धुके अडकले', pa: 'ਧੂੰਆਂ ਫਸਿਆ' },
  best: { en: 'Best time to go out', hi: 'बाहर जाने का सबसे अच्छा समय', mr: 'बाहेर जाण्याची उत्तम वेळ', pa: 'ਬਾਹਰ ਜਾਣ ਦਾ ਵਧੀਆ ਸਮਾਂ' },
  ledger: { en: 'Trips', hi: 'यात्रा', mr: 'प्रवास', pa: 'ਯਾਤਰਾ' },
  ledgerHelp: { en: 'For one trip: what your choice puts into the air, and what you breathe on the way.', hi: 'एक यात्रा में: आपका चुनाव हवा में क्या छोड़ता है और रास्ते में आप क्या साँस लेते हैं।', mr: 'एका प्रवासात: तुमची निवड हवेत काय सोडते आणि वाटेत तुम्ही काय श्वास घेता.', pa: 'ਇੱਕ ਯਾਤਰਾ ਲਈ: ਤੁਹਾਡੀ ਚੋਣ ਹਵਾ ਵਿੱਚ ਕੀ ਛੱਡਦੀ ਹੈ ਅਤੇ ਰਾਹ ਵਿੱਚ ਤੁਸੀਂ ਕੀ ਸਾਹ ਲੈਂਦੇ ਹੋ।' },
  emit: { en: 'Emit', hi: 'उत्सर्जन', mr: 'उत्सर्जन', pa: 'ਨਿਕਾਸ' },
  breathe: { en: 'Breathe', hi: 'साँस में', mr: 'श्वासात', pa: 'ਸਾਹ ਵਿੱਚ' },
  demo: { en: 'Try demo (Delhi, no keys needed)', hi: 'डेमो आज़माएँ (दिल्ली)', mr: 'डेमो वापरा (दिल्ली)', pa: 'ਡੈਮੋ ਅਜ਼ਮਾਓ (ਦਿੱਲੀ)' },
  loading: { en: 'Loading…', hi: 'लोड हो रहा है…', mr: 'लोड होत आहे…', pa: 'ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…' },
};
export const t = (lang, k) => D[k]?.[lang] ?? D[k]?.en ?? k;
export const ACTIVITIES = ['rest', 'light', 'moderate', 'heavy'];
