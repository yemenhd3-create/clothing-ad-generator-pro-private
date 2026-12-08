// قوالب النص التسويقي للنسخة الصوتية بقاعدة مروان المحدّثة (8 ديسمبر): النص يعكس
// ما يقوله حرفياً — كل حقيقة منطوقة (نوع، ألوان، كمية، سعر، خصم، مقاسات) تظهر كما
// هي وبأرقام دقيقة — وتُضاف إليها جمل تحفيزية مقنعة من قائمة معتمدة بلا أرقام
// (تعديل مروان 03:42: «الجمل التحفيزية هي ما يجعل النص أجمل»). الهاتف يُضاف من
// الملف المحفوظ فقط عبر appendVoiceStorePhone في العميل، لا من القالب ولا النموذج.
// زر «تغيير النص» يدور بين أربعة قوالب مختلفة الشكل بنفس الحقائق.
// كل قالب مكتوب بصياغة يفهمها parseVoiceTranscript حتى يُعاد البناء من النص
// بعد تعديل مروان له دون فقدان أي حقيقة.
// محلي 100% فوق أدوات shared/marketingText المجربة، بلا شبكة ولا مفاتيح.

import { cleanForWhatsApp, ensureAndroidSafeEmoji, normalizeMarketingCurrency } from './marketingText';
import type { VoiceAdFields } from './voiceFields';

export interface VoiceStoreInfo {
  storeName: string;
  deliveryPhone?: string;
  storePhone?: string;
}

/**
 * الجمل التحفيزية المعتمدة (قاعدة مروان 03:42): بلا أرقام وبلا ألوان وبلا ادعاءات
 * سعرية. القوالب تستخدمها، والنموذج يُوجَّه إليها، ومدقق الحقائق لا يقبل جملة
 * تحفيزية خارجها. منها جملة مروان نفسها: «الألوان محدودة، اطلبي الآن قبل ما يخلص لونك».
 */
export const VOICE_PERSUASIVE_LINES = [
  'الألوان محدودة، اطلبي الآن قبل ما يخلص لونك',
  'اطلبي الآن قبل ما يخلص لونك',
  'التوصيل متوفر',
  'اختاري لونها المفضل قبل النفاد',
  'القطع تخلص بسرعة، اطلبي الآن',
  'دلّعي بنتك بقطعة تستاهلها',
] as const;

/** يضيف سطر هاتف المتجر المحفوظ في نهاية النص مرة واحدة فقط، ولا شيء إن لم يحفظ رقماً. */
export function appendVoiceStorePhone(text: string, store: VoiceStoreInfo | null | undefined): string {
  const phone = clean(store?.deliveryPhone || store?.storePhone);
  if (!phone || text.includes(phone)) return text;
  return `${text}\n📞 للطلب وخدمة التوصيل: ${phone}`;
}

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

type VoiceAdParts = {
  price: string;
  oldPrice: string;
  discount: string;
  name: string;
  code: string;
  campaign: string;
  colors: string[];
  sizes: string[];
  quantity: string;
  age: string;
};

function partsOf(fields: VoiceAdFields): VoiceAdParts {
  const ageFrom = clean(fields.ageFrom);
  const ageTo = clean(fields.ageTo);
  return {
    price: clean(fields.price),
    oldPrice: clean(fields.oldPrice),
    discount: clean(fields.discount),
    name: clean(fields.productName),
    code: clean(fields.productCode),
    campaign: clean(fields.campaign),
    colors: fields.colors,
    sizes: fields.sizes,
    quantity: clean(fields.quantity),
    age: ageFrom && ageTo && ageFrom !== ageTo ? `من ${ageFrom} إلى ${ageTo} سنوات` : (ageFrom ? `${ageFrom} سنوات` : ''),
  };
}

function pricePhrase(parts: VoiceAdParts, currency: string): string {
  if (!parts.price) return '';
  return parts.oldPrice ? `ب ${parts.price} ${currency} فقط كان ~${parts.oldPrice}~` : `ب ${parts.price} ${currency} فقط`;
}

/** يبني نص الألوان بصيغة كلام طبيعية: «الأصفر والأسود» (بادئة ال التي يفهمها المحلل). */
function colorsSentence(colors: string[]): string {
  if (!colors.length) return '';
  return colors.map(c => (c.startsWith('ال') ? c : `ال${c}`)).join(' و');
}

const SEPARATOR = '━━━━━━━━━━';

/* القوالب الأربعة على هيكل المسار الأول والثاني الذي أعجب مروان (تعديل 04:07):
   خطّاف فيه اسم القطعة + فاصل + جملة وصف + أسطر الحقائق + جملتان تحفيزيتان،
   9-11 سطراً. كل سطر بصياغة يفهمها parseVoiceTranscript عند إعادة البناء. */

