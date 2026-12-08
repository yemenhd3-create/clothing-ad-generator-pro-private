// مسار «إعلان بالصوت»: محادثة بأسلوب واتساب — يرفع صورة القطعة ويسجّل معلوماتها صوتيًا،
// فيظهر النص التسويقي تحت الصورة داخل بطاقة، مع أيقونات: تغيير النص، تعديل، عريض، مشاركة.
// صوتي فقط بلا كتابة. بلا اتصال تبقى البطاقة معلقة ويُعاد التفريغ تلقائيًا عند عودة الإنترنت
// دون فقدان التسجيل. يعيد استخدام محرك /voice: التسجيل والتفريغ (بتسجيل الدخول وحد الطلبات)
// وتحويل الحقول ومولّد النص المحلي.

import { useEffect, useMemo, useRef, useState } from 'react';
import { trpc } from '@/lib/trpc';
import { loadSavedStores, saveSavedStore, type SavedStore } from '@/lib/savedStores';
import { parseVoiceTranscript } from '@shared/voiceFields';
import { createMerchantProfile } from '@shared/merchantAssistant';
import { buildVoiceMarketingText, appendVoiceStorePhone } from '@shared/voiceMarketing';
import { toWesternDigits, voiceChatErrorMessage, voiceChatShareText, type VoiceChatItem } from '@shared/voiceChat';
import {
  blobToDataUrl,
  clearVoiceChatItems,
  compressVoiceChatImage,
  loadVoiceChatItems,
  saveVoiceChatItem,
} from '@/lib/voiceChatStore';
import { startVoiceRecording, voiceRecordingSupported, VOICE_MAX_DURATION_MS, type VoiceRecorderSession, type VoiceRecording } from '@/lib/voiceRecorder';
import { getVoiceAdKey } from '@/lib/voiceAdKey';
import { downloadImage, shareToWhatsApp, shareViaWebAPI } from '@/lib/share';
import VoiceChatItemCard from '@/components/VoiceChatItemCard';
import { ArrowRight, Mic, Paperclip, SendHorizonal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const CARD = 'rounded-3xl bg-white p-4 shadow-[0_12px_32px_rgba(37,35,95,0.08)]';
const FIELD_INPUT = 'w-full rounded-2xl border border-primary/20 bg-white px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40';
const RETRY_INTERVAL_MS = 30_000;

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function VoiceChat() {
  const [stores, setStores] = useState<SavedStore[]>(() => loadSavedStores());
  const store = stores[0] ?? null;
  const [setupName, setSetupName] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupError, setSetupError] = useState('');

  const [items, setItems] = useState<VoiceChatItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);

  const [pendingImage, setPendingImage] = useState<{ dataUrl: string; name: string } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const recordingUrl = useMemo(() => (recording ? URL.createObjectURL(recording.blob) : ''), [recording]);
  useEffect(() => () => { if (recordingUrl) URL.revokeObjectURL(recordingUrl); }, [recordingUrl]);
  const [composerError, setComposerError] = useState('');
  const sessionRef = useRef<VoiceRecorderSession | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const processingRef = useRef<Set<string>>(new Set());

  const transcribeMutation = trpc.voice.transcribe.useMutation();
  const rewriteMutation = trpc.voice.rewriteMarketing.useMutation();

  /* يبني النص التسويقي: يحاول إعادة الصياغة بالذكاء الاصطناعي (نفس مفتاح الجهاز إن وجد)،
     وعند أي فشل أو انقطاع اتصال يرجع للقالب المحلي بنفس الحقائق. يرجع أيضاً
     تصحيح إملاء الكلام إن وجد ليظهر مكان التفريغ في البطاقة. */
  const renderMarketing = async (source: string, variant: number): Promise<{ text: string; correctedSource?: string }> => {
    const localTemplate = () => ({ text: appendVoiceStorePhone(toWesternDigits(buildVoiceMarketingText(parseVoiceTranscript(source), store ?? { storeName: '' }, variant)), store) });
    if (typeof navigator !== 'undefined' && !navigator.onLine) return localTemplate();
    try {
      const deviceKey = getVoiceAdKey();
      const result = await rewriteMutation.mutateAsync({
        sourceText: source,
        styleIndex: variant,
        ...(deviceKey ? { deviceTextKey: deviceKey } : {}),
      });
      return {
        text: appendVoiceStorePhone(toWesternDigits(result.text), store),
        correctedSource: result.correctedSource ? toWesternDigits(result.correctedSource) : undefined,
      };
    } catch {
      return localTemplate();
    }
  };

  /* حمل البطاقات المحفوظة، وأعد أي بطاقة «تُعالج» إلى «معلقة» لأن التطبيق أُغلق وسط المعالجة. */
  useEffect(() => {
    void loadVoiceChatItems().then(saved => {
      const revived = saved.map(item => (item.status === 'processing' ? { ...item, status: 'pending' as const } : item));
      setItems(revived);
      setLoaded(true);
    });
    return () => sessionRef.current?.cancel();
  }, []);

  /* تتبع الاتصال: عند عودته تُستأنف البطاقات المعلقة تلقائيًا. */
  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [items.length]);

  const persist = (item: VoiceChatItem) => {
    setItems(prev => prev.map(current => (current.id === item.id ? item : current)));
    void saveVoiceChatItem(item);
  };

  /** يفرّغ تسجيل البطاقة عبر الخادم ثم يبني نصها محليًا. تُستدعى عند الإرسال وعند عودة الاتصال وعند «إعادة المحاولة». */
  const processItem = async (item: VoiceChatItem) => {
    if (!navigator.onLine || processingRef.current.has(item.id)) return;
    processingRef.current.add(item.id);
    const processing: VoiceChatItem = { ...item, status: 'processing', errorText: undefined };
    persist(processing);
    try {
      const deviceKey = getVoiceAdKey();
      const result = await transcribeMutation.mutateAsync({
        audioBase64: item.audioDataUrl.split(',')[1] ?? item.audioDataUrl,
        mimeType: item.audioMime,
        durationSeconds: Math.round(item.durationMs / 1000),
        // مفتاح «إعلان الصوت» المحفوظ على الجهاز (لوحة المطور)، إن وجد. يُرسل مع هذا الطلب فقط.
        ...(deviceKey ? { deviceTranscriptionKey: deviceKey } : {}),
      });
      const transcript = toWesternDigits(result.text.trim());
      const rendered = await renderMarketing(transcript, processing.variant);
      // إن صحّح النموذج إملاء الكلام يظهر التصحيح مكان التفريغ في البطاقة.
      persist({ ...processing, status: 'ready', transcript: rendered.correctedSource ?? transcript, marketing: rendered.text });
    } catch (error) {
      if (!navigator.onLine) {
        persist({ ...processing, status: 'pending' });
      } else {
        persist({ ...processing, status: 'error', errorText: voiceChatErrorMessage(error) });
      }
    } finally {
      processingRef.current.delete(item.id);
    }
  };

  /* معاودة تلقائية: عند عودة الاتصال وكل 30 ثانية للبطاقات المعلقة. */
  useEffect(() => {
    if (!loaded) return;
    const retryPending = () => {
      if (!navigator.onLine) return;
      for (const item of items) {
        if (item.status === 'pending') void processItem(item);
      }
    };
    if (isOnline) retryPending();
    const timer = setInterval(retryPending, RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, loaded, items]);

  const pickImage = async (file: File | undefined) => {
    setComposerError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setComposerError('اختر صورة للقطعة، ليس ملفًا آخر.');
      return;
    }
    try {
      const dataUrl = await compressVoiceChatImage(file);
      setPendingImage({ dataUrl, name: file.name || 'صورة-القطعة.jpg' });
    } catch (error) {
      setComposerError(error instanceof Error ? error.message : 'تعذرت قراءة الصورة.');
    }
  };

  const startRecording = async () => {
    setComposerError('');
    try {
      const session = await startVoiceRecording(rec => {
        sessionRef.current = null;
        setIsRecording(false);
        setRecording(rec);
      });
      sessionRef.current = session;
      setIsRecording(true);
      setElapsedSeconds(0);
    } catch (error) {
      setComposerError(error instanceof Error ? error.message : 'تعذر بدء التسجيل.');
    }
  };

  const stopRecording = async () => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    setIsRecording(false);
    try {
      setRecording(await session.stop());
    } catch (error) {
      setComposerError(error instanceof Error ? error.message : 'تعذر إيقاف التسجيل.');
    }
  };

  const cancelRecording = () => {
    sessionRef.current?.cancel();
    sessionRef.current = null;
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      const startedAt = sessionRef.current?.startedAt;
      if (startedAt) setElapsedSeconds(Math.min(Math.floor((Date.now() - startedAt) / 1000), Math.floor(VOICE_MAX_DURATION_MS / 1000)));
    }, 500);
    return () => clearInterval(timer);
  }, [isRecording]);

  /** إرسال بطاقة جديدة: صورة + تسجيل. تُعالج فورًا إن كان متصلًا، وإلا تبقى معلقة حتى يعود. */
  const sendItem = async () => {
    if (!pendingImage || !recording || isRecording) return;
    setComposerError('');
    try {
      const item: VoiceChatItem = {
        id: newId(),
        imageDataUrl: pendingImage.dataUrl,
        audioDataUrl: await blobToDataUrl(recording.blob),
        audioMime: recording.mimeType,
        durationMs: recording.durationMs,
        createdAt: Date.now(),
        status: 'pending',
        variant: 0,
        bold: false,
      };
      setItems(prev => [...prev, item]);
      void saveVoiceChatItem(item);
      setPendingImage(null);
      setRecording(null);
      void processItem(item);
    } catch (error) {
      setComposerError(error instanceof Error ? error.message : 'تعذر إرسال البطاقة.');
    }
  };

  const retryItem = (item: VoiceChatItem) => {
    persist({ ...item, status: 'pending', errorText: undefined });
    void processItem({ ...item, status: 'pending' });
  };

  /* «تغيير النص» يبني النسخة الجديدة من النص المعروض الحالي نفسه، فيدخل أي تعديل كتبه مروان بزر «تعديل» في القالب الجديد. */
  const changeVariant = async (item: VoiceChatItem) => {
    const source = item.marketing || item.transcript;
    if (!source) return;
    const variant = item.variant + 1;
    const { text } = await renderMarketing(source, variant);
    persist({ ...item, variant, marketing: text });
  };

  const saveEdit = (item: VoiceChatItem, text: string) => {
    persist({ ...item, marketing: text.trim() || item.marketing });
  };

  const toggleBold = (item: VoiceChatItem) => {
    persist({ ...item, bold: !item.bold });
  };

  /** مشاركة البطاقة بنفس ورقة المشاركة الأصلية المستخدمة في المسارين الأول والثاني. */
  const shareItem = async (item: VoiceChatItem) => {
    if (!item.marketing) return;
    const text = voiceChatShareText(item.marketing, item.bold);
    try {
      if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(text); } catch { /* النسخ احتياطي فقط */ }
      }
      const shared = await shareViaWebAPI(item.imageDataUrl, 'إعلان منتج', text);
      if (shared) {
        toast.success('تم فتح نافذة المشاركة، ونُسخ النص للحافظة! إذا لم يظهر كتعليق، الصقه مباشرة.');
        return;
      }
      downloadImage(item.imageDataUrl, `صورة-المنتج-${item.createdAt}.jpg`);
      shareToWhatsApp('', text);
      toast.success('حُفظت الصورة ونُسخ النص وفتح واتساب. أرفق الصورة من التنزيلات.');
    } catch {
      toast.error('تعذّرت المشاركة. جرّب تنزيل الصورة أولاً.');
    }
  };

  const clearAll = async () => {
    if (!window.confirm('مسح كل بطاقات المحادثة نهائيًا؟ لا يمكن التراجع.')) return;
    await clearVoiceChatItems();
    setItems([]);
  };

  const saveSetup = () => {
    const name = setupName.trim();
    const phone = setupPhone.trim();
    if (!name || !phone) {
      setSetupError('اكتب اسم المتجر ورقم التوصيل أولاً.');
      return;
    }
    const result = saveSavedStore({
      ...createMerchantProfile(),
      onboardingComplete: true,
      storeName: name,
      storePhone: phone,
      deliveryPhone: phone,
      updatedAt: Date.now(),
    });
    if (result.store) {
      setStores(result.stores);
      setSetupError('');
    } else {
      setSetupError('تعذر الحفظ. أعد المحاولة.');
    }
  };

  if (!store) {
    return (
      <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 bg-[#fffdf6] p-4">
        <header className="flex items-center gap-2">
          <button type="button" onClick={() => { window.location.href = '/'; }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary shadow-sm" title="رجوع">
            <ArrowRight size={18} />
          </button>
          <h1 className="flex items-center gap-1 text-lg font-black text-primary">إعلان بالصوت <Mic size={18} /></h1>
        </header>
        <section className={CARD}>
          <h2 className="text-base font-black text-primary">أولاً: بيانات متجرك</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">تظهر في ختام النص التسويقي. تُحفظ على جهازك فقط.</p>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-black text-primary">اسم المتجر</span>
            <input value={setupName} onChange={event => setSetupName(event.target.value)} className={FIELD_INPUT} placeholder="مثال: متجر النور" />
          </label>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-black text-primary">رقم التوصيل (واتساب)</span>
            <input value={setupPhone} onChange={event => setSetupPhone(event.target.value)} className={FIELD_INPUT} inputMode="tel" placeholder="مثال: 777123456" />
          </label>
          {setupError && <p className="mt-2 text-sm font-bold text-red-600">{setupError}</p>}
          <button type="button" onClick={saveSetup} className="mt-4 w-full rounded-full bg-primary px-4 py-3 text-base font-black text-white active:scale-95">
            حفظ والبدء
          </button>
        </section>
      </main>
    );
  }

  const canSend = Boolean(pendingImage && recording && !isRecording);

  return (
    <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-[#fffdf6]">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-primary/10 bg-[#fffdf6] p-3">
        <button type="button" onClick={() => { window.location.href = '/'; }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary shadow-sm" title="رجوع إلى الطرق">
          <ArrowRight size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1 text-base font-black text-primary">إعلان بالصوت <Mic size={16} /></h1>
          <p className="truncate text-[11px] font-bold text-muted-foreground">ارفع صورة القطعة وتكلّم — النص يظهر تحتها</p>
        </div>
        {items.length > 0 && (
          <button type="button" onClick={() => void clearAll()} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-red-600 shadow-sm" title="مسح المحادثة">
            <Trash2 size={18} />
          </button>
        )}
      </header>

      {!isOnline && (
        <p className="bg-amber-50 px-4 py-2 text-center text-xs font-black text-amber-700">
          لا يوجد اتصال بالإنترنت — تُحفظ بطاقاتك ويُستكمل تجهيزها تلقائيًا عند عودة الاتصال.
        </p>
      )}

      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {loaded && items.length === 0 && (
          <section className={`${CARD} text-center`}>
            <p className="text-sm font-bold leading-7 text-slate-600">
              المحادثة فارغة. ارفع صورة القطعة بزر المشبك ثم سجّل معلوماتها بزر المايك واضغط إرسال،
              فيظهر النص التسويقي جاهزًا تحت الصورة هنا. كرر ذلك لكل قطعة.
            </p>
          </section>
        )}
        {items.map(item => (
          <VoiceChatItemCard
            key={item.id}
            item={item}
            isOnline={isOnline}
            onRetry={retryItem}
            onChangeVariant={changeVariant}
            onSaveEdit={saveEdit}
            onToggleBold={toggleBold}
            onShare={shareItem}
          />
        ))}
      </div>

      <footer className="sticky bottom-0 border-t border-primary/10 bg-[#fffdf6] p-3">
        {(pendingImage || recording) && !isRecording && (
          <div className="mb-2 flex items-center gap-2" dir="rtl">
            {pendingImage && (
              <span className="relative">
                <img src={pendingImage.dataUrl} alt="" className="h-14 w-14 rounded-2xl object-cover" />
                <button type="button" onClick={() => setPendingImage(null)} className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white">✕</button>
              </span>
            )}
            {recording && (
              <span className="flex items-center gap-1 rounded-2xl bg-white px-2 py-1 shadow-sm">
                <audio controls src={recordingUrl} className="h-8 w-40" preload="metadata" />
                <button type="button" onClick={() => setRecording(null)} className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white">✕</button>
              </span>
            )}
          </div>
        )}
        {composerError && <p className="mb-2 text-center text-xs font-bold text-red-600">{composerError}</p>}
        {isRecording ? (
          <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-sm">
            <span className="h-3 w-3 animate-pulse rounded-full bg-red-600" />
            <span className="flex-1 text-sm font-black text-primary">
              يسجّل… {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            <button type="button" onClick={cancelRecording} className="text-sm font-black text-red-600">إلغاء</button>
            <button type="button" onClick={() => void stopRecording()} className="rounded-full bg-primary px-4 py-2 text-sm font-black text-white">إيقاف ⏹</button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-primary shadow-sm active:scale-95" title="رفع صورة القطعة">
              <Paperclip size={20} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={event => { void pickImage(event.target.files?.[0]); event.target.value = ''; }} />
            {voiceRecordingSupported() ? (
              <button type="button" onClick={() => void startRecording()} className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-primary shadow-sm active:scale-95" title="تسجيل معلومات الإعلان">
                <Mic size={20} />
              </button>
            ) : (
              <span className="flex-1 text-center text-xs font-bold text-red-600">هذا المتصفح لا يدعم التسجيل. جرّب Chrome على أندرويد.</span>
            )}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => void sendItem()}
              disabled={!canSend}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-sm active:scale-95 disabled:opacity-40"
              title="إرسال"
            >
              <SendHorizonal size={20} />
            </button>
          </div>
        )}
      </footer>
    </main>
  );
}
