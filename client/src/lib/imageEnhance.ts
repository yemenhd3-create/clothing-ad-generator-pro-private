/**
 * تحسين محلي تلقائي لجودة الصورة على الجهاز: رفع مقياس معتدل،
 * تصحيح إضاءة وتباين، وشحذ حواف — كلها بعمليات Canvas بلا رفع لأي خادم.
 * التنبيه يبقى فقط للحالات التي لا يفيد فيها التحسين.
 */

import { measureImageQuality, type ImageQualityMetrics } from './imageQuality';

export const TARGET_MIN_DIMENSION = 1200;
export const MAX_OUTPUT_DIMENSION = 1600; // سقف حماية للذاكرة على الهواتف
export const MAX_UPSCALE_FACTOR = 2;
export const HOPELESS_MIN_DIMENSION = 400;
export const HOPELESS_BRIGHTNESS = 45;

export type EnhancementDecision = {
  enhance: boolean;
  hopeless: boolean;
  reasons: Array<'low-resolution' | 'dim' | 'overexposed' | 'soft'>;
};

/** يقرر هل التحسين مفيد، وهل الحالة أسوأ من أن ينفع معها. */
export function decideEnhancement(metrics: ImageQualityMetrics): EnhancementDecision {
  const reasons: EnhancementDecision['reasons'] = [];
  const minDimension = Math.min(metrics.width, metrics.height);
  if (minDimension < TARGET_MIN_DIMENSION) reasons.push('low-resolution');
  if (typeof metrics.brightness === 'number') {
    if (metrics.brightness < 100) reasons.push('dim');
    else if (metrics.brightness > 210) reasons.push('overexposed');
  }
  if (typeof metrics.sharpness === 'number' && metrics.sharpness < 8) reasons.push('soft');
  const hopeless =
    minDimension < HOPELESS_MIN_DIMENSION ||
    (typeof metrics.brightness === 'number' && metrics.brightness < HOPELESS_BRIGHTNESS);
  return { enhance: reasons.length > 0, hopeless, reasons };
}

/** المقاس الجديد بعد رفع معتدل: حتى ضعفين كحد أقصى، وبسقف ذاكرة. */
export function computeUpscaleSize(width: number, height: number): { width: number; height: number; scaled: boolean } {
  const minDimension = Math.min(width, height);
  if (minDimension >= TARGET_MIN_DIMENSION) return { width, height, scaled: false };
  const factor = Math.min(MAX_UPSCALE_FACTOR, TARGET_MIN_DIMENSION / minDimension, MAX_OUTPUT_DIMENSION / Math.max(width, height));
  if (factor <= 1) return { width, height, scaled: false };
  return { width: Math.round(width * factor), height: Math.round(height * factor), scaled: true };
}

/** معاملات تصحيح الإضاءة والتباين انطلاقاً من متوسط الإضاءة المقاس. */
export function computeLevelsCorrection(brightness: number | undefined): { gain: number; contrast: number } {
  if (typeof brightness !== 'number' || !Number.isFinite(brightness)) return { gain: 0, contrast: 1 };
  const TARGET_MEAN = 135;
  const gain = Math.min(45, Math.max(-30, (TARGET_MEAN - brightness) * 0.55));
  const contrast = brightness < 80 ? 1.12 : brightness > 210 ? 1.08 : 1.05;
  return { gain, contrast };
}

const clampByte = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);

/** يطبّق تصحيح الإضاءة والتباين على بيانات البكسل في مكانها. */
export function adjustLevels(data: Uint8ClampedArray, gain: number, contrast: number): void {
  if (gain === 0 && contrast === 1) return;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampByte((data[i] - 128) * contrast + 128 + gain);
    data[i + 1] = clampByte((data[i + 1] - 128) * contrast + 128 + gain);
    data[i + 2] = clampByte((data[i + 2] - 128) * contrast + 128 + gain);
  }
}

/**
 * شحذ الحواف بقناع عدم الحدة (unsharp mask) بمقدار amount بين 0 و 1.
 * يعمل على نسخة جديدة ولا يعدّل المدخل.
 */
export function unsharpMask(data: Uint8ClampedArray, width: number, height: number, amount: number): Uint8ClampedArray {
  const output = new Uint8ClampedArray(data);
  if (amount <= 0 || width < 3 || height < 3) return output;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const center = data[index + channel];
        const neighbors =
          data[index - 4 + channel] +
          data[index + 4 + channel] +
          data[index - width * 4 + channel] +
          data[index + width * 4 + channel];
        const blurred = (center * 4 + neighbors) / 8;
        output[index + channel] = clampByte(center + amount * (center - blurred));
      }
    }
  }
  return output;
}

/** مقدار الشحذ المناسب لحدة الصورة المقاسة: الأنعم يحتاج أكثر. */
export function computeSharpenAmount(sharpness: number | undefined): number {
  if (typeof sharpness !== 'number' || !Number.isFinite(sharpness)) return 0;
  if (sharpness < 3) return 0.5;
  if (sharpness < 6) return 0.35;
  if (sharpness < 8) return 0.2;
  return 0;
}

export type LocalEnhancementResult = {
  changed: boolean;
  hopeless: boolean;
  dataUrl: string;
  applied: string[];
};

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('image load failed'));
    element.src = source;
  });
}

/**
 * يحسّن الصورة محلياً عند الحاجة ويعيد النتيجة، أو changed=false إن كانت جيدة أصلاً.
 * يعيد null عند تعذر التحميل أو القياس (يبقى السلوك الأصلي حينها).
 */
export async function enhanceImageLocally(source: string): Promise<LocalEnhancementResult | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  try {
    const metrics = await measureImageQuality(source);
    if (!metrics) return null;
    const decision = decideEnhancement(metrics);
    if (!decision.enhance) {
      return { changed: false, hopeless: false, dataUrl: source, applied: [] };
    }

    const image = await loadImage(source);
    const { width, height, scaled } = computeUpscaleSize(metrics.width, metrics.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    const imageData = context.getImageData(0, 0, width, height);
    const applied: string[] = [];
    if (scaled) applied.push('رفع الدقة');

    const { gain, contrast } = computeLevelsCorrection(metrics.brightness);
    if (gain !== 0 || contrast !== 1) {
      adjustLevels(imageData.data, gain, contrast);
      applied.push('تصحيح الإضاءة والتباين');
    }

    const sharpenAmount = computeSharpenAmount(metrics.sharpness);
    if (sharpenAmount > 0) {
      imageData.data.set(unsharpMask(imageData.data, width, height, sharpenAmount));
      applied.push('شحذ الحواف');
    }

    context.putImageData(imageData, 0, 0);
    return { changed: true, hopeless: decision.hopeless, dataUrl: canvas.toDataURL('image/png'), applied };
  } catch {
    return null;
  }
}
