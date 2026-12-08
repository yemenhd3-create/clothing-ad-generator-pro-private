import { describe, expect, it } from 'vitest';
import { parseVoiceTranscript } from '@shared/voiceFields';
import {
  buildVoiceRewriteUserPrompt,
  parseVoiceRewriteResponse,
  validateVoiceRewrite,
  voiceFieldsToAdDetails,
  VOICE_REWRITE_AD_MARKER,
  VOICE_REWRITE_CORRECTED_MARKER,
  VOICE_REWRITE_SYSTEM_PROMPT,
} from '@shared/voiceRewrite';

const MARWAN_SENTENCE = 'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير';
const fields = parseVoiceTranscript(MARWAN_SENTENCE);

/** نص كامل المواصفات بعشرة أسطر على نمط المسارين (خطّاف وفاصل وحقائق وتحفيز). */
const VALID_AD = [
  '🔥 *عرض لا يفوت: فستان بناتي جميل جدا*',
  '━━━━━━━━━━',
  'قطعة جميلة تليق ببناتك وبمناسباتهن',
  '*ب 5000 ريال فقط*',
  '🎁 خصم 20%',
  'الألوان: الأصفر والأسود والرمادي',
  'المقاسات: متوسط وصغير وكبير',
  'الكمية: 50 قطعة',
  '⏳ الألوان محدودة، اطلبي الآن قبل ما يخلص لونك',
  '🚚 التوصيل متوفر',
].join('\n');

