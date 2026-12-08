// إعادة الصياغة التسويقية بالذكاء الاصطناعي لمسار الصوت (طلب مروان، 8 ديسمبر):
// التطبيق يستخرج المواصفات من كلامه ثم يعيد صياغتها في نص تسويقي جميل ومقنع
// بأي أسلوب، مع بقاء كل مواصفة ذكرها صحيحة (نوع، سعر، خصم، ألوان، مقاسات، كمية)
// وبلا اختلاق (لا هاتف، لا ادعاءات، لا أرقام جديدة). المدقق هنا هو البوابة:
// أي نص يسقط حقيقة أو يخترع رقماً أو لوناً يُرفض ويُستبدل بالقالب المحلي.
// محلي بالكامل وقابل للاختبار، بلا شبكة.

import {
  colorWord,
  extractAmounts,
  namedSizeWord,
  normalizeArabicWords,
  voiceTokens,
  type VoiceAdFields,
} from './voiceFields';
import { VOICE_PERSUASIVE_LINES } from './voiceMarketing';

export const VOICE_REWRITE_MAX_OUTPUT_CHARS = 800;

/** أساليب الصياغة التي يدور بينها زر «تغيير النص». */
export const VOICE_REWRITE_STYLES = [
  'حماسي وقصير يبدأ بجملة تبرز السعر',
  'هادئ وراقٍ يبدأ باسم القطعة ووصفها الجميل',
  'يبرز الخصم وقيمة التوفير بوضوح',
  'خفيف ولطيف بأسطر قصيرة جداً',
] as const;

export const VOICE_REWRITE_SYSTEM_PROMPT =
  'أنت كاتب إعلانات ملابس يمني محترف. تكتب نصاً إعلانياً قصيراً جميلاً ومقنعاً بجمل متصلة سلسة (لا قوائم مواصفات) بالعربية البسيطة المفهومة في اليمن، بلا لهجة مصرية. تلتزم بالمواصفات المعطاة فقط ولا تخترع أي معلومة مهما بدت منطقية.';

/** علامات فصل إجابة النموذج: تصحيح إملاء الكلام ثم النص الإعلاني، في استدعاء واحد. */
export const VOICE_REWRITE_CORRECTED_MARKER = '===التصحيح===';
export const VOICE_REWRITE_AD_MARKER = '===الإعلان===';

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/** ملخص المواصفات المستخرجة من كلام مروان، وهو المرجع الوحيد المسموح للنموذج. */
export function voiceRewriteFactsBlock(fields: VoiceAdFields): string {
  const lines: string[] = [];
  if (clean(fields.productName)) lines.push(`النوع: ${clean(fields.productName)}`);
  if (clean(fields.price)) lines.push(`السعر: ${clean(fields.price)} ريال`);
  if (clean(fields.oldPrice)) lines.push(`السعر قبل التخفيض: ${clean(fields.oldPrice)} ريال`);
  if (clean(fields.discount)) lines.push(`الخصم: ${clean(fields.discount)}%`);
  if (fields.colors.length) lines.push(`الألوان: ${fields.colors.join('، ')}`);
  if (fields.sizes.length) lines.push(`المقاسات: ${fields.sizes.join('، ')}`);
  if (clean(fields.quantity)) lines.push(`الكمية: ${clean(fields.quantity)} قطعة`);
  const ageFrom = clean(fields.ageFrom);
  const ageTo = clean(fields.ageTo);
  if (ageFrom && ageTo && ageFrom !== ageTo) lines.push(`العمر: من ${ageFrom} إلى ${ageTo} سنوات`);
  else if (ageFrom) lines.push(`العمر: ${ageFrom} سنوات`);
  if (clean(fields.productCode)) lines.push(`كود القطعة: ${clean(fields.productCode)}`);
  if (clean(fields.campaign)) lines.push(`الحملة: ${clean(fields.campaign)}`);
  return lines.join('\n');
}

