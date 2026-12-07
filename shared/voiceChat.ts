// منطق مسار «إعلان بالصوت» على هيئة محادثة: أنواع البطاقات وقواعدها وسلوكها.
// كل ما في هذا الملف محلي وخالص: بلا شبكة ولا مفاتيح، وقابل للاختبار وحده.

import { UNAUTHED_ERR_MSG } from './const';

/** حالة بطاقة المحادثة: معلقة (بلا اتصال أو بانتظار المعالجة) ← تُعالج ← جاهزة أو خطأ قابل لإعادة المحاولة. */
export type VoiceChatStatus = 'pending' | 'processing' | 'ready' | 'error';

/** بطاقة واحدة في محادثة الصوت: صورة القطعة وتسجيله الصوتي ونتيجة النص التسويقي. */
export interface VoiceChatItem {
  id: string;
  /** صورة القطعة مضغوطة (JPEG بصيغة Data URL) لتبقى مع البطاقة على الجهاز. */
  imageDataUrl: string;
  /** التسجيل الصوتي بصيغة Data URL؛ يُحفظ حتى يُعاد التفريغ بعد انقطاع الاتصال بلا فقدان. */
  audioDataUrl: string;
  audioMime: string;
  durationMs: number;
  createdAt: number;
  status: VoiceChatStatus;
  /** التفريغ النصي لكلامه كما عاد من الخادم (بعد تحويل الأرقام العربية). */
  transcript?: string;
  /** النص التسويقي الحالي (قبل علامات العريض). */
  marketing?: string;
  /** رقم الصيغة الحالية لزر «تغيير النص». */
  variant: number;
  /** هل فعّل وضع العريض (يُلف النص بعلامتي * * لفقاعة واتساب)؟ */
  bold: boolean;
  /** رسالة الخطأ عند status=error، بالعربية المفهومة. */
  errorText?: string;
}

/** سقف البطاقات المحفوظة على الجهاز حتى لا تمتلئ ذاكرة الهاتف بالصور والتسجيلات. */
export const MAX_VOICE_CHAT_ITEMS = 12;

/** يبقي أحدث البطاقات ضمن السقف، مع إسقاط الأقدم. */
export function capVoiceChatItems<T extends { createdAt: number }>(items: T[], max: number = MAX_VOICE_CHAT_ITEMS): T[] {
  if (items.length <= max) return items;
  return [...items].sort((a, b) => b.createdAt - a.createdAt).slice(0, max).sort((a, b) => a.createdAt - b.createdAt);
}

const AR_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EXT_AR_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** يحوّل الأرقام العربية (٠١٢٣) والفارسية (۰۱۲۳) في النص المعروض إلى أرقام إنجليزية (0123). */
export function toWesternDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, d => String(AR_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(EXT_AR_INDIC_DIGITS.indexOf(d)));
}

/** يزيل علامات العريض * من النص حتى لا تتداخل عند لف النص كله. */
export function stripBoldMarkers(text: string): string {
  return text.replace(/\*/g, '');
}

/**
 * نص البطاقة الجاهز للمشاركة أو النسخ: في وضع العريض يُلف النص كله بعلامتي * *
 * فيظهر عريضًا عند لصقه في واتساب، وتُزال العلامات الداخلية أولاً حتى لا تتكسر.
 */
export function voiceChatShareText(marketing: string, bold: boolean): string {
  const base = marketing.trim();
  if (!bold) return base;
  return `*${stripBoldMarkers(base)}*`;
}

/** يستخرج Base64 الخام من Data URL محفوظ لإعادة إرساله إلى الخادم. */
export function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

/** رسالة حالة البطاقة المعلقة: تختلف بين انقطاع الاتصال وانتظار المعالجة. */
export function pendingLabel(isOnline: boolean): string {
  return isOnline ? 'جارٍ تجهيز النص…' : 'بانتظار الاتصال بالإنترنت — سيُستكمل تلقائيًا عند عودته';
}

/** رسالة خطأ مفهومة لبطاقة المحادثة: تترجم «انتهت الجلسة» إلى خطوة واضحة بدل رمز تقني. */
export function voiceChatErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const code = (error as { data?: { code?: string } }).data?.code;
    const message = (error as Error).message;
    if (code === 'UNAUTHORIZED' || message === UNAUTHED_ERR_MSG) {
      return 'انتهت جلسة الدخول. أعد الدخول برمزك من الشاشة الرئيسية ثم اضغط «إعادة المحاولة» — تسجيلك وصورتك محفوظان.';
    }
  }
  return error instanceof Error && error.message ? error.message : 'تعذر تجهيز النص. أعد المحاولة.';
}
