// مفتاح «إعلان الصوت» الاختياري: يُحفظ في متصفح جهاز المستخدم من لوحة المطور،
// ويُرسل مع طلب تفريغ الصوت فقط عبر نفس اتصال HTTPS الذي يحمل الطلب.
// الخادم يفضّله عند وجوده ثم يعود إلى مفاتيح بيئة الخادم، ولا يحفظه ولا يكتبه في السجل.
// بعد الحفظ لا يُعرض المفتاح كاملاً أبداً، بل قناع بآخر أربعة محارف فقط.

export const VOICE_AD_KEY_STORAGE_KEY = 'voice-ad-transcription-key';
export const MIN_VOICE_AD_KEY_LENGTH = 10;
export const MAX_VOICE_AD_KEY_LENGTH = 200;

export type VoiceAdKeyProvider = 'groq' | 'gemini';

/** يتعرف إلى موفّر المفتاح من صيغته، ويعيد null عند صيغة غير معروفة. */
export function identifyVoiceAdKeyProvider(key: string): VoiceAdKeyProvider | null {
  const value = key.trim();
  if (/^gsk_[A-Za-z0-9_-]{6,}$/.test(value)) return 'groq';
  if (/^AIza[\w-]{10,}$/.test(value)) return 'gemini';
  return null;
}

/** قناع العرض الوحيد بعد الحفظ: آخر أربعة محارف فقط. */
export function maskVoiceAdKey(key: string): string {
  return `••••${key.trim().slice(-4)}`;
}
