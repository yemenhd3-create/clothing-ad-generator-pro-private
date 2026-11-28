import { describe, expect, it } from 'vitest';
import {
  BLURRY_SHARPNESS,
  BRIGHT_EXPOSURE,
  DIM_BRIGHTNESS,
  EXTREME_RATIO,
  MIN_IMAGE_DIMENSION,
  assessImageQuality,
} from '../client/src/lib/imageQuality';

describe('assessImageQuality', () => {
  it('لا تنبيهات لصورة جيدة', () => {
    expect(assessImageQuality({ width: 1200, height: 1500, brightness: 140, sharpness: 20 })).toEqual([]);
  });

  it('ينبه من الدقة المنخفضة', () => {
    const warnings = assessImageQuality({ width: 480, height: 640 });
    expect(warnings.map(w => w.id)).toContain('low-resolution');
  });

  it('لا ينبه من الدقة عند الحد المقبول', () => {
    const warnings = assessImageQuality({ width: MIN_IMAGE_DIMENSION, height: 900 });
    expect(warnings.map(w => w.id)).not.toContain('low-resolution');
  });

  it('ينبه من الإضاءة الضعيفة والسطوع الزائد', () => {
    expect(assessImageQuality({ width: 1000, height: 1000, brightness: DIM_BRIGHTNESS - 1 }).map(w => w.id)).toContain('dim');
    expect(assessImageQuality({ width: 1000, height: 1000, brightness: BRIGHT_EXPOSURE + 1 }).map(w => w.id)).toContain('overexposed');
    expect(assessImageQuality({ width: 1000, height: 1000, brightness: DIM_BRIGHTNESS }).map(w => w.id)).not.toContain('dim');
  });

  it('ينبه من الضبابية عند حدة منخفضة', () => {
    expect(assessImageQuality({ width: 1000, height: 1000, sharpness: BLURRY_SHARPNESS - 0.5 }).map(w => w.id)).toContain('blurry');
    expect(assessImageQuality({ width: 1000, height: 1000, sharpness: BLURRY_SHARPNESS }).map(w => w.id)).not.toContain('blurry');
  });

  it('ينبه من النسبة المتطرفة', () => {
    expect(assessImageQuality({ width: 3000, height: 1000 }).map(w => w.id)).toContain('extreme-ratio');
    const within = assessImageQuality({ width: Math.round(1000 * EXTREME_RATIO), height: 1000 });
    expect(within.map(w => w.id)).not.toContain('extreme-ratio');
  });

  it('يجمع أكثر من تنبيه ويتجاهل الأبعاد غير الصالحة', () => {
    const warnings = assessImageQuality({ width: 400, height: 400, brightness: 30, sharpness: 1 });
    expect(warnings.map(w => w.id)).toEqual(expect.arrayContaining(['low-resolution', 'dim', 'blurry']));
    expect(assessImageQuality({ width: 0, height: -5 })).toEqual([]);
  });

  it('كل تنبيه برسالة عربية واضحة', () => {
    const warnings = assessImageQuality({ width: 300, height: 300, brightness: 20, sharpness: 1 });
    for (const warning of warnings) {
      expect(warning.message.length).toBeGreaterThan(20);
      expect(/[؀-ۿ]/.test(warning.message)).toBe(true);
    }
  });
});
