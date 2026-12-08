// قوالب النص التسويقي للنسخة الصوتية بقاعدة مروان (8 ديسمبر): النص يعكس ما يقوله
// حرفياً — كل حقيقة منطوقة (نوع، ألوان، كمية، سعر، خصم، مقاسات) تظهر كما هي
// وبأرقام دقيقة، والمولّد ينسّق فقط. لا إضافة: بلا هاتف وبلا إلحاح لم يُقلا.
// زر «تغيير النص» يدور بين أربعة قوالب مختلفة الشكل تماماً بنفس الحقائق.
// كل قالب مكتوب بصياغة يفهمها parseVoiceTranscript حتى يُعاد البناء من النص
// بعد تعديل مروان له دون فقدان أي حقيقة.
// محلي 100% فوق أدوات shared/marketingText المجربة، بلا شبكة ولا مفاتيح.

import { cleanForWhatsApp, ensureAndroidSafeEmoji, normalizeMarketingCurrency } from './marketingText';
import { VOICE_COLOR_EMOJI, type VoiceAdFields } from './voiceFields';

export interface VoiceStoreInfo {
  storeName: string;
  deliveryPhone?: string;
  storePhone?: string;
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

function colorEmojis(colors: string[]): string {
  return colors.map(color => `${VOICE_COLOR_EMOJI[color] ?? '✨'} ${color}`).join('\n');
}

/** قالب ١: السعر أولاً على نموذج مروان، والألوان كل لون بسطر. */
function templatePriceFirst(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`🔥 *${price}*`);
  if (parts.discount) lines.push(`🎁 *خصم ${parts.discount}%*`);
  if (parts.name) lines.push(`✨ *${parts.name}* ✨`);
  if (parts.code) lines.push(`🏷 كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  if (parts.colors.length) lines.push('*الألوان:*', colorEmojis(parts.colors));
  if (parts.sizes.length) lines.push(`*المقاسات:* ${parts.sizes.join(' - ')}`);
  if (parts.quantity) lines.push(`📦 *الكمية:* ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`*العمر:* ${parts.age}`);
  return lines;
}

/** قالب ٢: القطعة أولاً وسطور مدمجة قصيرة. */
function templateNameFirst(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  if (parts.name) lines.push(`✨ *${parts.name}* ✨`);
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`💰 *${price}*`);
  if (parts.discount) lines.push(`🎁 خصم ${parts.discount}%`);
  if (parts.code) lines.push(`🏷 كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  if (parts.colors.length) lines.push(`🎀 الألوان: ${parts.colors.join('، ')}`);
  if (parts.sizes.length) lines.push(`⭐ المقاسات: ${parts.sizes.join(' - ')}`);
  if (parts.quantity) lines.push(`📦 الكمية: ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`*العمر:* ${parts.age}`);
  return lines;
}

/** قالب ٣: قائمة مزايا بعلامات صح. */
function templateChecklist(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  if (parts.name) lines.push(`🛍 *${parts.name}*`);
  if (parts.price) lines.push(`✅ السعر: ${parts.price} ${currency} فقط${parts.oldPrice ? ` (كان ~${parts.oldPrice}~)` : ''}`);
  if (parts.discount) lines.push(`✅ خصم ${parts.discount}%`);
  if (parts.code) lines.push(`🏷 كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  if (parts.colors.length) lines.push(`✅ الألوان: ${parts.colors.join(' - ')}`);
  if (parts.sizes.length) lines.push(`✅ المقاسات: ${parts.sizes.join(' - ')}`);
  if (parts.quantity) lines.push(`✅ الكمية: ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`✅ العمر: ${parts.age}`);
  return lines;
}

/** قالب ٤: عنوان احتفالي بفاصل، والألوان في سطر واحد بإيموجيها. */
function templateHeadline(parts: VoiceAdParts, currency: string): string[] {
  const lines: string[] = [];
  if (parts.name) lines.push(`🎉 *${parts.name}* 🎉`, '━━━━━━━━━━');
  const price = pricePhrase(parts, currency);
  if (price) lines.push(`🔥 *${price}*`);
  if (parts.discount) lines.push(`🎁 خصم ${parts.discount}%`);
  if (parts.code) lines.push(`🏷 كود القطعة: ${parts.code}`);
  if (parts.campaign) lines.push(`🎊 ${parts.campaign}`);
  if (parts.colors.length) lines.push(parts.colors.map(color => `${VOICE_COLOR_EMOJI[color] ?? '✨'} ${color}`).join(' | '));
  if (parts.sizes.length) lines.push(`🌟 المقاسات: ${parts.sizes.join(' - ')}`);
  if (parts.quantity) lines.push(`📦 الكمية: ${parts.quantity} قطعة`);
  if (parts.age) lines.push(`*العمر:* ${parts.age}`);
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
