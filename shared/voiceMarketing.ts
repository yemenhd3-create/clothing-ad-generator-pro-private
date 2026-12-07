// قالب النص التسويقي للنسخة الصوتية، مطابق لبنية نموذج مروان (E193):
// السعر أولاً، ثم اسم القطعة بخط عريض مع إيموجي، الألوان كل لون بإيموجي،
// المقاسات، العمر، ختام بالإلحاح، ثم سطر التوصيل برقم المتجر المحفوظ.
// محلي 100% فوق أدوات shared/marketingText المجربة، بلا شبكة ولا مفاتيح.

import { cleanForWhatsApp, ensureAndroidSafeEmoji, normalizeMarketingCurrency } from './marketingText';
import { VOICE_COLOR_EMOJI, type VoiceAdFields } from './voiceFields';

export interface VoiceStoreInfo {
  storeName: string;
  deliveryPhone?: string;
  storePhone?: string;
}

/** افتتاحيات تدور مع رقم النسخة، كلها من القائمة البيضاء الآمنة لأندرويد. */
const HOOKS = ['🔥', '✨', '🎉'];

/** صيغ الإلحاح الختامية تدور مع رقم النسخة؛ الأولى هي عبارة مروان نفسها. */
const URGENCIES = [
  '⚡ الألوان محدودة… اطلبي الآن قبل ما يخلص لونك',
  '⚡ الكمية محدودة… لا تفوّتي الفرصة',
  '🛍 اطلبي الآن قبل انتهاء العرض',
];

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * يبني النص التسويقي من حقول الصوت وبيانات المتجر.
 * variant يغيّر الافتتاحية وصيغة الإلحاح (زر «تغيير النص التسويقي»).
 */
export function buildVoiceMarketingText(fields: VoiceAdFields, store: VoiceStoreInfo, variant = 0): string {
  const index = Math.abs(variant || 0);
  const hook = HOOKS[index % HOOKS.length];
  const urgency = URGENCIES[index % URGENCIES.length];
  const currency = normalizeMarketingCurrency('ريال');

  const lines: string[] = [];

  const price = clean(fields.price);
  const oldPrice = clean(fields.oldPrice);
  if (price) {
    lines.push(oldPrice
      ? `${hook} *ب ${price} ${currency} فقط* بدلاً من ~${oldPrice}~`
      : `${hook} *ب ${price} ${currency} فقط*`);
  } else if (clean(fields.discount)) {
    lines.push(`${hook} *خصم ${clean(fields.discount)}%*`);
  }

  const name = clean(fields.productName);
  if (name) lines.push(`✨ *${name}* ✨`);

  if (clean(fields.productCode)) lines.push(`🏷 كود القطعة: ${clean(fields.productCode)}`);
  if (clean(fields.campaign)) lines.push(`🎊 ${clean(fields.campaign)}`);

  if (fields.colors.length > 0) {
    lines.push('*الألوان المتوفرة:*');
    for (const color of fields.colors) {
      const emoji = VOICE_COLOR_EMOJI[color] ?? '✨';
      lines.push(`${emoji} ${color}`);
    }
  }

  if (fields.sizes.length > 0) lines.push(`*المقاسات:* ${fields.sizes.join(' - ')}`);

  const ageFrom = clean(fields.ageFrom);
  const ageTo = clean(fields.ageTo);
  if (ageFrom && ageTo && ageFrom !== ageTo) lines.push(`*العمر:* من ${ageFrom} إلى ${ageTo} سنوات`);
  else if (ageFrom) lines.push(`*العمر:* ${ageFrom} سنوات`);

  lines.push(urgency);

  const phone = clean(store.deliveryPhone) || clean(store.storePhone);
  if (phone) lines.push(`📞 للطلب خدمة التوصيل على الرقم ${phone}`);
  else if (clean(store.storeName)) lines.push(`📞 للطلب تواصل مع ${clean(store.storeName)}`);

  return ensureAndroidSafeEmoji(cleanForWhatsApp(lines.join('\n')));
}
