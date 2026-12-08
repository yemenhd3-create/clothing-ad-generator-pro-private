// استدعاء النموذج النصي المجاني لإعادة صياغة إعلان الصوت (Groq أولاً ثم Gemini).
// نفس نمط التفريغ: المفاتيح من بيئة الخادم أو مفتاح جهاز المستخدم، لا تُحفظ
// ولا تُكتب في السجلات، وأي نص لا يجتاز مدقق الحقائق يُرفض ويُرمى.

import { parseVoiceTranscript } from '@shared/voiceFields';
import { ensureAndroidSafeEmoji, stripAssistantArtifacts } from '@shared/marketingText';
import {
  buildVoiceRewriteUserPrompt,
  parseVoiceRewriteResponse,
  validateVoiceRewrite,
  VOICE_REWRITE_MAX_OUTPUT_CHARS,
  VOICE_REWRITE_SYSTEM_PROMPT,
} from '@shared/voiceRewrite';

export const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const DEFAULT_GROQ_TEXT_MODEL = 'llama-3.1-8b-instant';
export const DEFAULT_GEMINI_REWRITE_MODEL = 'gemini-2.0-flash';
const REWRITE_TIMEOUT_MS = 15_000;
const REWRITE_MAX_TOKENS = 400;

export class VoiceRewriteError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export interface VoiceRewriteDeps {
  groqApiKey?: string;
  groqModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  /** للحقن في الاختبارات. */
  fetchImpl?: typeof fetch;
}

export interface VoiceRewriteResult {
  text: string;
  provider: 'groq' | 'gemini';
  /** نص الكلام بعد تصحيح الإملاء إن اختلف عن الأصل، ليظهر في البطاقة. */
  correctedSource?: string;
}

/** تنظيف دفاعي لمخرجات النموذج الخام: بلا نجوم تنسيق ولا اقتباسات خارجية. */
function cleanAiRaw(text: string): string {
  return text
    .replace(/\*/g, '')
    .replace(/~/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** يفك إجابة النموذج ويدقق الإعلان (والتصحيح أيضاً) على حقائق الكلام الأصلي. */
function processModelResponse(raw: string, fields: ReturnType<typeof parseVoiceTranscript>, sourceText: string): { text: string; correctedSource?: string } {
  const parsed = parseVoiceRewriteResponse(cleanAiRaw(raw));
  // الإعلان وحده: بلا كلام مساعد، بلا محارف تالفة، وبلا رموز تظهر كمربعات على أندرويد.
  const marketing = ensureAndroidSafeEmoji(
    stripAssistantArtifacts(parsed.marketing.replace(/^["'`]+|["'`]+$/g, ''))
  ).trim().slice(0, VOICE_REWRITE_MAX_OUTPUT_CHARS);
  const check = validateVoiceRewrite(fields, marketing, sourceText);
  if (!check.ok) {
    throw new VoiceRewriteError(`النص أسقط أو اختلق: ${[...check.missing, ...check.invented].join('، ')}`);
  }
  // التصحيح لا يُقبل إلا إذا بقي أميناً للحقائق؛ غير ذلك نُبقي نص الكلام كما هو.
  let correctedSource: string | undefined;
  if (parsed.corrected && parsed.corrected !== sourceText.trim()) {
    const corrected = ensureAndroidSafeEmoji(stripAssistantArtifacts(parsed.corrected)).slice(0, 2000);
    const correctedCheck = validateVoiceRewrite(fields, corrected, sourceText, { forTranscript: true });
    if (correctedCheck.ok) correctedSource = corrected;
  }
  return { text: marketing, correctedSource };
}

async function callGroq(prompt: string, model: string, apiKey: string, fetchImpl: typeof fetch): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REWRITE_TIMEOUT_MS);
  try {
    const response = await fetchImpl(GROQ_CHAT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        max_tokens: REWRITE_MAX_TOKENS,
        messages: [
          { role: 'system', content: VOICE_REWRITE_SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new VoiceRewriteError(`رفض Groq الطلب (${response.status})`, response.status);
    const payload = await response.json().catch(() => null) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;
    const text = payload?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new VoiceRewriteError('رد Groq فارغ');
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGemini(prompt: string, model: string, apiKey: string, fetchImpl: typeof fetch): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REWRITE_TIMEOUT_MS);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${VOICE_REWRITE_SYSTEM_PROMPT}\n\n${prompt}` }] }],
        generationConfig: { temperature: 0.8, maxOutputTokens: REWRITE_MAX_TOKENS },
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new VoiceRewriteError(`رفض Gemini الطلب (${response.status})`, response.status);
    const payload = await response.json().catch(() => null) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    } | null;
    const text = (payload?.candidates?.[0]?.content?.parts ?? []).map(part => part.text ?? '').join('').trim();
    if (!text) throw new VoiceRewriteError('رد Gemini فارغ');
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * يعيد صياغة مواصفات الإعلان بالنموذج النصي المجاني مع تدقيق الحقائق.
 * Groq أولاً عند وجود مفتاحه ثم Gemini. يرمي VoiceRewriteError عند فشل
 * المزودين أو فشل التدقيق، ليستبدل الموجه المحلي النص بالقالب.
 */
export async function rewriteVoiceMarketingText(
  sourceText: string,
  styleIndex: number,
  deps: VoiceRewriteDeps,
): Promise<VoiceRewriteResult> {
  const fields = parseVoiceTranscript(sourceText);
  const prompt = buildVoiceRewriteUserPrompt(fields, styleIndex, sourceText);
  const fetchImpl = deps.fetchImpl ?? fetch;
  let lastError: unknown = new VoiceRewriteError('لا يوجد مفتاح نموذج نصي');

  if (deps.groqApiKey) {
    try {
      const { text, correctedSource } = processModelResponse(await callGroq(prompt, deps.groqModel || DEFAULT_GROQ_TEXT_MODEL, deps.groqApiKey, fetchImpl), fields, sourceText);
      return { text, provider: 'groq', correctedSource };
    } catch (error) {
      lastError = error;
    }
  }

  if (deps.geminiApiKey) {
    try {
      const { text, correctedSource } = processModelResponse(await callGemini(prompt, deps.geminiModel || DEFAULT_GEMINI_REWRITE_MODEL, deps.geminiApiKey, fetchImpl), fields, sourceText);
      return { text, provider: 'gemini', correctedSource };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new VoiceRewriteError('تعذرت إعادة الصياغة');
}
