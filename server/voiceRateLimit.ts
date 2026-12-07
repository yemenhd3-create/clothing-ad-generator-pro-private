// حد بسيط في الذاكرة لاستخدام التفريغ الصوتي، حتى لا يُستنزف المفتاح المجاني
// لو وصل الرابط لغير المستخدمين المسجلين. لا يمنع الاستخدام الطبيعي.

const WINDOW_MS = 60 * 60 * 1000;
export const VOICE_MAX_PER_HOUR = 20;
export const VOICE_MIN_GAP_MS = 3000;

const calls = new Map<number, number[]>();

export interface VoiceRateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export function checkVoiceRateLimit(userId: number, now = Date.now()): VoiceRateLimitResult {
  const history = (calls.get(userId) ?? []).filter(ts => now - ts < WINDOW_MS);
  if (history.length >= VOICE_MAX_PER_HOUR) {
    const oldest = history[0];
    return { allowed: false, retryAfterSeconds: Math.max(60, Math.ceil((WINDOW_MS - (now - oldest)) / 1000)) };
  }
  const last = history[history.length - 1];
  if (last !== undefined && now - last < VOICE_MIN_GAP_MS) {
    return { allowed: false, retryAfterSeconds: Math.ceil((VOICE_MIN_GAP_MS - (now - last)) / 1000) };
  }
  history.push(now);
  calls.set(userId, history);
  return { allowed: true };
}

/** للاختبارات فقط. */
export function resetVoiceRateLimits(): void {
  calls.clear();
}
