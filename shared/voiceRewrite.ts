// إعادة الصياغة التسويقية بالذكاء الاصطناعي لمسار الصوت (طلب مروان، 8 ديسمبر).
// تحديث 04:07: النظام والموجه مبنيان على نفس تعليمات المسار الأول والثاني
// (buildWhatsAppSystemPrompt/buildWhatsAppUserPrompt في shared/marketingText)
// التي أعجبت مروان جودتها، مع قواعد صوتية إضافية: 9-11 سطراً، اسم القطعة في
// الخطّاف لا يُسقط، الجمل التحفيزية من قائمة معتمدة، ومدقق الحقائق هو البوابة:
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
import {
  buildWhatsAppSystemPrompt,
  buildWhatsAppUserPrompt,
  DEFAULT_MARKETING_TEXT_PREFERENCES,
} from './marketingText';
import type { AdDetails, MarketingTextPreferences } from './types';

export const VOICE_REWRITE_MAX_OUTPUT_CHARS = 800;
export const VOICE_REWRITE_MIN_LINES = 9;
export const VOICE_REWRITE_MAX_LINES = 11;

/** علامات فصل إجابة النموذج: تصحيح إملاء الكلام ثم النص الإعلاني، في استدعاء واحد. */
export const VOICE_REWRITE_CORRECTED_MARKER = '===التصحيح===';
export const VOICE_REWRITE_AD_MARKER = '===الإعلان===';

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/** تفضيلات مسار الصوت: نفس تفضيلات المسارين الافتراضية بطول طويل يقارب 9-11 سطراً. */
export const VOICE_REWRITE_PREFERENCES: MarketingTextPreferences = {
  ...DEFAULT_MARKETING_TEXT_PREFERENCES,
  length: 'long',
};

const PERSUASIVE_BLOCK = VOICE_PERSUASIVE_LINES.map(line => `«${line}»`).join('، ');

/** نفس تعليمات المسار الأول والثاني بالضبط، زائد قواعد مسار الصوت الصارمة. */
export const VOICE_REWRITE_SYSTEM_PROMPT = `${buildWhatsAppSystemPrompt(VOICE_REWRITE_PREFERENCES)}

قواعد إضافية صارمة لمسار الإعلان الصوتي (أولوية قصوى على أي كتلة سابقة):
أ. الطول النهائي من ${VOICE_REWRITE_MIN_LINES} إلى ${VOICE_REWRITE_MAX_LINES} أسطر غير فارغة، لا أقل ولا أكثر.
ب. اسم القطعة يظهر في سطر الخطّاف كما أُعطي حرفياً ولا يُسقط ولا يُلخّص أبداً.
ج. المواصفات المعطاة هي المرجع الوحيد: كل رقم وسعر وخصم ولون ومقاس وكمية يظهر كما هو تماماً بلا تغيير ولا تقريب، وممنوع اختراع أي رقم أو لون أو مقاس أو كمية جديدة مهما بدت منطقية.
د. جمل الحث والتحفيز ودعوة الطلب تُنتقى من هذه القائمة فقط، تُكتب كما هي وبلا أي رقم فيها: ${PERSUASIVE_BLOCK}.`;

/** يحوّل حقول الصوت إلى بيانات إعلان بنفس شكل المسار الثاني. */
export function voiceFieldsToAdDetails(fields: VoiceAdFields): AdDetails {
  const features: string[] = [];
  if (fields.sizes.length) features.push(`المقاسات: ${fields.sizes.join('، ')}`);
  if (clean(fields.discount)) features.push(`خصم ${clean(fields.discount)}%`);
  if (clean(fields.oldPrice)) features.push(`السعر قبل التخفيض: ${clean(fields.oldPrice)} ريال`);
  const ageFrom = clean(fields.ageFrom);
  const ageTo = clean(fields.ageTo);
  if (ageFrom && ageTo && ageFrom !== ageTo) features.push(`العمر: من ${ageFrom} إلى ${ageTo} سنوات`);
  else if (ageFrom) features.push(`العمر: ${ageFrom} سنوات`);
  if (clean(fields.productCode)) features.push(`كود القطعة: ${clean(fields.productCode)}`);
  if (clean(fields.campaign)) features.push(clean(fields.campaign));
  return {
    productName: clean(fields.productName) || 'قطعة مميزة',
    headline: '',
    // الخصم لا يُمرر في حقله حتى لا يحسب المسار سعراً قديماً لم يقله مروان؛ يظهر في المزايا نصاً.
    discount: '',
    quantity: clean(fields.quantity),
    colors: fields.colors,
    price: clean(fields.price),
    currency: 'ريال',
    features,
    storeName: '',
    storePhone: '',
    marketingText: '',
  };
}

