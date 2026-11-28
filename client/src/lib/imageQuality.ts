/**
 * فاحص جودة الصورة: تنبيهات محلية سريعة قبل إزالة الخلفية.
 * يفحص الأبعاد والإضاءة والحدة التقريبية بعمليات Canvas خفيفة،
 * والتنبيهات إرشادية فقط ولا تمنع المتابعة.
 */

export type ImageQualityMetrics = {
  width: number;
  height: number;
  brightness?: number; // متوسط الإضاءة 0-255
  sharpness?: number; // متوسط حدّة الحواف التقريبية
};

export type ImageQualityWarning = {
  id: 'low-resolution' | 'dim' | 'overexposed' | 'blurry' | 'extreme-ratio';
  message: string;
};

export const MIN_IMAGE_DIMENSION = 600;
export const DIM_BRIGHTNESS = 60;
export const BRIGHT_EXPOSURE = 235;
export const BLURRY_SHARPNESS = 4;
export const EXTREME_RATIO = 2.5;

/** يقيّم قياسات الصورة ويعيد تنبيهات مفهومة، بترتيب الأهم فالأقل أهمية. */
export function assessImageQuality(metrics: ImageQualityMetrics): ImageQualityWarning[] {
  const warnings: ImageQualityWarning[] = [];
  const { width, height } = metrics;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return warnings;

  if (Math.min(width, height) < MIN_IMAGE_DIMENSION) {
    warnings.push({ id: 'low-resolution', message: 'دقة الصورة منخفضة؛ قد يظهر الإعلان النهائي غير واضح. صورة أكبر تعطي نتيجة أجمل.' });
  }

  if (typeof metrics.brightness === 'number' && Number.isFinite(metrics.brightness)) {
    if (metrics.brightness < DIM_BRIGHTNESS) {
      warnings.push({ id: 'dim', message: 'إضاءة الصورة ضعيفة؛ التصوير في مكان أكثر إضاءة يحسّن إزالة الخلفية.' });
    } else if (metrics.brightness > BRIGHT_EXPOSURE) {
      warnings.push({ id: 'overexposed', message: 'الصورة ساطعة جداً؛ قد تختفي تفاصيل القماش الفاتح في الإعلان.' });
    }
  }

  if (typeof metrics.sharpness === 'number' && Number.isFinite(metrics.sharpness) && metrics.sharpness < BLURRY_SHARPNESS) {
    warnings.push({ id: 'blurry', message: 'الصورة تبدو ضبابية؛ ثبّت الهاتف وأعد التصوير للحصول على حواف أوضح.' });
  }

  const ratio = Math.max(width / height, height / width);
  if (ratio > EXTREME_RATIO) {
    warnings.push({ id: 'extreme-ratio', message: 'الصورة طويلة أو عريضة جداً؛ قصّها حول قطعة الملابس قبل المتابعة.' });
  }

  return warnings;
}

const SAMPLE_SIZE = 96;

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * يقيس أبعاد الصورة وإضاءتها وحدة حوافها التقريبية عبر عينة صغيرة على Canvas.
 * يعيد null إذا تعذر تحميل الصورة أو رسمها.
 */
export async function measureImageQuality(source: string): Promise<ImageQualityMetrics | null> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('image load failed'));
      element.src = source;
    });
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) return null;

    const scale = Math.min(1, SAMPLE_SIZE / Math.max(width, height));
    const sampleWidth = Math.max(2, Math.round(width * scale));
    const sampleHeight = Math.max(2, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = sampleWidth;
    canvas.height = sampleHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { width, height };
    context.drawImage(image, 0, 0, sampleWidth, sampleHeight);
    const { data } = context.getImageData(0, 0, sampleWidth, sampleHeight);

    let brightnessSum = 0;
    let gradientSum = 0;
    let gradientCount = 0;
    for (let y = 0; y < sampleHeight; y++) {
      for (let x = 0; x < sampleWidth; x++) {
        const index = (y * sampleWidth + x) * 4;
        const value = luminance(data[index], data[index + 1], data[index + 2]);
        brightnessSum += value;
        if (x + 1 < sampleWidth) {
          const right = luminance(data[index + 4], data[index + 5], data[index + 6]);
          gradientSum += Math.abs(value - right);
          gradientCount++;
        }
        if (y + 1 < sampleHeight) {
          const downIndex = ((y + 1) * sampleWidth + x) * 4;
          const down = luminance(data[downIndex], data[downIndex + 1], data[downIndex + 2]);
          gradientSum += Math.abs(value - down);
          gradientCount++;
        }
      }
    }
    const pixels = sampleWidth * sampleHeight;
    return {
      width,
      height,
      brightness: brightnessSum / pixels,
      sharpness: gradientCount > 0 ? gradientSum / gradientCount : 0,
    };
  } catch {
    return null;
  }
}

/** يحلل الصورة ويعيد التنبيهات المناسبة لها. */
export async function analyzeImageQuality(source: string): Promise<ImageQualityWarning[]> {
  const metrics = await measureImageQuality(source);
  if (!metrics) return [];
  return assessImageQuality(metrics);
}
