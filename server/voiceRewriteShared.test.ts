import { describe, expect, it } from 'vitest';
import { parseVoiceTranscript } from '@shared/voiceFields';
import {
  buildVoiceRewriteUserPrompt,
  parseVoiceRewriteResponse,
  validateVoiceRewrite,
  VOICE_REWRITE_AD_MARKER,
  VOICE_REWRITE_CORRECTED_MARKER,
  VOICE_REWRITE_STYLES,
} from '@shared/voiceRewrite';

const MARWAN_SENTENCE = 'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير';
const fields = parseVoiceTranscript(MARWAN_SENTENCE);

describe('voiceRewrite prompt', () => {
  it('يتضمن خطوة تصحيح الإملاء والنص الأصلي وعلامتي الإجابة', () => {
    const prompt = buildVoiceRewriteUserPrompt(fields, 0, MARWAN_SENTENCE);
    expect(prompt).toContain('تصحيح الإملاء');
    expect(prompt).toContain(MARWAN_SENTENCE);
    expect(prompt).toContain(VOICE_REWRITE_CORRECTED_MARKER);
    expect(prompt).toContain(VOICE_REWRITE_AD_MARKER);
    expect(prompt).toContain('ممنوع كتابة أي رقم هاتف');
    expect(prompt).toContain('جملاً تسويقية متصلة');
    expect(prompt).toContain('الألوان محدودة، اطلبي الآن قبل ما يخلص لونك');
  });

  it('يدور بين الأساليب الأربعة بحسب styleIndex', () => {
    const styles = [0, 1, 2, 3, 4].map(i => buildVoiceRewriteUserPrompt(fields, i, MARWAN_SENTENCE).match(/الأسلوب المطلوب: ([^.]+)/)?.[1]);
    expect(styles[0]).toBe(VOICE_REWRITE_STYLES[0]);
    expect(styles[4]).toBe(VOICE_REWRITE_STYLES[0]);
    expect(new Set(styles.slice(0, 4)).size).toBe(4);
  });
});

describe('parseVoiceRewriteResponse', () => {
  it('يفك التصحيح والإعلان عند التزام النموذج بالشكل', () => {
    const raw = `${VOICE_REWRITE_CORRECTED_MARKER}\nالكلام المصحح\n${VOICE_REWRITE_AD_MARKER}\nنص إعلاني جميل`;
    expect(parseVoiceRewriteResponse(raw)).toEqual({ corrected: 'الكلام المصحح', marketing: 'نص إعلاني جميل' });
  });
  it('يعامل النص كله إعلاناً عند غياب العلامات', () => {
    expect(parseVoiceRewriteResponse('نص فقط')).toEqual({ corrected: undefined, marketing: 'نص فقط' });
  });
});

describe('validateVoiceRewrite', () => {
  it('يقبل نصاً يحوي كل الحقائق: 5000 و20 و50 والألوان الثلاثة والمقاسات الثلاثة', () => {
    const text = 'ب 5000 ريال فقط\nفستان بناتي جميل بالألوان الأصفر والأسود والرمادي\nخصم 20% والكمية 50 قطعة\nالمقاسات متوسط وصغير وكبير';
    const result = validateVoiceRewrite(fields, text, MARWAN_SENTENCE);
    expect(result).toEqual({ ok: true, missing: [], invented: [] });
  });
  it('يرفض نصاً أسقط السعر أو المقاس', () => {
    const text = 'فستان بناتي جميل بالألوان الأصفر والأسود والرمادي خصم 20% والكمية 50 قطعة';
    const result = validateVoiceRewrite(fields, text, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.missing).toContain('السعر');
  });
  it('يرفض رقماً مخترعاً لم يقله مروان', () => {
    const text = 'ب 5000 ريال فقط خصم 20% كمية 50 قطعة أصفر أسود رمادي متوسط صغير كبير عرض 7 أيام';
    const result = validateVoiceRewrite(fields, text, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.invented).toContain('الرقم 7');
  });
  it('يسمح بـ 1 و2 نحوياً لأن «ثلاثة» في الأصل لا تغطيها', () => {
    const text = 'ب 5000 ريال فقط لقطعة 1 أو 2 خصم 20% كمية 50 قطعة أصفر أسود رمادي متوسط صغير كبير';
    expect(validateVoiceRewrite(fields, text, MARWAN_SENTENCE).ok).toBe(true);
  });
  it('يرفض لوناً مخترعاً', () => {
    const text = 'ب 5000 ريال خصم 20% كمية 50 قطعة أصفر أسود رمادي أحمر متوسط صغير كبير';
    const result = validateVoiceRewrite(fields, text, MARWAN_SENTENCE);
    expect(result.invented).toContain('اللون أحمر');
  });
  it('يفك المقاسات المدموجة بشرطة ولا يعتبرها اختلاقاً', () => {
    const sizesFields = parseVoiceTranscript('فستان السعر 3000 ريال المقاسات 24 و26 و28');
    const text = 'ب 3000 ريال فستان بمقاسات 24-26-28';
    expect(validateVoiceRewrite(sizesFields, text, 'فستان السعر 3000 ريال المقاسات 24 و26 و28').ok).toBe(true);
  });
  it('يسمح بالجمل التحفيزية المعتمدة ويرفض غيرها (قاعدة 03:42)', () => {
    const base = 'ب 5000 ريال فقط فستان بناتي جميل خصم 20% والكمية 50 قطعة بالوان الأصفر والأسود والرمادي والمقاسات متوسط وصغير وكبير';
    const allowed = validateVoiceRewrite(fields, `${base}\nالألوان محدودة، اطلبي الآن قبل ما يخلص لونك\nالتوصيل متوفر`, MARWAN_SENTENCE);
    expect(allowed.ok).toBe(true);
    const inventedLine = validateVoiceRewrite(fields, `${base}\nاطلبي الآن واحصلي على هدية مجانية`, MARWAN_SENTENCE);
    expect(inventedLine.ok).toBe(false);
    expect(inventedLine.invented).toContain('جملة تحفيزية غير معتمدة');
  });
  it('يتجاوز سطر الهاتف في فحص الجمل التحفيزية ويتركه لمدقق الأرقام', () => {
    const withPhone = 'ب 5000 ريال خصم 20% كمية 50 قطعة أصفر أسود رمادي متوسط صغير كبير\nللطلب وخدمة التوصيل: 770976559';
    const src = `${MARWAN_SENTENCE} ورقم التوصيل 770976559`;
    expect(validateVoiceRewrite(fields, withPhone, src).invented).not.toContain('جملة تحفيزية غير معتمدة');
    // هاتف لم يذكره مروان يرفضه مدقق الأرقام
    expect(validateVoiceRewrite(fields, withPhone, MARWAN_SENTENCE).invented).toContain('الرقم 770976559');
  });
});
