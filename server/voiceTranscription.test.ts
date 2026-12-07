import { describe, expect, it, vi } from 'vitest';
import { transcribeVoiceAudio, GROQ_TRANSCRIPTION_URL } from './voiceTranscription';

const AUDIO = Buffer.from('fake-opus-audio');

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('transcribeVoiceAudio', () => {
  it('يرسل لـ Groq أولاً بالنموذج واللغة الصحيحين', async () => {
    const fetchImpl = vi.fn(async (url: unknown) => {
      expect(String(url)).toBe(GROQ_TRANSCRIPTION_URL);
      return jsonResponse(200, { text: 'بحداشر ألف' });
    }) as unknown as typeof fetch;
    const result = await transcribeVoiceAudio(AUDIO, 'audio/webm', { groqApiKey: 'g', fetchImpl });
    expect(result).toEqual({ text: 'بحداشر ألف', provider: 'groq' });
    const init = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit;
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    expect(form.get('model')).toBe('whisper-large-v3-turbo');
    expect(form.get('language')).toBe('ar');
    expect((form.get('file') as File).name).toBe('voice.webm');
  });

  it('يعود إلى Gemini عند غياب مفتاح Groq', async () => {
    const fetchImpl = vi.fn(async (url: unknown) => {
      expect(String(url)).toContain('generativelanguage.googleapis.com');
      expect(String(url)).toContain('gemini-2.0-flash');
      return jsonResponse(200, { candidates: [{ content: { parts: [{ text: 'مقاسات 24 26' }] } }] });
    }) as unknown as typeof fetch;
    const result = await transcribeVoiceAudio(AUDIO, 'audio/webm', { geminiApiKey: 'x', fetchImpl });
    expect(result).toEqual({ text: 'مقاسات 24 26', provider: 'gemini' });
  });

  it('يجرّب Gemini عند فشل Groq ثم يرمي خطأ 429 المفهوم عند فشلهما', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(429, {})) as unknown as typeof fetch;
    await expect(transcribeVoiceAudio(AUDIO, 'audio/webm', { groqApiKey: 'g', geminiApiKey: 'x', fetchImpl }))
      .rejects.toThrow('الحد المجاني');
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(2);
  });

  it('يرمي خطأ تهيئة عند غياب المفتاحين', async () => {
    await expect(transcribeVoiceAudio(AUDIO, 'audio/webm', {})).rejects.toThrow('غير مهيأ');
  });

  it('يرفض التسجيل الفارغ', async () => {
    await expect(transcribeVoiceAudio(Buffer.alloc(0), 'audio/webm', { groqApiKey: 'g' })).rejects.toThrow('فارغ');
  });

  it('لا يمرر المفتاح في رسالة الخطأ', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(401, {})) as unknown as typeof fetch;
    const promise = transcribeVoiceAudio(AUDIO, 'audio/webm', { groqApiKey: 'super-secret-key', fetchImpl });
    await expect(promise).rejects.toThrow('غير مقبول');
    await expect(promise).rejects.not.toThrow('super-secret-key');
  });
});
