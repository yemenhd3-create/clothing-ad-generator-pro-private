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
  it('يقرأ الأرقام الملتصقة بحرف الواو مثل «و26»', () => {
    expect(extractAmounts('المقاسات 24 و26 و28').map(h => h.value)).toEqual([24, 26, 28]);
    expect(extractAmounts('السعر ب5000 ريال').map(h => h.value)).toEqual([5000]);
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

describe('parseVoiceTranscript — حقائق مروان المنطوقة', () => {
  it('يستخرج كل حقائق جملة مروان الحرفية بلا إسقاط', () => {
    const fields = parseVoiceTranscript(
      'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير'
    );
    expect(fields.productName).toContain('فستان بناتي');
    expect(fields.price).toBe('5000');
    expect(fields.discount).toBe('20');
    expect(fields.quantity).toBe('50');
    expect(fields.colors).toEqual(['أصفر', 'أسود', 'رمادي']);
    expect(fields.sizes).toEqual(['متوسط', 'صغير', 'كبير']);
  });

  it('يلتقط اللون الأول حتى مع «ال» التعريف («الأصفر»)', () => {
    const fields = parseVoiceTranscript('فستان الوان الاحمر والاسود والابيض');
    expect(fields.colors).toEqual(['أحمر', 'أسود', 'أبيض']);
  });

  it('يفهم الألوان المؤنثة في الكلام («سوداء»)', () => {
    const fields = parseVoiceTranscript('عباية سوداء الكمية ٣٠ قطعة السعر ١٢ ألف ريال');
    expect(fields.colors).toEqual(['أسود']);
    expect(fields.quantity).toBe('30');
    expect(fields.price).toBe('12000');
  });

  it('يفهم الخصم الملتصق بعلامة النسبة بصيغتيها', () => {
    expect(parseVoiceTranscript('فستان بخمسة آلاف خصم ٢٠%').discount).toBe('20');
    expect(parseVoiceTranscript('فستان بخمسة آلاف خصم ١٥٪').discount).toBe('15');
  });

  it('يفهم «المقاسات» بأل التعريف والمقاسات المسماة', () => {
    const fields = parseVoiceTranscript('فستان المقاسات وسط وكبير');
    expect(fields.sizes).toEqual(['وسط', 'كبير']);
  });

  it('يلتقط الكمية بكلمة قطعة حتى بدون كلمة الكمية', () => {
    const fields = parseVoiceTranscript('طقم ولادي متوفر ٢٥ قطعة بثلاثة آلاف');
    expect(fields.quantity).toBe('25');
    expect(fields.price).toBe('3000');
  });
});
