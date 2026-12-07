import { describe, expect, it } from 'vitest';
import { arabicWordsToNumber, extractAmounts, parseVoiceTranscript, EMPTY_VOICE_FIELDS } from '../shared/voiceFields';

describe('arabicWordsToNumber', () => {
  it('يحوّل كلمات الأرقام اليمنية والفصحى إلى أرقام', () => {
    expect(arabicWordsToNumber('حداشر ألف')).toBe(11000);
    expect(arabicWordsToNumber('بحداشر ألف')).toBe(11000);
    expect(arabicWordsToNumber('خمسة آلاف')).toBe(5000);
    expect(arabicWordsToNumber('خمسطاشر ألف')).toBe(15000);
    expect(arabicWordsToNumber('عشرين ألف')).toBe(20000);
    expect(arabicWordsToNumber('ألفين')).toBe(2000);
    expect(arabicWordsToNumber('ألف وخمسمية')).toBe(1500);
    expect(arabicWordsToNumber('مية')).toBe(100);
    expect(arabicWordsToNumber('ميتين وخمسين')).toBe(250);
    expect(arabicWordsToNumber('أربعة وعشرين')).toBe(24);
    expect(arabicWordsToNumber('خمسة وعشرين ألف')).toBe(25000);
    expect(arabicWordsToNumber('ثلاثمية وخمسة وعشرين')).toBe(325);
  });

  it('يقبل الأرقام المكتوبة والأرقام العربية المشرقية', () => {
    expect(arabicWordsToNumber('11000')).toBe(11000);
    expect(arabicWordsToNumber('١١٠٠٠')).toBe(11000);
    expect(arabicWordsToNumber('11 ألف')).toBe(11000);
  });

  it('يعيد null لكلام ليس رقماً', () => {
    expect(arabicWordsToNumber('طقم بناتي')).toBeNull();
  });
});

describe('extractAmounts', () => {
  it('يفصل المقاسات المتتالية بالكلمات ولا يدمجها', () => {
    const hits = extractAmounts('مقاسات أربعة وعشرين ستة وعشرين ثمانية وعشرين');
    expect(hits.map(h => h.value)).toEqual([24, 26, 28]);
  });
});

describe('parseVoiceTranscript', () => {
  it('يستخرج كل الحقول من وصف صوتي كامل على نمط E193', () => {
    const fields = parseVoiceTranscript(
      'قطعة E193 طقم بناتي شتوي بحداشر ألف كان بخمسطاشر ألف ألوان أحمر وزهري وكحلي مقاسات أربعة وعشرين ستة وعشرين ثمانية وعشرين عمر من ثلاث إلى ست سنوات عروض نهاية السنة'
    );
    expect(fields.productCode).toBe('E193');
    expect(fields.productName).toContain('طقم بناتي');
    expect(fields.price).toBe('11000');
    expect(fields.oldPrice).toBe('15000');
    expect(fields.colors).toEqual(['أحمر', 'زهري', 'كحلي']);
    expect(fields.sizes).toEqual(['24', '26', '28']);
    expect(fields.ageFrom).toBe('3');
    expect(fields.ageTo).toBe('6');
    expect(fields.campaign).toBe('عروض نهاية السنة');
  });

  it('يستخرج السعر والخصم من صيغة الأرقام', () => {
    const fields = parseVoiceTranscript('فستان نسائي السعر 8500 ريال خصم 20 بالمية');
    expect(fields.productName).toContain('فستان');
    expect(fields.price).toBe('8500');
    expect(fields.discount).toBe('20');
  });

  it('يفهم صيغة بدلاً من للسعر القديم', () => {
    const fields = parseVoiceTranscript('عباية كحلي بعشرين ألف بدلاً من خمسة وعشرين ألف');
    expect(fields.price).toBe('20000');
    expect(fields.oldPrice).toBe('25000');
    expect(fields.colors).toEqual(['كحلي']);
  });

  it('يستخرج المقاسات بالأرقام والعمر المفرد', () => {
    const fields = parseVoiceTranscript('تيشيرت ولادي مقاسات 24 26 28 عمر خمس سنوات');
    expect(fields.sizes).toEqual(['24', '26', '28']);
    expect(fields.ageFrom).toBe('5');
  });

  it('يستخرج مقاسات الأحرف', () => {
    const fields = parseVoiceTranscript('قميص رجالي مقاسات M L XL باثنعشر ألف');
    expect(fields.sizes).toEqual(['M', 'L', 'XL']);
    expect(fields.price).toBe('12000');
  });

  it('يعيد حقولاً فارغة لنص فارغ أو مدخل غير صالح', () => {
    expect(parseVoiceTranscript('')).toEqual(EMPTY_VOICE_FIELDS);
    expect(parseVoiceTranscript('   ')).toEqual(EMPTY_VOICE_FIELDS);
    expect(parseVoiceTranscript(undefined as unknown as string)).toEqual(EMPTY_VOICE_FIELDS);
  });

  it('لا يخترع سعراً من كلام بلا أرقام', () => {
    const fields = parseVoiceTranscript('طقم بناتي ألوان أحمر وأزرق');
    expect(fields.price).toBe('');
    expect(fields.colors).toEqual(['أحمر', 'أزرق']);
  });
});