/** قالب ١: حماسي بخطّاف «عرض لا يفوت». */
function templatePriceFirst(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  lines.push(parts.name ? `🔥 *عرض لا يفوت: ${parts.name}*` : '🔥 *عرض لا يفوت*', SEPARATOR);
  lines.push('قطعة جميلة تليق ببناتك وبمناسباتهن');
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`*${price}*`);
  if (parts.discount) lines.push(`🎁 خصم ${parts.discount}%`);
  const colors = colorsSentence(parts.colors);
  if (colors) lines.push(`الألوان: ${colors}`);
  if (parts.sizes.length) lines.push(`المقاسات: ${parts.sizes.join(' و')}`);
  if (parts.quantity) lines.push(`الكمية: ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`العمر: ${parts.age}`);
  if (parts.code) lines.push(`كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  lines.push(`⏳ ${VOICE_PERSUASIVE_LINES[0]}`, `🚚 ${VOICE_PERSUASIVE_LINES[2]}`);
  return lines;
}

/** قالب ٢: هادئ بخطّاف «جمال يستاهل». */
function templateNameFirst(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  lines.push(parts.name ? `✨ *${parts.name}* ✨` : '✨ *قطعة مميزة* ✨', SEPARATOR);
  lines.push('جمال ورقة يستاهلها كل بيت');
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`السعر *${price}*`);
  if (parts.discount) lines.push(`خصم ${parts.discount}%`);
  const colors = colorsSentence(parts.colors);
  if (colors) lines.push(`الوانها ${colors}`);
  if (parts.sizes.length) lines.push(`مقاسات ${parts.sizes.join(' و')}`);
  if (parts.quantity) lines.push(`متوفر منها ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`العمر: ${parts.age}`);
  if (parts.code) lines.push(`كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  lines.push(`✨ ${VOICE_PERSUASIVE_LINES[3]}`, `🚚 ${VOICE_PERSUASIVE_LINES[2]}`);
  return lines;
}

/** قالب ٣: يبدأ بالخصم والتوفير. */
function templateChecklist(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  if (parts.discount) lines.push(`🎁 *خصم ${parts.discount}% حقيقي*`, SEPARATOR);
  else if (parts.name) lines.push(`🎁 *${parts.name}*`, SEPARATOR);
  if (parts.name) lines.push(`${parts.name} متوفر الآن`);
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`*${price}*`);
  const colors = colorsSentence(parts.colors);
  if (colors) lines.push(`الوان ${colors}`);
  if (parts.sizes.length) lines.push(`المقاسات ${parts.sizes.join(' و')}`);
  if (parts.quantity) lines.push(`الكمية ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`العمر: ${parts.age}`);
  if (parts.code) lines.push(`كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  lines.push(`⏳ ${VOICE_PERSUASIVE_LINES[4]}`, `🚚 ${VOICE_PERSUASIVE_LINES[2]}`);
  return lines;
}

/** قالب ٤: خفيف بخطّاف «لأميرتك الصغيرة». */
function templateHeadline(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  lines.push(parts.name ? `🎀 *لأميرتك الصغيرة: ${parts.name}*` : '🎀 *لأميرتك الصغيرة*', SEPARATOR);
  const price = pricePhrase(parts, currency);
  const priceBits = [price ? `*${price}*` : '', parts.discount ? `خصم ${parts.discount}%` : ''].filter(Boolean).join('، ');
  if (priceBits) lines.push(`🔥 ${priceBits}`);
  const colors = colorsSentence(parts.colors);
  if (colors) lines.push(`الوانها ${colors}`);
  if (parts.sizes.length) lines.push(`ومقاسات ${parts.sizes.join(' و')}`);
  if (parts.quantity) lines.push(`الكمية ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`العمر: ${parts.age}`);
  if (parts.code) lines.push(`كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  lines.push(`🎀 ${VOICE_PERSUASIVE_LINES[5]}`, `⏳ ${VOICE_PERSUASIVE_LINES[1]}`, `🚚 ${VOICE_PERSUASIVE_LINES[2]}`);
  return lines;
}

const TEMPLATES = [templatePriceFirst, templateNameFirst, templateChecklist, templateHeadline];

/** عدد القوالب المختلفة التي يدور بينها زر «تغيير النص». */
export const VOICE_MARKETING_VARIANTS = TEMPLATES.length;

/**
 * يبني النص التسويقي من حقول الصوت فقط. بيانات المتجر (store) تبقى للتوافق مع
 * الاستدعاءات الحالية لكنها لا تُضاف إلى النص: لم يذكرها مروان في تسجيله.
 * variant يختار القالب (يدور على الأربعة).
 */
export function buildVoiceMarketingText(fields: VoiceAdFields, store: VoiceStoreInfo, variant = 0): string {
  void store;
  const template = TEMPLATES[Math.abs(variant || 0) % TEMPLATES.length];
  const currency = normalizeMarketingCurrency('ريال');
  const lines = template(partsOf(fields), currency);
  return ensureAndroidSafeEmoji(cleanForWhatsApp(lines.join('\n')));
}
