import { describe, expect, it, vi } from 'vitest';
import { rewriteVoiceMarketingText, VoiceRewriteError } from './voiceRewrite';
import { VOICE_REWRITE_AD_MARKER, VOICE_REWRITE_CORRECTED_MARKER } from '@shared/voiceRewrite';

const SOURCE = 'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير';

function groqOk(marketing: string, corrected?: string): Response {
  const content = corrected
    ? `${VOICE_REWRITE_CORRECTED_MARKER}\n${corrected}\n${VOICE_REWRITE_AD_MARKER}\n${marketing}`
    : marketing;
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}
const VALID_AD = [
  '🔥 *عرض لا يفوت: فستان بناتي جميل جدا*',
  '━━━━━━━━━━',
  'قطعة جميلة تليق ببناتك وبمناسباتهن',
  '*ب 5000 ريال فقط*',
  '🎁 خصم 20%',
  'الألوان: الأصفر والأسود والرمادي',
  'المقاسات: متوسط وصغير وكبير',
  'الكمية: 50 قطعة',
  '⏳ الألوان محدودة، اطلبي الآن قبل ما يخلص لونك',
  '🚚 التوصيل متوفر',
].join('\n');

describe('rewriteVoiceMarketingText', () => {
  it('يرجع نص Groq المدقق ويستخرج تصحيح الإملاء المختلف', async () => {
    const fetchImpl = vi.fn(async () => groqOk(VALID_AD, SOURCE.replace('الوان', 'ألوان'))) as unknown as typeof fetch;
    const result = await rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'g', fetchImpl });
    expect(result.provider).toBe('groq');
    expect(result.text).toContain('5000');
    expect(result.correctedSource).toContain('ألوان');
  });
  it('لا يرجع تصحيحاً مطابقاً للأصل', async () => {
    const fetchImpl = vi.fn(async () => groqOk(VALID_AD, SOURCE)) as unknown as typeof fetch;
    const result = await rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'g', fetchImpl });
    expect(result.correctedSource).toBeUndefined();
  });
  it('يسقط التصحيح الذي غيّر الحقائق ويُبقي الإعلان الصحيح', async () => {
    const tampered = SOURCE.replace('الاسود', 'الازرق');
    const fetchImpl = vi.fn(async () => groqOk(VALID_AD, tampered)) as unknown as typeof fetch;
    const result = await rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'g', fetchImpl });
    expect(result.text).toContain('5000');
    expect(result.correctedSource).toBeUndefined();
  });
  it('يرفض إعلان Groq المخترِع ويعود إلى Gemini', async () => {
    const fetchImpl = vi.fn(async (url: unknown) => {
      if (String(url).includes('groq')) return groqOk(VALID_AD + ' والتوصيل خلال 24 ساعة');
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: VALID_AD }] } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const result = await rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'g', geminiApiKey: 'x', fetchImpl });
    expect(result.provider).toBe('gemini');
    expect(result.text).not.toContain('24');
  });
  it('يرمي عند فشل المزودين ليستبدل الموجه بالقالب', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    await expect(rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'g', geminiApiKey: 'x', fetchImpl }))
      .rejects.toBeInstanceOf(VoiceRewriteError);
  });
  it('يرمي عند غياب المفتاحين', async () => {
    await expect(rewriteVoiceMarketingText(SOURCE, 0, {})).rejects.toThrow();
  });
  it('لا يسرّب المفتاح في الخطأ', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
    const promise = rewriteVoiceMarketingText(SOURCE, 0, { groqApiKey: 'super-secret-rewrite', fetchImpl });
    await expect(promise).rejects.not.toThrow('super-secret-rewrite');
  });
});
