// التفريغ الصوتي المجاني للنسخة الصوتية.
// Groq whisper-large-v3-turbo أولاً (خطة مجانية دائمة)، ثم Gemini احتياطياً إن لم يوجد مفتاح Groq.
// المفاتيح تأتي من متغيرات بيئة الخادم فقط، ولا تُرسل للمتصفح ولا تُحفظ في الكود.
// لا يُحفظ أي صوت: التسجيل يعيش في ذاكرة الخادم لحظة التفريغ فقط ثم يُرمى.

export type VoiceTranscriptionProvider = 'groq' | 'gemini';

export interface VoiceTranscriptionResult {
  text: string;
  provider: VoiceTranscriptionProvider;
}

export interface VoiceTranscriptionDeps {
  groqApiKey?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  /** للحقن في الاختبارات. */
  fetchImpl?: typeof fetch;
}

export const GROQ_TRANSCRIPTION_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';
export const DEFAULT_GEMINI_VOICE_MODEL = 'gemini-2.0-flash';

/** مفردات تساعد النموذج على الأرقام والألوان والمقاسات في إعلانات الملابس. */
export const ARABIC_CLOTHING_PROMPT =
  'إعلان ملابس يمني: الأسعار بالألف ريال مثل حداشر ألف وخمسة آلاف، ألوان، مقاسات أرقام، عمر بالسنوات، أسماء قطع مثل طقم وفستان وعباية، وأكواد قطع مثل E193.';

class VoiceTranscriptionError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

function mapProviderError(status: number): VoiceTranscriptionError {
  if (status === 429) return new VoiceTranscriptionError('تجاوزنا الحد المجاني للتفريغ مؤقتاً. انتظر دقيقة ثم أعد المحاولة.', status);
  if (status === 401 || status === 403) return new VoiceTranscriptionError('مفتاح التفريغ الصوتي غير مقبول. راجع إعداد الخادم.', status);
  if (status === 413) return new VoiceTranscriptionError('التسجيل أطول من الحد المجاني. سجّل مقطعاً أقصر.', status);
  if (status >= 500) return new VoiceTranscriptionError('خدمة التفريغ المجانية مشغولة الآن. أعد المحاولة بعد قليل.', status);
  return new VoiceTranscriptionError(`تعذر تفريغ الصوت الآن (رمز ${status}). أعد المحاولة.`, status);
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes('mp4') || mimeType.includes('aac')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  if (mimeType.includes('wav')) return 'wav';
  return 'webm';
}

async function transcribeWithGroq(audio: Buffer, mimeType: string, apiKey: string, fetchImpl: typeof fetch): Promise<string> {
  const type = mimeType || 'audio/webm';
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type }), `voice.${extensionFor(type)}`);
  form.append('model', GROQ_WHISPER_MODEL);
  form.append('language', 'ar');
  form.append('response_format', 'json');
  form.append('prompt', ARABIC_CLOTHING_PROMPT);

  const response = await fetchImpl(GROQ_TRANSCRIPTION_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!response.ok) throw mapProviderError(response.status);
  const payload = await response.json().catch(() => null) as { text?: string } | null;
  const text = payload?.text?.trim();
  if (!text) throw new VoiceTranscriptionError('وصل تفريغ فارغ. تحدث بوضوح وأعد المحاولة.');
  return text;
}

async function transcribeWithGemini(audio: Buffer, mimeType: string, apiKey: string, model: string, fetchImpl: typeof fetch): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: 'فرّغ التسجيل الصوتي العربي التالي إلى نص حرفي بالعربية فقط، بلا شرح ولا تنسيق ولا تعليق إضافي.' },
          { inline_data: { mime_type: mimeType || 'audio/webm', data: audio.toString('base64') } },
        ],
      }],
    }),
  });
  if (!response.ok) throw mapProviderError(response.status);
  const payload = await response.json().catch(() => null) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  } | null;
  const text = (payload?.candidates?.[0]?.content?.parts ?? [])
    .map(part => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new VoiceTranscriptionError('وصل تفريغ فارغ. تحدث بوضوح وأعد المحاولة.');
  return text;
}

/**
 * يفرّغ الصوت إلى نص عربي. Groq أولاً عند وجود مفتاحه، وGemini احتياطياً
 * عند غياب مفتاح Groq أو فشله. يرمي خطأً برسالة عربية مفهومة عند الفشل الكامل.
 */
export async function transcribeVoiceAudio(
  audio: Buffer,
  mimeType: string,
  deps: VoiceTranscriptionDeps,
): Promise<VoiceTranscriptionResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  if (!audio || audio.length === 0) throw new VoiceTranscriptionError('وصل تسجيل فارغ. سجّل من جديد.');

  let groqError: VoiceTranscriptionError | null = null;
  if (deps.groqApiKey) {
    try {
      const text = await transcribeWithGroq(audio, mimeType, deps.groqApiKey, fetchImpl);
      return { text, provider: 'groq' };
    } catch (error) {
      groqError = error instanceof VoiceTranscriptionError ? error : new VoiceTranscriptionError('تعذر تفريغ الصوت الآن. أعد المحاولة.');
    }
  }

  if (deps.geminiApiKey) {
    try {
      const text = await transcribeWithGemini(audio, mimeType, deps.geminiApiKey, deps.geminiModel || DEFAULT_GEMINI_VOICE_MODEL, fetchImpl);
      return { text, provider: 'gemini' };
    } catch (error) {
      if (error instanceof VoiceTranscriptionError) throw error;
      throw new VoiceTranscriptionError('تعذر تفريغ الصوت الآن. أعد المحاولة.');
    }
  }

  if (groqError) throw groqError;
  throw new VoiceTranscriptionError('التفريغ الصوتي غير مهيأ بعد على الخادم. راجع إعداد مفاتيح التفريغ.');
}

export { VoiceTranscriptionError };