/** يبني موجه المستخدم الصارم للنموذج النصي: تصحيح إملاء أولاً ثم صياغة إعلانية، في استدعاء واحد. */
export function buildVoiceRewriteUserPrompt(fields: VoiceAdFields, styleIndex: number, sourceText: string): string {
  const style = VOICE_REWRITE_STYLES[Math.abs(styleIndex || 0) % VOICE_REWRITE_STYLES.length];
  const persuasiveList = VOICE_PERSUASIVE_LINES.map(line => `- ${line}`).join('\n');
  return `نفّذ خطوتين بالترتيب ثم اكتب الناتج بالشكل المطلوب في الأسفل.

الخطوة الأولى - تصحيح الإملاء:
صحّح أخطاء الإملاء فقط في نص الكلام الأصلي أدناه. أبقِ كل الأرقام والألوان والمقاسات والأسماء كما سُمعت تماماً بلا تغيير ولا إضافة ولا حذف. إن كان النص سليماً فأعده كما هو.

نص الكلام الأصلي:
${sourceText.trim()}

الخطوة الثانية - الصياغة الإعلانية:
أعد كتابة مواصفات المنتج في نص إعلاني قصير وجميل ومشوق ومقنع.

الأسلوب المطلوب: ${style}.

المواصفات (هي المرجع الوحيد، استخدمها كلها ولا تضف إليها شيئاً):
${voiceRewriteFactsBlock(fields)}

القواعد الصارمة:
- اكتب جملاً تسويقية متصلة وسلسة تُنسج فيها المواصفات، ولا تكتب قائمة أسطر لكل مواصفة (ممنوع سطر «الألوان: ...» أو سطر «المقاسات: ...» بصيغة قائمة).
- كل الأرقام بالأرقام الإنجليزية (0-9) وكما هي تماماً بلا تغيير ولا تقريب.
- أدرج كل مواصفة موجودة أعلاه: النوع والسعر والخصم والألوان والمقاسات والكمية.
- ممنوع اختراع أي رقم أو سعر أو لون أو مقاس أو كمية، وممنوع كتابة أي رقم هاتف أو وسيلة تواصل.
- اختم بجملة أو جملتين تحفيزيتين من هذه القائمة فقط، كما هي وفي أسطر مستقلة وبلا أرقام فيها:
${persuasiveList}
- النص الإعلاني قصير (حتى 60 كلمة) ومرتب، ويجوز إيموجي بسيط باعتدال.
- أبرز السعر في البداية أو بشكل واضح.

شكل الإجابة (التزم به حرفياً بلا أي سطر قبله أو بعده):
${VOICE_REWRITE_CORRECTED_MARKER}
نص الكلام بعد تصحيح الإملاء
${VOICE_REWRITE_AD_MARKER}
النص الإعلاني فقط بلا مقدمة ولا شرح ولا رموز تنسيق مثل النجوم`;
}

export interface VoiceRewriteParsedResponse {
  /** نص الكلام بعد تصحيح الإملاء، أو undefined إن لم يلتزم النموذج بالشكل. */
  corrected?: string;
  /** النص الإعلاني. */
  marketing: string;
}

/** يفك إجابة النموذج إلى تصحيح + إعلان؛ عند غياب العلامات يُعامل كله كنص إعلاني. */
export function parseVoiceRewriteResponse(raw: string): VoiceRewriteParsedResponse {
  const adIndex = raw.indexOf(VOICE_REWRITE_AD_MARKER);
  if (adIndex === -1) return { marketing: raw.trim() };
  const marketing = raw.slice(adIndex + VOICE_REWRITE_AD_MARKER.length).trim();
  const correctedIndex = raw.indexOf(VOICE_REWRITE_CORRECTED_MARKER);
  const corrected = correctedIndex === -1
    ? undefined
    : raw.slice(correctedIndex + VOICE_REWRITE_CORRECTED_MARKER.length, adIndex).trim();
  return { corrected: corrected || undefined, marketing };
}

export interface VoiceRewriteValidation {
  ok: boolean;
  /** حقائق من كلام مروان غابت عن النص. */
  missing: string[];
  /** أرقام أو ألوان في النص لم يذكرها مروان. */
  invented: string[];
}

const SIZE_LETTER_TOKEN = /^(xs|s|m|l|xl|xxl|xxxl|2xl|3xl|4xl)$/i;

/** كلمات تدل على جملة تحفيزية/حث على الطلب داخل الناتج. */
const CTA_MARKERS = ['اطلب', 'الان', 'محدود', 'توصيل', 'النفاد', 'تخلص', 'استعجل', 'قبل ما'];
const NORMALIZED_PERSUASIVE = VOICE_PERSUASIVE_LINES.map(line => normalizeArabicWords(line));

