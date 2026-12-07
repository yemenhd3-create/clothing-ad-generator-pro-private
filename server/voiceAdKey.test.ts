import { describe, expect, it, vi, beforeEach } from 'vitest';
import { identifyVoiceAdKeyProvider, maskVoiceAdKey } from '@shared/voiceAdKey';
import type { TrpcContext } from './_core/context';

const transcribeMock = vi.hoisted(() => vi.fn());

vi.mock('./voiceTranscription', () => {
  class VoiceTranscriptionError extends Error {
    status?: number;
    constructor(message: string, status?: number) {
      super(message);
      this.status = status;
    }
  }
  return { transcribeVoiceAudio: transcribeMock, VoiceTranscriptionError };
});
vi.mock('./personalWorkspace', async importOriginal => {
  const actual = await importOriginal<typeof import('./personalWorkspace')>();
  return { ...actual, getUserAccess: async () => ({ exists: true, isDisabled: false }) };
});
vi.mock('./aiQuotaGate', async importOriginal => {
  const actual = await importOriginal<typeof import('./aiQuotaGate')>();
  return { ...actual, logAiUsage: async () => undefined };
});

const { appRouter } = await import('./routers');

let userId = 900_000;
function createContext(): TrpcContext {
  userId += 1;
  return {
    user: { id: userId, openId: `test-${userId}`, name: 'اختبار' } as TrpcContext['user'],
    req: { protocol: 'https', headers: {} } as TrpcContext['req'],
    res: { cookie: () => undefined, clearCookie: () => undefined } as TrpcContext['res'],
  };
}

const AUDIO_BASE64 = Buffer.from('fake-audio').toString('base64');

describe('voice ad key helpers', () => {
  it('يتعرف إلى صيغتي Groq وGemini ويرفض غيرهما', () => {
    expect(identifyVoiceAdKeyProvider(`gsk_${'a'.repeat(20)}`)).toBe('groq');
    expect(identifyVoiceAdKeyProvider(`AIza${'b'.repeat(30)}`)).toBe('gemini');
    expect(identifyVoiceAdKeyProvider('sk-or-v1-abc')).toBeNull();
    expect(identifyVoiceAdKeyProvider('  ')).toBeNull();
  });

  it('القناع يظهر آخر أربعة محارف فقط', () => {
    const key = `gsk_${'x'.repeat(20)}wxyz`;
    const masked = maskVoiceAdKey(key);
    expect(masked).toBe('••••wxyz');
    expect(masked).not.toContain('gsk_');
  });
});

describe('voice.transcribe مع مفتاح الجهاز', () => {
  beforeEach(() => transcribeMock.mockReset());

  it('يفضّل مفتاح Groq القادم من الجهاز على مفتاح البيئة', async () => {
    process.env.GROQ_API_KEY = 'gsk_serverenv';
    transcribeMock.mockResolvedValueOnce({ text: 'نص', provider: 'groq' });
    const deviceKey = `gsk_${'d'.repeat(24)}`;
    const caller = appRouter.createCaller(createContext());
    await caller.voice.transcribe({ audioBase64: AUDIO_BASE64, mimeType: 'audio/webm', deviceTranscriptionKey: deviceKey });
    expect(transcribeMock).toHaveBeenCalledTimes(1);
    const deps = transcribeMock.mock.calls[0][2];
    expect(deps.groqApiKey).toBe(deviceKey);
    delete process.env.GROQ_API_KEY;
  });

  it('يضع مفتاح Gemini القادم من الجهاز في خانته ويُبقي مفتاح Groq البيئي أولاً', async () => {
    process.env.GROQ_API_KEY = 'gsk_serverenv';
    transcribeMock.mockResolvedValueOnce({ text: 'نص', provider: 'gemini' });
    const deviceKey = `AIza${'e'.repeat(30)}`;
    const caller = appRouter.createCaller(createContext());
    await caller.voice.transcribe({ audioBase64: AUDIO_BASE64, mimeType: 'audio/webm', deviceTranscriptionKey: deviceKey });
    const deps = transcribeMock.mock.calls[0][2];
    expect(deps.geminiApiKey).toBe(deviceKey);
    expect(deps.groqApiKey).toBe('gsk_serverenv');
    delete process.env.GROQ_API_KEY;
  });

  it('يعمل بمفاتيح البيئة وحدها عند غياب مفتاح الجهاز', async () => {
    process.env.GEMINI_API_KEY = 'AIza_serverenv';
    transcribeMock.mockResolvedValueOnce({ text: 'نص', provider: 'gemini' });
    const caller = appRouter.createCaller(createContext());
    await caller.voice.transcribe({ audioBase64: AUDIO_BASE64, mimeType: 'audio/webm' });
    const deps = transcribeMock.mock.calls[0][2];
    expect(deps.geminiApiKey).toBe('AIza_serverenv');
    expect(deps.groqApiKey).toBeUndefined();
    delete process.env.GEMINI_API_KEY;
  });

  it('يرفض صيغة غير معروفة برسالة توجّه للوحة المطور ولا يستدعي التفريغ', async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.voice.transcribe({ audioBase64: AUDIO_BASE64, mimeType: 'audio/webm', deviceTranscriptionKey: 'totally-unknown-key' }))
      .rejects.toThrow('صيغة مفتاح إعلان الصوت غير معروفة');
    expect(transcribeMock).not.toHaveBeenCalled();
  });

  it('عند رفض الموفّر لمفتاح الجهاز توجّه الرسالة لاستبداله ولا تسرّب قيمته', async () => {
    const { VoiceTranscriptionError } = await import('./voiceTranscription');
    const deviceKey = `gsk_${'f'.repeat(24)}`;
    transcribeMock.mockRejectedValueOnce(new VoiceTranscriptionError('مفتاح التفريغ الصوتي غير مقبول. راجع إعداد الخادم.', 401));
    const caller = appRouter.createCaller(createContext());
    const promise = caller.voice.transcribe({ audioBase64: AUDIO_BASE64, mimeType: 'audio/webm', deviceTranscriptionKey: deviceKey });
    await expect(promise).rejects.toThrow('مفتاح إعلان الصوت المحفوظ في جوالك مرفوض');
    await expect(promise).rejects.not.toThrow(deviceKey);
  });
});
