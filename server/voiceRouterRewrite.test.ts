import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrpcContext } from './_core/context';

const rewriteMock = vi.hoisted(() => vi.fn());

vi.mock('./voiceRewrite', () => ({ rewriteVoiceMarketingText: rewriteMock }));
vi.mock('./personalWorkspace', async importOriginal => {
  const actual = await importOriginal<typeof import('./personalWorkspace')>();
  return { ...actual, getUserAccess: async () => ({ exists: true, isDisabled: false }) };
});
vi.mock('./aiQuotaGate', async importOriginal => {
  const actual = await importOriginal<typeof import('./aiQuotaGate')>();
  return { ...actual, logAiUsage: async () => undefined };
});

const { appRouter } = await import('./routers');

let userId = 800_000;
function createContext(): TrpcContext {
  userId += 1;
  return {
    user: { id: userId, openId: `test-${userId}`, name: 'اختبار' } as TrpcContext['user'],
    req: { protocol: 'https', headers: {} } as TrpcContext['req'],
    res: { cookie: () => undefined, clearCookie: () => undefined } as TrpcContext['res'],
  };
}

const SOURCE = 'فستان بناتي السعر ٥ الف ريال خصم ٢٠% الالوان الاصفر والاسود المقاسات متوسط وكبير الكمية ٥٠ قطعة';

describe('voice.rewriteMarketing', () => {
  beforeEach(() => rewriteMock.mockReset());

  it('يمرر مفتاح Groq القادم من الجهاز إلى الاستدعاء ويرجع التصحيح', async () => {
    delete process.env.GROQ_API_KEY;
    rewriteMock.mockResolvedValueOnce({ text: 'إعلان', provider: 'groq', correctedSource: 'كلام مصحح' });
    const deviceKey = `gsk_${'d'.repeat(24)}`;
    const result = await appRouter.createCaller(createContext()).voice.rewriteMarketing({ sourceText: SOURCE, styleIndex: 1, deviceTextKey: deviceKey });
    expect(result).toEqual({ text: 'إعلان', source: 'ai', correctedSource: 'كلام مصحح' });
    const deps = rewriteMock.mock.calls[0][2];
    expect(deps.groqApiKey).toBe(deviceKey);
    expect(rewriteMock.mock.calls[0][1]).toBe(1);
  });

  it('يرجع القالب المحلي بنفس الحقائق عند فشل النموذج', async () => {
    rewriteMock.mockRejectedValueOnce(new Error('no keys'));
    const result = await appRouter.createCaller(createContext()).voice.rewriteMarketing({ sourceText: SOURCE, styleIndex: 0 });
    expect(result.source).toBe('template');
    expect(result.text).toContain('5000');
    expect(result.text).toContain('20');
    expect(result.text).toContain('50');
    expect(result.correctedSource).toBeNull();
  });

  it('يرفض صيغة مفتاح جهاز غير معروفة قبل أي استدعاء', async () => {
    await expect(appRouter.createCaller(createContext()).voice.rewriteMarketing({ sourceText: SOURCE, deviceTextKey: 'sk-or-v1-nope' }))
      .rejects.toThrow('صيغة مفتاح');
    expect(rewriteMock).not.toHaveBeenCalled();
  });
});