/**
 * قاعدة مروان (03:42): الجمل التحفيزية مسموحة لكن من قائمة معتمدة فقط وبلا أرقام.
 * أي سطر فيه كلمة حث يجب أن يحوي جملة من القائمة المعتمدة كما هي، وإلا يُرفض.
 * الأسطر المحتوية أرقاماً طويلة (هاتف مثلاً) يحكمها مدقق الأرقام وحده.
 */
function checkPersuasiveLines(output: string): boolean {
  for (const rawLine of output.split('\n')) {
    const normalized = normalizeArabicWords(rawLine);
    if (!normalized || /[0-9]{5,}/.test(normalized)) continue;
    const tokens = normalized.split(' ');
    const hasCta = tokens.some(token => CTA_MARKERS.some(marker => token.startsWith(marker) || token === marker));
    if (!hasCta) continue;
    if (!NORMALIZED_PERSUASIVE.some(allowed => normalized.includes(allowed))) return false;
  }
  return true;
}

/**
 * يتحقق أن النص المعاد صياغته يحوي كل رقم ولون ومقاس ذكره مروان،
 * وأنه لم يخترع أي رقم أو لون جديد. الأرقام المسموح بها: أرقام النص الأصلي
 * (مثل «ثلاثة» ألوان) إضافة إلى 1 و2 للاستخدام النحوي.
 */
export function validateVoiceRewrite(fields: VoiceAdFields, output: string, sourceText: string): VoiceRewriteValidation {
  const missing: string[] = [];
  const invented: string[] = [];
  const trimmed = output.trim();
  if (!trimmed || trimmed.length > VOICE_REWRITE_MAX_OUTPUT_CHARS) {
    return { ok: false, missing: ['النص فارغ أو أطول من الحد'], invented };
  }
  if (!checkPersuasiveLines(trimmed)) {
    invented.push('جملة تحفيزية غير معتمدة');
  }

  // فك المقاسات المدموجة بشرطة («24-26-28») حتى تُقرأ أرقاماً منفصلة.
  const readable = trimmed.replace(/([0-9])-([0-9])/g, '$1 $2');
  const outAmounts = new Set(extractAmounts(readable).map(hit => hit.value));
  const outTokens = voiceTokens(readable);

  const requireNumber = (label: string, value: string) => {
    const n = parseInt(value, 10);
    if (!Number.isNaN(n) && !outAmounts.has(n)) missing.push(label);
  };
  if (clean(fields.price)) requireNumber('السعر', fields.price);
  if (clean(fields.oldPrice)) requireNumber('السعر القديم', fields.oldPrice);
  if (clean(fields.discount)) requireNumber('الخصم', fields.discount);
  if (clean(fields.quantity)) requireNumber('الكمية', fields.quantity);
  if (clean(fields.ageFrom)) requireNumber('العمر', fields.ageFrom);
  if (clean(fields.ageTo) && fields.ageTo !== fields.ageFrom) requireNumber('العمر', fields.ageTo);

  for (const size of fields.sizes) {
    if (/^[0-9]+$/.test(size)) {
      if (!outAmounts.has(parseInt(size, 10))) missing.push(`المقاس ${size}`);
    } else if (SIZE_LETTER_TOKEN.test(size)) {
      if (!outTokens.some(token => token.toUpperCase() === size.toUpperCase())) missing.push(`المقاس ${size}`);
    } else if (!outTokens.some(token => namedSizeWord(token) === size)) {
      missing.push(`المقاس ${size}`);
    }
  }

  const outputColors = new Set<string>();
  for (const token of outTokens) {
    const color = colorWord(token);
    if (color) outputColors.add(color);
  }
  for (const color of fields.colors) {
    if (!outputColors.has(color)) missing.push(`اللون ${color}`);
  }
  for (const color of Array.from(outputColors)) {
    if (!fields.colors.includes(color)) invented.push(`اللون ${color}`);
  }

  const allowedAmounts = new Set(extractAmounts(sourceText).map(hit => hit.value));
  allowedAmounts.add(1);
  allowedAmounts.add(2);
  for (const value of Array.from(outAmounts)) {
    if (!allowedAmounts.has(value)) invented.push(`الرقم ${value}`);
  }

  return { ok: missing.length === 0 && invented.length === 0, missing, invented };
}
