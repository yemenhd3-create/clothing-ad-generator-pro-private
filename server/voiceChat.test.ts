import { describe, expect, it } from 'vitest';
import {
  capVoiceChatItems,
  dataUrlToBase64,
  MAX_VOICE_CHAT_ITEMS,
  pendingLabel,
  stripBoldMarkers,
  toWesternDigits,
  voiceChatErrorMessage,
  voiceChatShareText,
} from '@shared/voiceChat';

describe('voiceChat digits', () => {
  it('converts Arabic-Indic and Extended Arabic-Indic digits to Western digits', () => {
    expect(toWesternDigits('السعر ٥٠٠٠ ريال')).toBe('السعر 5000 ريال');
    expect(toWesternDigits('مقاس ۳۶ و ٤٢')).toBe('مقاس 36 و 42');
    expect(toWesternDigits('بلا أرقام')).toBe('بلا أرقام');
  });
});

describe('voiceChat bold', () => {
  it('wraps the whole text in WhatsApp bold markers and strips inner ones', () => {
    expect(voiceChatShareText('🔥 *ب 5000 ريال* فقط', true)).toBe('*🔥 ب 5000 ريال فقط*');
    expect(voiceChatShareText('  نص عادي  ', false)).toBe('نص عادي');
  });
  it('strips all asterisks', () => {
    expect(stripBoldMarkers('*أ* **ب***')).toBe('أ ب');
  });
});

describe('voiceChat capping', () => {
  it('keeps the newest items within the cap, oldest dropped', () => {
    const items = Array.from({ length: MAX_VOICE_CHAT_ITEMS + 3 }, (_, i) => ({ createdAt: i }));
    const capped = capVoiceChatItems(items);
    expect(capped).toHaveLength(MAX_VOICE_CHAT_ITEMS);
    expect(capped[0].createdAt).toBe(3);
    expect(capped[capped.length - 1].createdAt).toBe(MAX_VOICE_CHAT_ITEMS + 2);
  });
  it('keeps order and items when under the cap', () => {
    const items = [{ createdAt: 1 }, { createdAt: 2 }];
    expect(capVoiceChatItems(items)).toEqual(items);
  });
});

describe('voiceChat data urls', () => {
  it('extracts base64 from a data url and passes raw base64 through', () => {
    expect(dataUrlToBase64('data:audio/webm;base64,QUJD')).toBe('QUJD');
    expect(dataUrlToBase64('QUJD')).toBe('QUJD');
  });
});

describe('voiceChat pending label', () => {
  it('distinguishes offline waiting from online processing', () => {
    expect(pendingLabel(false)).toContain('بانتظار الاتصال');
    expect(pendingLabel(true)).toContain('جارٍ');
  });
});

describe('voiceChat error message', () => {
  it('يترجم انتهاء الجلسة إلى خطوة عربية واضحة', () => {
    const trpcLike = Object.assign(new Error('Please login (10001)'), { data: { code: 'UNAUTHORIZED' } });
    expect(voiceChatErrorMessage(trpcLike)).toContain('انتهت جلسة الدخول');
    expect(voiceChatErrorMessage(new Error('Please login (10001)'))).toContain('انتهت جلسة الدخول');
  });
  it('يمرر الرسائل الأخرى كما هي ويستبدل غير المعروف', () => {
    expect(voiceChatErrorMessage(new Error('خدمة التفريغ المجانية مشغولة الآن'))).toBe('خدمة التفريغ المجانية مشغولة الآن');
    expect(voiceChatErrorMessage(undefined)).toBe('تعذر تجهيز النص. أعد المحاولة.');
  });
});
