// تخزين مفتاح «إعلان الصوت» على الجهاز فقط (localStorage). لا يغادر الجهاز
// إلا داخل طلب تفريغ الصوت، ولا يُرسل في أي طلب آخر ولا يُنسخ احتياطياً.

import { VOICE_AD_KEY_STORAGE_KEY } from '@shared/voiceAdKey';

export function getVoiceAdKey(): string {
  try {
    return window.localStorage.getItem(VOICE_AD_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveVoiceAdKey(key: string) {
  window.localStorage.setItem(VOICE_AD_KEY_STORAGE_KEY, key.trim());
}

export function clearVoiceAdKey() {
  try {
    window.localStorage.removeItem(VOICE_AD_KEY_STORAGE_KEY);
  } catch {
    // التخزين قد يكون معطلاً؛ لا شيء لنفعله.
  }
}
