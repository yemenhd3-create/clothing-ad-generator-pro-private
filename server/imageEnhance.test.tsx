import { describe, expect, it } from 'vitest';
import {
  adjustLevels,
  computeLevelsCorrection,
  computeSharpenAmount,
  computeUpscaleSize,
  decideEnhancement,
  unsharpMask,
  MAX_UPSCALE_FACTOR,
  TARGET_MIN_DIMENSION,
} from '../client/src/lib/imageEnhance';

function makePixels(width: number, height: number, fill: [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = 255;
  }
  return data;
}

describe('decideEnhancement', () => {
  it('لا تحسين لصورة جيدة', () => {
    const decision = decideEnhancement({ width: 1400, height: 1600, brightness: 140, sharpness: 20 });
    expect(decision.enhance).toBe(false);
    expect(decision.hopeless).toBe(false);
  });

  it('يحسّن الصورة الصغيرة أو الباهتة أو الناعمة', () => {
    expect(decideEnhancement({ width: 800, height: 900 }).enhance).toBe(true);
    expect(decideEnhancement({ width: 1400, height: 1400, brightness: 80 }).reasons).toContain('dim');
    expect(decideEnhancement({ width: 1400, height: 1400, sharpness: 4 }).reasons).toContain('soft');
    expect(decideEnhancement({ width: 1400, height: 1400, brightness: 230 }).reasons).toContain('overexposed');
  });

  it('يصنف الحالات الميئوس منها', () => {
    expect(decideEnhancement({ width: 320, height: 300 }).hopeless).toBe(true);
    expect(decideEnhancement({ width: 1000, height: 1000, brightness: 30 }).hopeless).toBe(true);
    expect(decideEnhancement({ width: 800, height: 800, brightness: 90 }).hopeless).toBe(false);
  });
});

describe('computeUpscaleSize', () => {
  it('لا يكبّر الصورة الكبيرة أصلاً', () => {
    expect(computeUpscaleSize(1400, 1600).scaled).toBe(false);
  });

  it('يكبّر بحد أقصى ضعفين', () => {
    const result = computeUpscaleSize(400, 500);
    expect(result.scaled).toBe(true);
    expect(result.width).toBe(400 * MAX_UPSCALE_FACTOR);
    expect(result.height).toBe(500 * MAX_UPSCALE_FACTOR);
  });

  it('يستهدف الحد الأدنى للبعد عندما يكفي ضعفان', () => {
    const result = computeUpscaleSize(700, 900);
    expect(Math.min(result.width, result.height)).toBeGreaterThanOrEqual(TARGET_MIN_DIMENSION - 1);
  });
});

describe('computeLevelsCorrection', () => {
  it('يرفع إضاءة الصورة الداكنة ويخفض الساطعة', () => {
    expect(computeLevelsCorrection(70).gain).toBeGreaterThan(0);
    expect(computeLevelsCorrection(230).gain).toBeLessThan(0);
    expect(computeLevelsCorrection(135).gain).toBe(0);
  });
});

describe('adjustLevels', () => {
  it('يرفع متوسط الإضاءة مع الحفاظ على ألفا', () => {
    const data = makePixels(4, 4, [60, 60, 60]);
    adjustLevels(data, 40, 1.1);
    expect(data[0]).toBeGreaterThan(90);
    expect(data[3]).toBe(255);
  });

  it('يثبّت القيم ضمن 0-255', () => {
    const data = makePixels(2, 2, [250, 250, 250]);
    adjustLevels(data, 45, 1.2);
    expect(data[0]).toBe(255);
  });
});

describe('unsharpMask', () => {
  it('يزيد تباين الحواف ولا يغيّر المسطحات', () => {
    // حافة حادة: نصف أسود ونصف أبيض
    const width = 8;
    const height = 8;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = x < 4 ? 80 : 180;
        const index = (y * width + x) * 4;
        data[index] = data[index + 1] = data[index + 2] = value;
        data[index + 3] = 255;
      }
    }
    const sharpened = unsharpMask(data, width, height, 0.5);
    const darkEdge = sharpened[(4 * width + 3) * 4];
    const lightEdge = sharpened[(4 * width + 4) * 4];
    expect(darkEdge).toBeLessThan(80); // أغمق عند الحافة
    expect(lightEdge).toBeGreaterThan(180); // أفتح عند الحافة
    // بعيداً عن الحافة يبقى كما هو تقريباً
    expect(sharpened[(4 * width + 0) * 4]).toBe(80);
    // المدخل لا يتغير
    expect(data[(4 * width + 3) * 4]).toBe(80);
  });

  it('يعيد نسخة مطابقة عند amount = 0', () => {
    const data = makePixels(5, 5, [120, 130, 140]);
    const out = unsharpMask(data, 5, 5, 0);
    expect(Array.from(out.slice(0, 8))).toEqual(Array.from(data.slice(0, 8)));
  });
});

describe('computeSharpenAmount', () => {
  it('يزيد المقدار كلما قلّت الحدة', () => {
    expect(computeSharpenAmount(2)).toBeGreaterThan(computeSharpenAmount(5)!);
    expect(computeSharpenAmount(5)).toBeGreaterThan(computeSharpenAmount(7)!);
    expect(computeSharpenAmount(20)).toBe(0);
  });
});
