import { describe, expect, it } from 'vitest';
import { checkVoiceRateLimit, resetVoiceRateLimits, VOICE_MAX_PER_HOUR } from './voiceRateLimit';

describe('checkVoiceRateLimit', () => {
  it('يسمح بالاستخدام المتباعد ويرفض التكرار السريع', () => {
    resetVoiceRateLimits();
    expect(checkVoiceRateLimit(1, 100000).allowed).toBe(true);
    expect(checkVoiceRateLimit(1, 101000).allowed).toBe(false);
    expect(checkVoiceRateLimit(1, 104000).allowed).toBe(true);
  });

  it('يرفض بعد بلوغ حد الساعة', () => {
    resetVoiceRateLimits();
    const start = 1000000;
    for (let k = 0; k < VOICE_MAX_PER_HOUR; k++) {
      expect(checkVoiceRateLimit(2, start + k * 10000).allowed).toBe(true);
    }
    const blocked = checkVoiceRateLimit(2, start + VOICE_MAX_PER_HOUR * 10000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('يعزل الحد لكل مستخدم', () => {
    resetVoiceRateLimits();
    checkVoiceRateLimit(3, 500000);
    expect(checkVoiceRateLimit(4, 500500).allowed).toBe(true);
  });
});
