import { describe, expect, it } from 'vitest';
import {
  estimateBackgroundColor,
  findContentBounds,
  isUsefulSuggestion,
  padAndClampBounds,
  suggestCropFromSampler,
  type PixelSampler,
} from '../client/src/lib/autoCrop';

/** عيّنة مولّدة: خلفية بلون واحد ومستطيل محتوى بلون مختلف. */
function makeSampler(
  width: number,
  height: number,
  background: [number, number, number],
  content: { x0: number; y0: number; x1: number; y1: number; color: [number, number, number] } | null,
): PixelSampler {
  return {
    width,
    height,
    colorAt: (x, y) => {
      if (content && x >= content.x0 && x <= content.x1 && y >= content.y0 && y <= content.y1) return content.color;
      return background;
    },
  };
}

const WHITE: [number, number, number] = [245, 245, 245];
const RED: [number, number, number] = [180, 40, 40];

describe('اقتراح القص التلقائي', () => {
  it('يقدّر لون الخلفية من الزوايا', () => {
    const sampler = makeSampler(50, 50, WHITE, { x0: 20, y0: 20, x1: 30, y1: 30, color: RED });
    const background = estimateBackgroundColor(sampler);
    expect(background[0]).toBeCloseTo(245, 0);
    expect(background[1]).toBeCloseTo(245, 0);
  });

  it('يجد حدود المحتوى المختلف عن الخلفية', () => {
    const sampler = makeSampler(100, 100, WHITE, { x0: 25, y0: 30, x1: 74, y1: 79, color: RED });
    const bounds = findContentBounds(sampler, WHITE);
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeCloseTo(0.25, 2);
    expect(bounds!.y).toBeCloseTo(0.3, 2);
    expect(bounds!.width).toBeCloseTo(0.5, 2);
    expect(bounds!.height).toBeCloseTo(0.5, 2);
  });

  it('يعيد null لصورة بلا محتوى مميز', () => {
    const sampler = makeSampler(60, 60, WHITE, null);
    expect(findContentBounds(sampler, WHITE)).toBeNull();
    expect(suggestCropFromSampler(sampler)).toBeNull();
  });

  it('يبطّن الصندوق ويثبّته داخل الصورة', () => {
    const padded = padAndClampBounds({ x: 0.02, y: 0.02, width: 0.3, height: 0.3 });
    expect(padded.x).toBeGreaterThanOrEqual(0);
    expect(padded.y).toBeGreaterThanOrEqual(0);
    expect(padded.x + padded.width).toBeLessThanOrEqual(1);
    expect(padded.y + padded.height).toBeLessThanOrEqual(1);
    expect(padded.width).toBeGreaterThan(0.3);
  });

  it('يرفض اقتراحاً يغطي الصورة كلها تقريباً', () => {
    expect(isUsefulSuggestion({ x: 0, y: 0, width: 0.99, height: 0.99 })).toBe(false);
    expect(isUsefulSuggestion({ x: 0.1, y: 0.1, width: 0.7, height: 0.7 })).toBe(true);
  });

  it('يقترح إطاراً أضيق من الصورة الكاملة لمحتوى مركزي', () => {
    const sampler = makeSampler(96, 96, WHITE, { x0: 28, y0: 33, x1: 67, y1: 76, color: RED });
    const suggestion = suggestCropFromSampler(sampler);
    expect(suggestion).not.toBeNull();
    expect(suggestion!.width).toBeLessThan(0.7);
    expect(suggestion!.height).toBeLessThan(0.7);
    // يحتوي المحتوى كاملاً
    expect(suggestion!.x).toBeLessThanOrEqual(28 / 96);
    expect(suggestion!.x + suggestion!.width).toBeGreaterThanOrEqual(68 / 96);
  });
});
