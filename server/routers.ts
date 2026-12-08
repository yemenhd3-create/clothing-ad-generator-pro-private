import { createOfflineLeaseToken } from "./offlineToken";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { developerProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { authenticateDeveloper } from "./developerAuth";
import { clientKeyFromRequest, developerLoginLimiter } from "./developerLoginLimiter";
import { DEVELOPER_SESSION_COOKIE, DEVELOPER_SESSION_MAX_AGE_MS, isDeveloperSession, issueDeveloperSession } from './developerSession';
import { checkDeveloperProvider, deleteDeveloperProvider, listDeveloperProviders, saveDeveloperProvider, verifyConnectedLeaderProvider } from './developerProviders';
import { getActiveProviderCooldowns, resetProviderCooldown, clearAllProviderCooldowns } from './aiProviderErrors';
import { inspectPrivateKeyBatch } from './privateKeyInspector';
import { removeBackgroundFromProduct, runProductToModelTryOn } from './tryOn';
import { generateMarketingTextWithFallback } from './marketingText';
import { checkAiQuota, deductAiQuota, getUserAiQuotaStatus, listAiUsageLogs, logAiUsage, AI_FEATURE_COSTS } from './aiQuotaGate';
import { generateLocalMarketingText, resolveMarketingTextPreferences } from '../shared/marketingText';
import { transcribeVoiceAudio, VoiceTranscriptionError } from './voiceTranscription';
import { rewriteVoiceMarketingText } from './voiceRewrite';
import { parseVoiceTranscript } from '@shared/voiceFields';
import { buildVoiceMarketingText } from '@shared/voiceMarketing';
import { identifyVoiceAdKeyProvider, MAX_VOICE_AD_KEY_LENGTH, MIN_VOICE_AD_KEY_LENGTH } from '@shared/voiceAdKey';
import { checkVoiceRateLimit, checkVoiceRewriteRateLimit } from './voiceRateLimit';
import { parseMerchantCommands } from '@shared/merchantAssistant';
import { resolveLocalLeaderPlan } from '@shared/localLeader';

import { getConnectedLeaderReply } from './connectedLeader';
import { createAccessCode, listAccessCodes, redeemAccessCode, revokeAccessCode, rechargeAccessCodeCredits, resetAccessCodeDailyLimit, updateAccessCodeAiLimits } from './accessCodes';
import { getUserByOpenId } from './db';
import { sdk } from './_core/sdk';
import {
  createUserMessage,
  getActiveAnnouncement,
  getUserAccess,
  listAnnouncements,
  listDeveloperMessages,
  listPersonalUsers,
  saveAnnouncement,
  getProjectAccessSettings,
  setProjectLoginRequired,
  setProjectRegistrationOpen,
  setProjectOfflineGraceHours,
  setPersonalUserAccess,
  touchUserPresence,
  updateUserMessageStatus,
} from './personalWorkspace';

async function assertPersonalUserIsActive(userId: number) {
  const access = await getUserAccess(userId);
  if (!access.exists || access.isDisabled) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'تم إيقاف هذا الحساب من مساحة المشروع الشخصية. تواصل مع المطور إذا كان ذلك غير متوقع.' });
  }
  return access;
}

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  developer: router({
    login: publicProcedure
      .input(z.object({ username: z.string().min(1), password: z.string().min(1) }))
      .mutation(({ ctx, input }) => {
        const clientKey = clientKeyFromRequest(ctx.req);
        const waitSeconds = developerLoginLimiter.retryAfterSeconds(clientKey);
        if (waitSeconds > 0) {
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `محاولات كثيرة خاطئة. انتظر ${Math.ceil(waitSeconds / 60)} دقيقة ثم أعد المحاولة.` });
        }
        if (!authenticateDeveloper(input.username, input.password)) {
          developerLoginLimiter.recordFailure(clientKey);
          throw new TRPCError({ code: "UNAUTHORIZED", message: "بيانات المطور غير صحيحة" });
        }
        developerLoginLimiter.recordSuccess(clientKey);
        const sessionToken = issueDeveloperSession();
        ctx.res.cookie(DEVELOPER_SESSION_COOKIE, sessionToken, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: DEVELOPER_SESSION_MAX_AGE_MS,
        });
        return { authenticated: true, success: true, token: sessionToken } as const;
      }),
    status: publicProcedure.query(({ ctx }) => ({ authenticated: isDeveloperSession(ctx.req) })),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(DEVELOPER_SESSION_COOKIE, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
    providers: router({
      list: developerProcedure.query(() => listDeveloperProviders()),
      save: developerProcedure
        .input(z.object({
          id: z.string().uuid().optional(),
          name: z.string().min(1).max(120),
          baseUrl: z.string().url().max(500),
          model: z.string().min(1).max(160),
          apiKey: z.string().min(1).optional(),
          enabled: z.boolean(),
        }))
        .mutation(({ input }) => saveDeveloperProvider(input)),
      check: developerProcedure.input(z.object({ id: z.string().uuid() })).mutation(({ input }) => checkDeveloperProvider(input.id)),
      verifyLeader: developerProcedure.input(z.object({ id: z.string().uuid() })).mutation(({ input }) => verifyConnectedLeaderProvider(input.id)),
      remove: developerProcedure.input(z.object({ id: z.string().uuid() })).mutation(({ input }) => deleteDeveloperProvider(input.id)),
      cooldowns: developerProcedure.query(() => getActiveProviderCooldowns()),
      resetCooldown: developerProcedure
        .input(z.object({ id: z.string().min(1) }))
        .mutation(({ input }) => {
          resetProviderCooldown(input.id);
          return { success: true, id: input.id };
        }),
      clearAllCooldowns: developerProcedure
        .mutation(() => {
          clearAllProviderCooldowns();
          return { success: true };
        }),
    }),
    privateKeyChat: router({
      inspectBatch: developerProcedure
        .input(z.object({ rawKeys: z.string().trim().min(1).max(12_000) }).strict())
        .mutation(({ input }) => inspectPrivateKeyBatch(input.rawKeys)),
    }),
    personal: router({
      announcements: developerProcedure.query(() => listAnnouncements()),
      saveAnnouncement: developerProcedure
        .input(z.object({ id: z.number().int().positive().optional(), message: z.string().trim().min(1).max(1200), isActive: z.boolean() }))
        .mutation(({ input }) => saveAnnouncement(input)),
      messages: developerProcedure.query(() => listDeveloperMessages()),
      updateMessageStatus: developerProcedure
        .input(z.object({ id: z.number().int().positive(), status: z.enum(['new', 'read', 'archived']) }))
        .mutation(({ input }) => updateUserMessageStatus(input.id, input.status)),
      users: developerProcedure.query(() => listPersonalUsers()),
      setUserAccess: developerProcedure
        .input(z.object({ id: z.number().int().positive(), isDisabled: z.boolean() }))
        .mutation(({ input }) => setPersonalUserAccess(input.id, input.isDisabled)),
      accessSettings: developerProcedure.query(() => getProjectAccessSettings()),
      setLoginRequired: developerProcedure
        .input(z.object({ loginRequired: z.boolean() }))
        .mutation(({ input }) => setProjectLoginRequired(input.loginRequired)),
      setRegistrationOpen: developerProcedure
        .input(z.object({ registrationOpen: z.boolean() }))
        .mutation(({ input }) => setProjectRegistrationOpen(input.registrationOpen)),
      setOfflineGraceHours: developerProcedure
        .input(z.object({ hours: z.number().int().min(0).max(720) }))
        .mutation(({ input }) => setProjectOfflineGraceHours(input.hours)),
      aiQuota: router({
        recharge: developerProcedure
          .input(z.object({ id: z.number().int().positive(), credits: z.number().int().positive() }))
          .mutation(({ input }) => rechargeAccessCodeCredits(input.id, input.credits)),
        resetDaily: developerProcedure
          .input(z.object({ id: z.number().int().positive() }))
          .mutation(({ input }) => resetAccessCodeDailyLimit(input.id)),
        updateLimits: developerProcedure
          .input(z.object({
            id: z.number().int().positive(),
            aiCreditsTotal: z.number().int().optional(),
            aiDailyLimit: z.number().int().optional(),
          }))
          .mutation(({ input }) => updateAccessCodeAiLimits(input.id, input)),
        logs: developerProcedure
          .input(z.object({ limit: z.number().int().positive().max(200).optional() }))
          .query(({ input }) => listAiUsageLogs(input.limit)),
      }),
      accessCodes: router({
        list: developerProcedure.query(() => listAccessCodes()),
        create: developerProcedure
          .input(z.object({
            label: z.string().trim().min(1).max(120),
            expiresAt: z.number().int().positive().optional(),
            maxUses: z.number().int().positive().max(1_000_000).optional(),
            aiCreditsTotal: z.number().int().min(-1).max(1_000_000).optional(),
            aiDailyLimit: z.number().int().min(-1).max(100_000).optional(),
          }))
          .mutation(({ input }) => createAccessCode({
            label: input.label,
            expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
            maxUses: input.maxUses,
            aiCreditsTotal: input.aiCreditsTotal,
            aiDailyLimit: input.aiDailyLimit,
          })),
        revoke: developerProcedure
          .input(z.object({ id: z.number().int().positive() }))
          .mutation(({ input }) => revokeAccessCode(input.id)),
      }),
    }),
  }),
  projectAccess: router({
    mode: publicProcedure.query(async () => getProjectAccessSettings()),
  }),
  accessCodes: router({
    redeem: publicProcedure
      .input(z.object({ code: z.string().trim().min(12).max(80) }))
      .mutation(async ({ ctx, input }) => {
        const settings = await getProjectAccessSettings();
        if (!settings.registrationOpen) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'التسجيل الجديد متوقف حالياً من لوحة المطور.' });
        }
        const redeemed = await redeemAccessCode(input.code);
        const remainingMs = redeemed.expiresAt
          ? Math.max(1_000, redeemed.expiresAt.getTime() - Date.now())
          : undefined;
        const remainingHours = remainingMs ? Math.ceil(remainingMs / (3600 * 1000)) : 24 * 365;
        const token = await sdk.createSessionToken(redeemed.openId, { name: redeemed.name, expiresInMs: remainingMs });
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: remainingMs,
        });

        const user = await getUserByOpenId(redeemed.openId);
        let offlineLeaseToken: string | undefined = undefined;
        if (user?.id) {
          try {
            offlineLeaseToken = await createOfflineLeaseToken(user.id, Math.min(remainingHours, 720));
          } catch (e) {
            console.warn('[Offline Lease] Failed to create offline lease on redeem:', e);
          }
        }

        return {
          success: true,
          token,
          user: user ?? null,
          expiresAt: redeemed.expiresAt ? redeemed.expiresAt.toISOString() : null,
          offlineLeaseToken,
          graceHours: Math.min(remainingHours, 720),
        } as const;
      }),
  }),
  personal: router({
    access: protectedProcedure.query(async ({ ctx }) => assertPersonalUserIsActive(ctx.user.id)),
    heartbeat: protectedProcedure
      .mutation(async ({ ctx }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const presence = await touchUserPresence(ctx.user.id);
        const settings = await getProjectAccessSettings();
        const offlineLeaseToken = await createOfflineLeaseToken(ctx.user.id, settings.offlineGraceHours);
        return { ...presence, offlineLeaseToken };
      }),
    aiQuota: protectedProcedure.query(async ({ ctx }) => {
      await assertPersonalUserIsActive(ctx.user.id);
      return getUserAiQuotaStatus(ctx.user.id);
    }),
    announcement: protectedProcedure.query(async ({ ctx }) => {
      await assertPersonalUserIsActive(ctx.user.id);
      return getActiveAnnouncement();
    }),
    sendMessage: protectedProcedure
      .input(z.object({ message: z.string().trim().min(1).max(1200) }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        return createUserMessage({ userId: ctx.user.id, message: input.message });
      }),
  }),
  leader: router({
    connected: protectedProcedure
      .input(z.object({
        message: z.string().trim().min(1).max(1_200),
        requestId: z.string().max(64).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const quotaCheck = await checkAiQuota({ userId: ctx.user.id, feature: 'connected_leader', cost: AI_FEATURE_COSTS.connected_leader });

        if (!quotaCheck.allowed) {
          const local = resolveLocalLeaderPlan(input.message, parseMerchantCommands(input.message));
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'connected_leader',
            provider: 'local',
            model: 'local-leader',
            status: quotaCheck.reason === 'daily_limit_exceeded' || quotaCheck.reason === 'credits_exhausted' ? 'quota_exceeded' : 'fallback_local',
          });
          return {
            reply: quotaCheck.message ? `${quotaCheck.message} (القائد المحلي: ${local.reply})` : `تعذر الوصول إلى القائد المتصل، القائد المحلي: ${local.reply}`,
            source: 'local-fallback' as const,
            usedFallback: true,
          };
        }

        const startTime = Date.now();
        const reply = await getConnectedLeaderReply(input.message);
        const duration = Date.now() - startTime;

        if (reply.source !== 'local-fallback') {
          await deductAiQuota({ accessCodeId: quotaCheck.accessCodeId, credits: AI_FEATURE_COSTS.connected_leader, requestId: input.requestId });
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'connected_leader',
            provider: reply.source,
            model: reply.source,
            status: 'success',
            responseTimeMs: duration,
          });
        } else {
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'connected_leader',
            provider: 'local',
            model: 'local-leader',
            status: 'fallback_local',
            responseTimeMs: duration,
          });
        }

        return reply;
      }),
  }),
  tryOn: router({
    run: protectedProcedure
      .input(z.object({
        productImageData: z.string().startsWith('data:image/').max(12_000_000),
        aspectRatio: z.enum(['4:5', '9:16']),
        presentation: z.enum(['women-fashion', 'men-fashion', 'kids-fashion', 'accessories']),
        pose: z.enum(['studio-standing', 'lifestyle-standing']),
        consent: z.literal(true),
        consentVersion: z.literal('tryon-v1'),
        requestId: z.string().max(64).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const quotaCheck = await checkAiQuota({
          userId: ctx.user.id,
          feature: 'try_on',
          cost: AI_FEATURE_COSTS.try_on,
        });

        if (!quotaCheck.allowed) {
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'try_on',
            provider: 'cloud',
            model: 'try-on-v1',
            status: 'quota_exceeded',
          });
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: quotaCheck.message || 'رصيد الذكاء الاصطناعي غير كافٍ لتوليد صورة الإعلان (يتطلب 10 كريدت).',
          });
        }

        const startTime = Date.now();
        const result = await runProductToModelTryOn(input.productImageData, input.aspectRatio, undefined, {
          presentation: input.presentation,
          pose: input.pose,
        });
        const duration = Date.now() - startTime;

        await deductAiQuota({
          accessCodeId: quotaCheck.accessCodeId,
          credits: AI_FEATURE_COSTS.try_on,
          requestId: input.requestId,
        });

        await logAiUsage({
          userId: ctx.user.id,
          accessCodeId: quotaCheck.accessCodeId,
          feature: 'try_on',
          provider: 'cloud',
          model: 'try-on-v1',
          status: 'success',
          responseTimeMs: duration,
        });

        return result;
      }),
    removeBackground: protectedProcedure
      .input(z.object({
        productImageData: z.string().startsWith('data:image/').max(12_000_000),
        requestId: z.string().max(64).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const quotaCheck = await checkAiQuota({
          userId: ctx.user.id,
          feature: 'remove_background',
          cost: AI_FEATURE_COSTS.remove_background,
        });

        if (!quotaCheck.allowed) {
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'remove_background',
            provider: 'cloud',
            model: 'bg-remove-v1',
            status: 'quota_exceeded',
          });
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: quotaCheck.message || 'رصيد الذكاء الاصطناعي غير كافٍ لمعالجة الصورة (يتطلب 5 كريدت).',
          });
        }

        const startTime = Date.now();
        const result = await removeBackgroundFromProduct(input.productImageData);
        const duration = Date.now() - startTime;

        await deductAiQuota({
          accessCodeId: quotaCheck.accessCodeId,
          credits: AI_FEATURE_COSTS.remove_background,
          requestId: input.requestId,
        });

        await logAiUsage({
          userId: ctx.user.id,
          accessCodeId: quotaCheck.accessCodeId,
          feature: 'remove_background',
          provider: 'cloud',
          model: 'bg-remove-v1',
          status: 'success',
          responseTimeMs: duration,
        });

        return result;
      }),
  }),

  marketingText: router({
    generate: protectedProcedure
      .input(z.object({
        details: z.object({
          productName: z.string().max(160),
          headline: z.string().max(220),
          discount: z.string().max(32),
          quantity: z.string().max(80),
          colors: z.array(z.string().max(80)).max(8),
          price: z.string().max(80),
          currency: z.string().max(32),
          features: z.array(z.string().max(160)).max(8),
          storeName: z.string().max(160),
          storePhone: z.string().max(80),
          storeLocation: z.string().max(160).optional().default(''),
          storeCategory: z.string().max(80).optional().default(''),
          marketingText: z.string().max(520),
          marketingPreferences: z.object({
            tone: z.enum(['exciting', 'persuasive', 'formal', 'playful']),
            length: z.enum(['concise', 'short', 'medium', 'long']),
            goal: z.enum(['purchase', 'inquiry', 'showcase']),
            format: z.enum(['whatsapp', 'plain']).optional(),
            campaign: z.enum(['professional', 'passion', 'persuasive', 'new-arrival', 'eid-fitr', 'eid-adha', 'festival', 'women']).optional(),
            emphasis: z.enum(['normal', 'bold', 'featured']).optional(),
            customInstructions: z.string().max(300).optional(),
          }).optional(),
        }),
        preferences: z.object({
          tone: z.enum(['exciting', 'persuasive', 'formal', 'playful']),
          length: z.enum(['concise', 'short', 'medium', 'long']),
          goal: z.enum(['purchase', 'inquiry', 'showcase']),
          format: z.enum(['whatsapp', 'plain']),
          campaign: z.enum(['professional', 'passion', 'persuasive', 'new-arrival', 'eid-fitr', 'eid-adha', 'festival', 'women']),
          emphasis: z.enum(['normal', 'bold', 'featured']),
          customInstructions: z.string().max(300).optional(),
        }),
        variant: z.number().int().min(0).max(20).optional(),
        requestId: z.string().max(64).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const quotaCheck = await checkAiQuota({ userId: ctx.user.id, feature: 'marketing_text', cost: AI_FEATURE_COSTS.marketing_text });

        if (!quotaCheck.allowed) {
          const resolvedPrefs = resolveMarketingTextPreferences(input.preferences || input.details.marketingPreferences);
          const local = generateLocalMarketingText({ ...input.details, marketingText: '', marketingPreferences: undefined }, resolvedPrefs, input.variant ?? 0);
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'marketing_text',
            provider: 'local',
            model: 'local-template',
            status: quotaCheck.reason === 'daily_limit_exceeded' || quotaCheck.reason === 'credits_exhausted' ? 'quota_exceeded' : 'fallback_local',
          });
          return {
            text: local.text,
            source: 'local-fallback' as const,
            message: quotaCheck.message || 'تم استخدام الصياغة المحلية لعدم توفر الرصيد السحابي.',
          };
        }

        const startTime = Date.now();
        const result = await generateMarketingTextWithFallback(
          { ...input.details, marketingText: '', marketingPreferences: undefined },
          input.preferences,
          input.variant
        );
        const duration = Date.now() - startTime;

        if (result.source === 'cloud') {
          await deductAiQuota({ accessCodeId: quotaCheck.accessCodeId, credits: AI_FEATURE_COSTS.marketing_text, requestId: input.requestId });
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'marketing_text',
            provider: result.provider || 'cloud',
            model: result.provider || 'cloud',
            status: 'success',
            responseTimeMs: duration,
          });
        } else {
          await logAiUsage({
            userId: ctx.user.id,
            accessCodeId: quotaCheck.accessCodeId,
            feature: 'marketing_text',
            provider: 'local',
            model: 'local-template',
            status: 'fallback_local',
            responseTimeMs: duration,
          });
        }

        return result;
      }),
  }),

  voice: router({
    transcribe: protectedProcedure
      .input(z.object({
        // 9 ملايين حرف Base64 تكفي لنحو 6.5MB صوت، أي أضعاف تسجيل الدقيقتين.
        audioBase64: z.string().min(8).max(9_000_000),
        mimeType: z.string().max(80),
        durationSeconds: z.number().int().min(0).max(180).optional(),
        // مفتاح «إعلان الصوت» الاختياري من جهاز المستخدم: يُفضَّل عند وجوده ثم يُرجع لمفاتيح البيئة.
        deviceTranscriptionKey: z.string().min(MIN_VOICE_AD_KEY_LENGTH).max(MAX_VOICE_AD_KEY_LENGTH).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        // حد بالساعة لكل مستخدم حتى لا يُستنزف مفتاح التفريغ المجاني.
        const limit = checkVoiceRateLimit(ctx.user.id);
        if (!limit.allowed) {
          const minutes = Math.max(1, Math.ceil((limit.retryAfterSeconds ?? 60) / 60));
          throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: `وصلت حد التجربة المجاني. أعد المحاولة بعد ${minutes} دقيقة.` });
        }
        const audio = Buffer.from(input.audioBase64, 'base64');
        if (!audio.length) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'وصل تسجيل فارغ. سجّل من جديد.' });
        }
        // مفتاح الجهاز (لوحة المطور) يأخذ خانة موفّره، وتبقى مفاتيح البيئة احتياطاً للموفّر الآخر.
        let groqApiKey = process.env.GROQ_API_KEY;
        let geminiApiKey = process.env.GEMINI_API_KEY;
        let deviceKeyUsed = false;
        const deviceKey = input.deviceTranscriptionKey?.trim();
        if (deviceKey) {
          const deviceProvider = identifyVoiceAdKeyProvider(deviceKey);
          if (!deviceProvider) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: 'صيغة مفتاح إعلان الصوت غير معروفة. استبدله من لوحة المطور بمفتاح Groq أو Gemini صحيح، أو احذفه ليعمل مفتاح الخادم.' });
          }
          if (deviceProvider === 'groq') groqApiKey = deviceKey; else geminiApiKey = deviceKey;
          deviceKeyUsed = true;
        }
        // لا يُحفظ أي صوت على الخادم: التسجيل يعيش في الذاكرة لحظة التفريغ فقط.
        const startTime = Date.now();
        try {
          const result = await transcribeVoiceAudio(audio, input.mimeType, {
            groqApiKey,
            geminiApiKey,
            geminiModel: process.env.VOICE_GEMINI_MODEL,
          });
          // توثيق المزود المستخدم فعلياً في سجل الاستخدام بلوحة المطور وفي سجل الخادم.
          await logAiUsage({
            userId: ctx.user.id,
            feature: 'voice_transcribe',
            provider: result.provider,
            model: result.provider === 'groq' ? 'whisper-large-v3-turbo' : (process.env.VOICE_GEMINI_MODEL || 'gemini-2.0-flash'),
            status: 'success',
            responseTimeMs: Date.now() - startTime,
          });
          console.log(`[voice] transcribed via ${result.provider} for user ${ctx.user.id}${deviceKeyUsed ? ' (device key)' : ''}`);
          return result;
        } catch (error) {
          await logAiUsage({
            userId: ctx.user.id,
            feature: 'voice_transcribe',
            provider: 'unknown',
            model: 'unknown',
            status: 'error',
            responseTimeMs: Date.now() - startTime,
          });
          // عند رفض مفتاح الجهاز نوجّه المستخدم لتحديثه بدل رسالة «إعداد الخادم» غير المناسبة له.
          const deviceKeyRejected = deviceKeyUsed && error instanceof VoiceTranscriptionError && (error.status === 401 || error.status === 403);
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: deviceKeyRejected
              ? 'مفتاح إعلان الصوت المحفوظ في جوالك مرفوض من الموفّر. استبدله من لوحة المطور أو احذفه ليعود مفتاح الخادم.'
              : (error instanceof Error ? error.message : 'تعذر تفريغ الصوت الآن. أعد المحاولة.'),
          });
        }
      }),

    /* إعادة صياغة نص الإعلان بالنموذج النصي المجاني (Groq ثم Gemini) مع تدقيق الحقائق.
       عند أي فشل يرجع القالب المحلي بنفس الحقول حتى لا يتوقف مسار مروان أبداً. */
    rewriteMarketing: protectedProcedure
      .input(z.object({
        sourceText: z.string().min(2).max(2000),
        styleIndex: z.number().int().min(0).max(100).optional(),
        // مفتاح «إعلان الصوت» المحفوظ على الجهاز يعمل للنموذج النصي أيضاً (نفس مفتاح Groq/Gemini).
        deviceTextKey: z.string().min(MIN_VOICE_AD_KEY_LENGTH).max(MAX_VOICE_AD_KEY_LENGTH).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertPersonalUserIsActive(ctx.user.id);
        const limit = checkVoiceRewriteRateLimit(ctx.user.id);
        if (!limit.allowed) {
          const minutes = Math.max(1, Math.ceil((limit.retryAfterSeconds ?? 60) / 60));
          throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: `وصلت حد التجربة المجاني. أعد المحاولة بعد ${minutes} دقيقة.` });
        }
        let groqApiKey = process.env.GROQ_API_KEY;
        let geminiApiKey = process.env.GEMINI_API_KEY;
        const deviceKey = input.deviceTextKey?.trim();
        if (deviceKey) {
          const deviceProvider = identifyVoiceAdKeyProvider(deviceKey);
          if (!deviceProvider) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: 'صيغة مفتاح إعلان الصوت غير معروفة. استبدله من لوحة المطور بمفتاح Groq أو Gemini صحيح، أو احذفه ليعمل مفتاح الخادم.' });
          }
          if (deviceProvider === 'groq') groqApiKey = deviceKey; else geminiApiKey = deviceKey;
        }
        const styleIndex = input.styleIndex ?? 0;
        const fields = parseVoiceTranscript(input.sourceText);
        const startTime = Date.now();
        try {
          const result = await rewriteVoiceMarketingText(input.sourceText, styleIndex, {
            groqApiKey,
            groqModel: process.env.VOICE_GROQ_TEXT_MODEL,
            geminiApiKey,
            geminiModel: process.env.VOICE_GEMINI_MODEL,
          });
          await logAiUsage({
            userId: ctx.user.id,
            feature: 'voice_rewrite',
            provider: result.provider,
            model: result.provider === 'groq' ? (process.env.VOICE_GROQ_TEXT_MODEL || 'llama-3.1-8b-instant') : (process.env.VOICE_GEMINI_MODEL || 'gemini-2.0-flash'),
            status: 'success',
            responseTimeMs: Date.now() - startTime,
          });
          console.log(`[voice] rewrite via ${result.provider} for user ${ctx.user.id}${deviceKey ? ' (device key)' : ''}`);
          return { text: result.text, source: 'ai' as const, correctedSource: result.correctedSource ?? null };
        } catch (error) {
          await logAiUsage({
            userId: ctx.user.id,
            feature: 'voice_rewrite',
            provider: 'local',
            model: 'local-template',
            status: 'fallback_local',
            responseTimeMs: Date.now() - startTime,
          });
          console.warn(`[voice] rewrite fallback to template for user ${ctx.user.id}: ${error instanceof Error ? error.message : 'unknown'}`);
          return { text: buildVoiceMarketingText(fields, { storeName: '' }, styleIndex), source: 'template' as const, correctedSource: null };
        }
      }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
