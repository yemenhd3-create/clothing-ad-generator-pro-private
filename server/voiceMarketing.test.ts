import { describe, expect, it } from 'vitest';
import { buildVoiceMarketingText, appendVoiceStorePhone, VOICE_MARKETING_VARIANTS, VOICE_PERSUASIVE_LINES } from '../shared/voiceMarketing';
import { parseVoiceTranscript, EMPTY_VOICE_FIELDS } from '../shared/voiceFields';

const STORE = { storeName: 'متجر لمسة', deliveryPhone: '775565956', storePhone: '738641371' };
const MARWAN_SENTENCE = 'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير';

function expectAllFacts(text: string) {
  expect(text).toContain('5000');
  expect(text).toContain('خصم 20%');
  expect(text).toContain('فستان بناتي جميل جدا');
  expect(text).toContain('أصفر');
  expect(text).toContain('أسود');
  expect(text).toContain('رمادي');
  expect(text).toContain('متوسط');
  expect(text).toContain('صغير');
  expect(text).toContain('كبير');
  expect(text).toContain('50 قطعة');
}

describe('buildVoiceMarketingText — قاعدة مروان', () => {
  it('القالب الأول يبدأ بخطّاف فيه اسم القطعة والسعر بصيغة مروان «ب 5000 ريال فقط» ظاهر (هيكل المسارين)', () => {
    const text = buildVoiceMarketingText(parseVoiceTranscript(MARWAN_SENTENCE), STORE, 0);
    const lines = text.split('\n');
    expect(lines[0]).toContain('فستان بناتي جميل جدا');
    expect(text).toContain('ب 5000 ريال فقط');
    expectAllFacts(text);
    // الطول ضمن 9-11 سطراً مثل نصوص المسارين
    for (let v = 0; v < VOICE_MARKETING_VARIANTS; v++) {
      const n = buildVoiceMarketingText(parseVoiceTranscript(MARWAN_SENTENCE), STORE, v).split('\n').length;
      expect(n).toBeGreaterThanOrEqual(9);
      expect(n).toBeLessThanOrEqual(11);
    }
  });

  it('القوالب الأربعة مختلفة الشكل بوضوح وتحمل نفس الحقائق', () => {
    const fields = parseVoiceTranscript(MARWAN_SENTENCE);
    const texts = [0, 1, 2, 3].map(v => buildVoiceMarketingText(fields, STORE, v));
    expect(VOICE_MARKETING_VARIANTS).toBe(4);
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        expect(texts[i]).not.toBe(texts[j]);
      }
      expectAllFacts(texts[i]);
    }
  });

  it('إعادة التحليل من النص المولّد (بعد تعديله) تحفظ كل الحقائق في كل قالب', () => {
    const fields = parseVoiceTranscript(MARWAN_SENTENCE);
    for (let v = 0; v < VOICE_MARKETING_VARIANTS; v++) {
      const text = buildVoiceMarketingText(fields, STORE, v);
      const reparsed = parseVoiceTranscript(text);
      expect(reparsed.price).toBe('5000');
      expect(reparsed.discount).toBe('20');
      expect(reparsed.quantity).toBe('50');
      expect(reparsed.colors).toEqual(['أصفر', 'أسود', 'رمادي']);
      expect(reparsed.sizes).toEqual(['متوسط', 'صغير', 'كبير']);
      expect(reparsed.productName).toContain('فستان بناتي');
    }
  });

  it('يحافظ على تعديل مروان عند إعادة البناء من نصه المعدّل', () => {
    const fields = parseVoiceTranscript(MARWAN_SENTENCE);
    const first = buildVoiceMarketingText(fields, STORE, 0);
    const edited = first.replace('جميل جدا', 'فخم').replace('5000', '6000');
    const rebuilt = buildVoiceMarketingText(parseVoiceTranscript(edited), STORE, 1);
    expect(rebuilt).toContain('6000');
    expect(rebuilt).toContain('فستان بناتي فخم');
    expect(rebuilt).not.toContain('جميل جدا');
    expectAllFactsBesides(rebuilt);
    function expectAllFactsBesides(text: string) {
      expect(text).toContain('خصم 20%');
      expect(text).toContain('أصفر');
      expect(text).toContain('50 قطعة');
    }
  });

  it('بلا هاتف ولا اسم متجر في القالب، والجمل التحفيزية من القائمة المعتمدة (قاعدة 03:42)', () => {
    for (let v = 0; v < VOICE_MARKETING_VARIANTS; v++) {
      const text = buildVoiceMarketingText(parseVoiceTranscript('عباية بثلاثين ألف'), STORE, v);
      expect(text).not.toContain('775565956');
      expect(text).not.toContain('738641371');
      expect(text).not.toContain('متجر لمسة');
      expect(text).toContain('30000');
      // كل قالب ينهي بجملة تحفيزية معتمدة بلا أرقام
      expect(VOICE_PERSUASIVE_LINES.some(line => text.includes(line))).toBe(true);
    }
  });

  it('يعرض السعر القديم والكود والحملة والعمر عند ذكرها', () => {
    const fields = parseVoiceTranscript(
      'قطعة E193 طقم بناتي شتوي بحداشر ألف كان بخمسطاشر ألف ألوان أحمر وزهري مقاسات أربعة وعشرين ستة وعشرين ثمانية وعشرين عمر من ثلاث إلى ست سنوات عروض نهاية السنة'
    );
    const text = buildVoiceMarketingText(fields, STORE, 0);
    expect(text).toContain('ب 11000 ريال فقط');
    expect(text).toContain('~15000~');
    expect(text).toContain('كود القطعة: E193');
    expect(text).toContain('عروض نهاية السنة');
    expect(text).toContain('من 3 إلى 6 سنوات');
    expect(text).toContain('24 و26 و28');
  });

  it('يبقي الإيموجي ضمن القائمة الآمنة لأندرويد في كل القوالب', () => {
    const fields = parseVoiceTranscript(MARWAN_SENTENCE);
    for (let v = 0; v < VOICE_MARKETING_VARIANTS; v++) {
      const text = buildVoiceMarketingText(fields, STORE, v);
      for (const unsafe of ['🔴', '🔵', '🟢', '🟡', '⚫', '⚪', '🟣', '🟠', '🤎', '📏', '👶', '🆔', '🏃', '🎨', '🌈', '🧵']) {
        expect(text.includes(unsafe)).toBe(false);
      }
    }
  });

  it('يعمل بلا سعر وبلا ألوان من الحقول الفارغة', () => {
    const text = buildVoiceMarketingText({ ...EMPTY_VOICE_FIELDS, productName: 'فستان', colors: [], sizes: [] }, STORE);
    expect(text).toContain('فستان');
  });

  it('appendVoiceStorePhone يضيف الهاتف المحفوظ مرة واحدة فقط ولا شيء بلا رقم', () => {
    expect(appendVoiceStorePhone('نص', STORE)).toBe('نص\n📞 للطلب وخدمة التوصيل: 775565956');
    expect(appendVoiceStorePhone('نص 775565956', STORE)).toBe('نص 775565956');
    expect(appendVoiceStorePhone('نص', { storeName: 'بلا هاتف' })).toBe('نص');
  });
});