/** يبني موجه المستخدم: تصحيح إملاء أولاً ثم نفس موجه المسار الثاني ببيانات الصوت. */
export function buildVoiceRewriteUserPrompt(fields: VoiceAdFields, styleIndex: number, sourceText: string): string {
  const detailsJson = buildWhatsAppUserPrompt(voiceFieldsToAdDetails(fields), VOICE_REWRITE_PREFERENCES, styleIndex);
  return `نفّذ خطوتين بالترتيب ثم اكتب الناتج بالشكل المطلوب في الأسفل.

الخطوة الأولى - تصحيح الإملاء:
صحّح أخطاء الإملاء فقط في نص الكلام الأصلي أدناه. أبقِ كل الأرقام والألوان والمقاسات والأسماء كما سُمعت تماماً بلا تغيير ولا إضافة ولا حذف. إن كان النص سليماً فأعده كما هو.

نص الكلام الأصلي:
${sourceText.trim()}

الخطوة الثانية - الصياغة الإعلانية:
اكتب النص الإعلاني من بيانات الطلب التالية (نفس بيانات المسار الثاني) مع الالتزام الكامل بقواعد النظام، وخصوصاً قواعد مسار الصوت: 9-11 سطراً، اسم القطعة في الخطّاف، والجمل التحفيزية من القائمة المعتمدة فقط.

بيانات الطلب:
${detailsJson}

شكل الإجابة (التزم به حرفياً بلا أي سطر قبله أو بعده):
${VOICE_REWRITE_CORRECTED_MARKER}
نص الكلام بعد تصحيح الإملاء
${VOICE_REWRITE_AD_MARKER}
النص الإعلاني فقط بلا مقدمة ولا شرح`;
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
  /** أرقام أو ألوان أو جمل في النص لم يذكرها مروان. */
  invented: string[];
}

const SIZE_LETTER_TOKEN = /^(xs|s|m|l|xl|xxl|xxxl|2xl|3xl|4xl)$/i;

/** كلمات تدل على جملة تحفيزية/حث أو ادعاء توصيل داخل الناتج («الآن» وحدها ظرف زمن محايد فلا تُفحص). */
const CTA_MARKERS = ['اطلب', 'محدود', 'توصيل', 'النفاد', 'تخلص', 'استعجل', 'قبل ما'];
const NORMALIZED_PERSUASIVE = VOICE_PERSUASIVE_LINES.map(line => normalizeArabicWords(line));

/**
 * قاعدة مروان (03:42): الجمل التحفيزية مسموحة لكن من القائمة المعتمدة فقط وبلا أرقام.
 * أي سطر فيه كلمة حث يجب أن يحوي جملة من القائمة كما هي، وإلا يُرفض.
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

export interface VoiceRewriteValidateOptions {
  /** لتدقيق تصحيح الإملاء (كلام مروان نفسه): بلا شرط عدد الأسطر ولا اسم القطعة في خطّاف. */
  forTranscript?: boolean;
}

/**
 * يتحقق أن النص المعاد صياغته يحوي كل رقم ولون ومقاس ذكره مروان واسم القطعة،
 * وأنه لم يخترع أي رقم أو لون أو جملة تحفيزية خارج القائمة، وأن طوله 9-11 سطراً.
 */
export function validateVoiceRewrite(
  fields: VoiceAdFields,
  output: string,
  sourceText: string,
  options: VoiceRewriteValidateOptions = {},
): VoiceRewriteValidation {
  const missing: string[] = [];
  const invented: string[] = [];
  const trimmed = output.trim();
  if (!trimmed || trimmed.length > VOICE_REWRITE_MAX_OUTPUT_CHARS) {
    return { ok: false, missing: ['النص فارغ أو أطول من الحد'], invented };
  }
  if (!checkPersuasiveLines(trimmed)) {
    invented.push('جملة تحفيزية غير معتمدة');
  }

  if (!options.forTranscript) {
    const lineCount = trimmed.split('\n').map(line => line.trim()).filter(Boolean).length;
    if (lineCount < VOICE_REWRITE_MIN_LINES || lineCount > VOICE_REWRITE_MAX_LINES) {
      missing.push(`عدد الأسطر ${lineCount} خارج ${VOICE_REWRITE_MIN_LINES}-${VOICE_REWRITE_MAX_LINES}`);
    }
    // اسم القطعة لا يُسقط: الكلمة النوعية الأولى (فستان، طقم…) يجب أن تظهر.
    const garment = normalizeArabicWords(clean(fields.productName)).split(' ')[0] ?? '';
    if (garment && !normalizeArabicWords(trimmed).split(' ').includes(garment)) {
      missing.push('اسم القطعة');
    }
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