describe('voiceRewrite prompt — نفس تعليمات المسارين', () => {
  it('النظام مبني على تعليمات واتساب للمسارين مع قواعد الصوت الإضافية', () => {
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('كاتب محتوى تسويقي');
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('قاعدة العملة الصارمة');
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('9 إلى 11');
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('اسم القطعة يظهر في سطر الخطّاف');
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('الألوان محدودة، اطلبي الآن قبل ما يخلص لونك');
    expect(VOICE_REWRITE_SYSTEM_PROMPT).toContain('التوصيل متوفر');
  });

  it('موجه المستخدم يحوي خطوة تصحيح الإملاء والنص الأصلي وبيانات الطلب بصيغة المسار الثاني', () => {
    const prompt = buildVoiceRewriteUserPrompt(fields, 0, MARWAN_SENTENCE);
    expect(prompt).toContain('تصحيح الإملاء');
    expect(prompt).toContain(MARWAN_SENTENCE);
    expect(prompt).toContain(VOICE_REWRITE_CORRECTED_MARKER);
    expect(prompt).toContain(VOICE_REWRITE_AD_MARKER);
    expect(prompt).toContain('"price":"5000"');
    expect(prompt).toContain('"item":"فستان بناتي جميل جدا"');
    expect(prompt).toContain('"variantSeed":0');
  });

  it('variantSeed يتغير مع styleIndex فيتنوع الخطّاف مثل المسارين', () => {
    expect(buildVoiceRewriteUserPrompt(fields, 3, MARWAN_SENTENCE)).toContain('"variantSeed":3');
    expect(buildVoiceRewriteUserPrompt(fields, 1, MARWAN_SENTENCE)).toContain('"variantSeed":1');
  });

  it('لا يمرر الخصم في حقله حتى لا يُحسب سعر قديم لم يقله مروان', () => {
    const details = voiceFieldsToAdDetails(fields);
    expect(details.discount).toBe('');
    expect(details.features).toContain('خصم 20%');
    expect(details.features).toContain('المقاسات: متوسط، صغير، كبير');
    const prompt = buildVoiceRewriteUserPrompt(fields, 0, MARWAN_SENTENCE);
    expect(prompt).not.toContain('6250');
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
  it('يقبل نصاً كاملاً بعشرة أسطر فيه كل الحقائق وجمل التحفيز المعتمدة', () => {
    const result = validateVoiceRewrite(fields, VALID_AD, MARWAN_SENTENCE);
    expect(result).toEqual({ ok: true, missing: [], invented: [] });
  });

  it('يرفض نصاً أسقط السعر أو المقاس', () => {
    const withoutPrice = VALID_AD.split('\n').filter(line => !line.includes('5000')).join('\n');
    const result = validateVoiceRewrite(fields, withoutPrice, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.missing).toContain('السعر');
  });

  it('يرفض رقماً مخترعاً لم يقله مروان', () => {
    const withInvented = VALID_AD + '\nعرض 7 أيام';
    const result = validateVoiceRewrite(fields, withInvented, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.invented).toContain('الرقم 7');
  });

  it('يرفض لوناً مخترعاً', () => {
    const withColor = VALID_AD.replace('والرمادي', 'والرمادي والأحمر');
    const result = validateVoiceRewrite(fields, withColor, MARWAN_SENTENCE);
    expect(result.invented).toContain('اللون أحمر');
  });

  it('يرفض نصاً خارج حدود 9-11 سطراً', () => {
    const short = 'ب 5000 ريال فقط\nخصم 20%\nكمية 50\nأصفر أسود رمادي\nمتوسط صغير كبير';
    const result = validateVoiceRewrite(fields, short, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.missing.some(m => m.includes('خارج 9-11'))).toBe(true);
  });

  it('يرفض نصاً أسقط اسم القطعة (شكوى مروان 04:07)', () => {
    const noGarment = VALID_AD.replace('فستان بناتي جميل جدا', 'قطعة مميزة');
    const result = validateVoiceRewrite(fields, noGarment, MARWAN_SENTENCE);
    expect(result.ok).toBe(false);
    expect(result.missing).toContain('اسم القطعة');
  });

  it('يسمح بـ 1 و2 نحوياً', () => {
    const withOneTwo = VALID_AD.replace('قطعة جميلة تليق ببناتك وبمناسباتهن', 'اختاري قطعة 1 أو 2 تليق ببناتك');
    expect(validateVoiceRewrite(fields, withOneTwo, MARWAN_SENTENCE).ok).toBe(true);
  });

  it('يفك المقاسات المدموجة بشرطة ولا يعتبرها اختلاقاً', () => {
    const src = 'فستان السعر 3000 ريال المقاسات 24 و26 و28';
    const sizesFields = parseVoiceTranscript(src);
    const text = [
      '🔥 *عرض لا يفوت: فستان*',
      '━━━━━━━━━━',
      'قطعة جميلة تستاهل التجربة',
      '*ب 3000 ريال فقط*',
      'المقاسات: 24-26-28',
      'الوانها متنوعة على ذوقك',
      'قطعة تليق بكل مناسبة',
      '⏳ اطلبي الآن قبل ما يخلص لونك',
      '🚚 التوصيل متوفر',
    ].join('\n');
    expect(validateVoiceRewrite(sizesFields, text, src).ok).toBe(true);
  });

  it('يسمح بالجمل التحفيزية المعتمدة ويرفض غيرها (قاعدة 03:42)', () => {
    const inventedLine = validateVoiceRewrite(fields, VALID_AD + '\nاطلبي الآن واحصلي على هدية مجانية', MARWAN_SENTENCE);
    expect(inventedLine.ok).toBe(false);
    expect(inventedLine.invented).toContain('جملة تحفيزية غير معتمدة');
  });

  it('يتجاوز سطر الهاتف في فحص الجمل التحفيزية ويتركه لمدقق الأرقام', () => {
    const withPhone = VALID_AD + '\nللطلب وخدمة التوصيل: 770976559';
    const src = `${MARWAN_SENTENCE} ورقم التوصيل 770976559`;
    expect(validateVoiceRewrite(fields, withPhone, src).invented).not.toContain('جملة تحفيزية غير معتمدة');
    // هاتف لم يذكره مروان يرفضه مدقق الأرقام
    expect(validateVoiceRewrite(fields, withPhone, MARWAN_SENTENCE).invented).toContain('الرقم 770976559');
  });

  it('تدقيق تصحيح الإملاء (forTranscript) بلا شرط عدد الأسطر ولا الخطّاف', () => {
    const corrected = MARWAN_SENTENCE.replace('الوان', 'ألوان');
    expect(validateVoiceRewrite(fields, corrected, MARWAN_SENTENCE, { forTranscript: true }).ok).toBe(true);
  });
});
