import { describe, expect, it } from 'vitest';
import { buildVoiceMarketingText } from '../shared/voiceMarketing';
import { parseVoiceTranscript } from '../shared/voiceFields';

const STORE = { storeName: 'متجر لمسة', deliveryPhone: '775565956', storePhone: '738641371' };

describe('buildVoiceMarketingText', () => {
  it('يبني نصاً على بنية نموذج مروان: السعر أولاً ثم القطعة ثم التفاصيل ثم الإلحاح ثم التوصيل', () => {
    const fields = parseVoiceTranscript(
      'قطعة E193 طقم بناتي شتوي بحداشر ألف كان بخمسطاشر ألف ألوان أحمر وزهري مقاسات أربعة وعشرين ستة وعشرين ثمانية وعشرين عمر من ثلاث إلى ست سنوات'
    );
    const text = buildVoiceMarketingText(fields, STORE);
    const lines = text.split('\n');
    expect(lines[0]).toContain('11000');
    expect(lines[0]).toContain('ريال');
    expect(lines[0]).toContain('~15000~');
    expect(text).toContain('*طقم بناتي شتوي*');
    expect(text).toContain('كود القطعة: E193');
    expect(text).toContain('الألوان المتوفرة');
    expect(text).toContain('أحمر');
    expect(text).toContain('زهري');
    expect(text).toContain('24 - 26 - 28');
    expect(text).toContain('من 3 إلى 6 سنوات');
    expect(text).toContain('اطلبي الآن');
    expect(text.trim().endsWith('775565956')).toBe(true);
    expect(text).toContain('للطلب خدمة التوصيل على الرقم');
  });

  it('يغيّر الافتتاحية والإلحاح مع رقم النسخة', () => {
    const fields = parseVoiceTranscript('فستان نسائي بعشرين ألف');
    const first = buildVoiceMarketingText(fields, STORE, 0);
    const second = buildVoiceMarketingText(fields, STORE, 1);
    expect(first).not.toBe(second);
    expect(second).toContain('20000');
  });

  it('يبقي الإيموجي ضمن القائمة الآمنة لأندرويد', () => {
    const fields = parseVoiceTranscript('طقم ولادي ألوان أسود وأبيض وأحمر بخمسة آلاف');
    const text = buildVoiceMarketingText(fields, STORE);
    for (const unsafe of ['🔴', '🔵', '🟢', '🟡', '⚫', '⚪', '🟣', '🟠', '🤎', '📏', '👶', '🆔', '🏃']) {
      expect(text.includes(unsafe)).toBe(false);
    }
    expect(text).toContain('أسود');
    expect(text).toContain('أبيض');
  });

  it('يستخدم رقم التوصيل قبل رقم المتجر ويستغني عن السطر عند غيابهما', () => {
    const fields = parseVoiceTranscript('عباية بثلاثين ألف');
    expect(buildVoiceMarketingText(fields, STORE)).toContain('775565956');
    const noPhone = buildVoiceMarketingText(fields, { storeName: 'متجر لمسة' });
    expect(noPhone).toContain('متجر لمسة');
    expect(noPhone).not.toContain('خدمة التوصيل');
  });

  it('يعمل بلا سعر وبلا ألوان من الحقول الفارغة', () => {
    const text = buildVoiceMarketingText({ productCode: '', productName: 'فستان', price: '', oldPrice: '', discount: '', colors: [], sizes: [], ageFrom: '', ageTo: '', campaign: '', notes: '' }, STORE);
    expect(text).toContain('*فستان*');
    expect(text).toContain('775565956');
  });
});
