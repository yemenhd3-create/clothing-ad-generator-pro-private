/**
 * توصية قص تلقائية اختيارية: تقترح إطاراً حول قطعة الملابس اعتماداً على
 * اختلاف لون المحتوى عن لون زوايا الصورة (الخلفية)، ويبقى التعديل بيد المستخدم.
 */

export type CropRect = { x: number; y: number; width: number; height: number };

const SAMPLE_SIZE = 96;
const COLOR_DISTANCE_THRESHOLD = 28; // فرق اللون عن الخلفية ليُعدّ محتوى
const ROW_CONTENT_FRACTION = 0.04; // الحد الأدنى لنسبة المحتوى في الصف/العمود
const PADDING_RATIO = 0.08; // هامش حول المحتوى المكتشف
const MIN_RECT = 0.2; // أصغر إطار مقترح حتى لا يقتص الاقتراح بعنف

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export type PixelSampler = {
  width: number;
  height: number;
  /** لون البكسل (r,g,b بقيم 0-255) عند إحداثيات العينة. */
  colorAt: (x: number, y: number) => [number, number, number];
};

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

/** لون الخلفية التقريبي من متوسط زوايا الصورة الأربع. */
export function estimateBackgroundColor(sampler: PixelSampler): [number, number, number] {
  const points: Array<[number, number]> = [
    [0, 0],
    [sampler.width - 1, 0],
    [0, sampler.height - 1],
    [sampler.width - 1, sampler.height - 1],
  ];
  const sum = [0, 0, 0];
  for (const [x, y] of points) {
    const color = sampler.colorAt(x, y);
    sum[0] += color[0];
    sum[1] += color[1];
    sum[2] += color[2];
  }
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
}

/** صندوق المحتوى المختلف عن الخلفية، بإحداثيات نسبية 0-1، أو null إن لم يوجد محتوى واضح. */
export function findContentBounds(sampler: PixelSampler, background: [number, number, number]): CropRect | null {
  const { width, height } = sampler;
  if (width < 4 || height < 4) return null;
  const rows: number[] = new Array(height).fill(0);
  const columns: number[] = new Array(width).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (colorDistance(sampler.colorAt(x, y), background) > COLOR_DISTANCE_THRESHOLD) {
        rows[y]++;
        columns[x]++;
      }
    }
  }
  const rowLimit = width * ROW_CONTENT_FRACTION;
  const columnLimit = height * ROW_CONTENT_FRACTION;
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    if (rows[y] > rowLimit) { if (top === -1) top = y; bottom = y; }
  }
  let left = -1;
  let right = -1;
  for (let x = 0; x < width; x++) {
    if (columns[x] > columnLimit) { if (left === -1) left = x; right = x; }
  }
  if (top === -1 || left === -1) return null;
  return { x: left / width, y: top / height, width: (right - left + 1) / width, height: (bottom - top + 1) / height };
}

/** يوسّع الصندوق بهامش ويثبّته داخل الصورة ويمنع الإطارات الصغيرة جداً. */
export function padAndClampBounds(bounds: CropRect): CropRect {
  const padX = bounds.width * PADDING_RATIO;
  const padY = bounds.height * PADDING_RATIO;
  const width = clamp(bounds.width + padX * 2, MIN_RECT, 1);
  const height = clamp(bounds.height + padY * 2, MIN_RECT, 1);
  const x = clamp(bounds.x - padX, 0, 1 - width);
  const y = clamp(bounds.y - padY, 0, 1 - height);
  return { x, y, width, height };
}

/** هل الاقتراح يستحق العرض؟ لا فائدة من إطار يغطي الصورة كلها تقريباً. */
export function isUsefulSuggestion(rect: CropRect): boolean {
  return rect.width <= 0.96 || rect.height <= 0.96;
}

/** الاقتراح الكامل من عيّنة بكسلات: إطار مبطّن حول المحتوى أو null. */
export function suggestCropFromSampler(sampler: PixelSampler): CropRect | null {
  const background = estimateBackgroundColor(sampler);
  const bounds = findContentBounds(sampler, background);
  if (!bounds) return null;
  const padded = padAndClampBounds(bounds);
  return isUsefulSuggestion(padded) ? padded : null;
}

/** يقترح إطار قص لصورة عبر عينة Canvas صغيرة. يعيد null عند تعذر القياس. */
export async function suggestCropRegion(source: string): Promise<CropRect | null> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('image load failed'));
      element.src = source;
    });
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (!naturalWidth || !naturalHeight) return null;
    const scale = Math.min(1, SAMPLE_SIZE / Math.max(naturalWidth, naturalHeight));
    const sampleWidth = Math.max(4, Math.round(naturalWidth * scale));
    const sampleHeight = Math.max(4, Math.round(naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = sampleWidth;
    canvas.height = sampleHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, sampleWidth, sampleHeight);
    const { data } = context.getImageData(0, 0, sampleWidth, sampleHeight);
    const sampler: PixelSampler = {
      width: sampleWidth,
      height: sampleHeight,
      colorAt: (x, y) => {
        const index = (y * sampleWidth + x) * 4;
        return [data[index], data[index + 1], data[index + 2]];
      },
    };
    return suggestCropFromSampler(sampler);
  } catch {
    return null;
  }
}
