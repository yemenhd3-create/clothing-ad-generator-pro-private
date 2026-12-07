// النسخة الصوتية التجريبية: تسجيل ← تفريغ ← حقول قابلة للتعديل ← نص تسويقي محلي.
// شاشة واحدة بأزرار كبيرة وعربية RTL، مناسبة للهواتف الصغيرة والقديمة.

import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { loadSavedStores, saveSavedStore, type SavedStore } from "@/lib/savedStores";
import { parseVoiceTranscript, EMPTY_VOICE_FIELDS, type VoiceAdFields } from "@shared/voiceFields";
import { createMerchantProfile } from "@shared/merchantAssistant";
import { buildVoiceMarketingText } from "@shared/voiceMarketing";
import {
  blobToBase64,
  startVoiceRecording,
  voiceRecordingSupported,
  VOICE_MAX_DURATION_MS,
  type VoiceRecorderSession,
  type VoiceRecording,
} from "@/lib/voiceRecorder";

const FIELD_INPUT = "w-full rounded-2xl border border-primary/20 bg-white px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40";
const FIELD_LABEL = "mb-1 block text-sm font-black text-primary";
const CARD = "rounded-3xl bg-white p-4 shadow-[0_12px_32px_rgba(37,35,95,0.08)]";

export default function VoiceStudio() {
  const [stores, setStores] = useState<SavedStore[]>(() => loadSavedStores());
  const store = stores[0] ?? null;
  const [setupName, setSetupName] = useState("");
  const [setupPhone, setSetupPhone] = useState("");
  const [setupError, setSetupError] = useState("");

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const sessionRef = useRef<VoiceRecorderSession | null>(null);
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [recordError, setRecordError] = useState("");

  const [transcript, setTranscript] = useState("");
  const [transcribeError, setTranscribeError] = useState("");
  const [fields, setFields] = useState<VoiceAdFields>(EMPTY_VOICE_FIELDS);
  const [variant, setVariant] = useState(0);
  const [marketing, setMarketing] = useState("");
  const [notice, setNotice] = useState("");

  const transcribeMutation = trpc.voice.transcribe.useMutation({
    onSuccess: result => {
      setTranscript(result.text);
      setFields(parseVoiceTranscript(result.text));
      setMarketing("");
      setTranscribeError("");
    },
    onError: error => setTranscribeError(error.message || "تعذر تفريغ الصوت. أعد المحاولة."),
  });

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      const startedAt = sessionRef.current?.startedAt;
      if (startedAt) setElapsedSeconds(Math.min(Math.floor((Date.now() - startedAt) / 1000), Math.floor(VOICE_MAX_DURATION_MS / 1000)));
    }, 500);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => () => {
    sessionRef.current?.cancel();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  function saveSetup() {
    const name = setupName.trim();
    const phone = setupPhone.trim();
    if (!name || !phone) {
      setSetupError("اكتب اسم المتجر ورقم التوصيل أولاً.");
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
      setSetupError("");
    } else {
      setSetupError("تعذر الحفظ. أعد المحاولة.");
    }
  }

  function finishRecording(value: VoiceRecording) {
    setIsRecording(false);
    sessionRef.current = null;
    if (value.blob.size === 0) {
      setRecordError("وصل تسجيل فارغ. سجّل من جديد.");
      return;
    }
    setRecording(value);
    setAudioUrl(old => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(value.blob);
    });
    void transcribeRecording(value);
  }

  async function transcribeRecording(value: VoiceRecording) {
    setTranscribeError("");
    try {
      const audioBase64 = await blobToBase64(value.blob);
      transcribeMutation.mutate({
        audioBase64,
        mimeType: value.mimeType,
        durationSeconds: Math.round(value.durationMs / 1000),
      });
    } catch (error) {
      setTranscribeError(error instanceof Error ? error.message : "تعذر تجهيز التسجيل للإرسال.");
    }
  }

  async function handleMic() {
    setRecordError("");
    if (isRecording) {
      const session = sessionRef.current;
      if (!session) { setIsRecording(false); return; }
      try {
        const value = await session.stop();
        finishRecording(value);
      } catch (error) {
        setIsRecording(false);
        sessionRef.current = null;
        setRecordError(error instanceof Error ? error.message : "تعذر إيقاف التسجيل.");
      }
      return;
    }
    try {
      const session = await startVoiceRecording(value => finishRecording(value));
      sessionRef.current = session;
      setElapsedSeconds(0);
      setIsRecording(true);
    } catch (error) {
      setRecordError(error instanceof Error ? error.message : "تعذر بدء التسجيل.");
    }
  }

  function reparseTranscript() {
    setFields(parseVoiceTranscript(transcript));
    setMarketing("");
  }

  function updateField<K extends keyof VoiceAdFields>(key: K, value: VoiceAdFields[K]) {
    setFields(current => ({ ...current, [key]: value }));
    setMarketing("");
  }

  function generate(nextVariant: number) {
    setVariant(nextVariant);
    setMarketing(buildVoiceMarketingText(fields, store
      ? { storeName: store.storeName, deliveryPhone: store.deliveryPhone, storePhone: store.storePhone }
      : { storeName: "" }, nextVariant));
  }

  async function copyMarketing() {
    try {
      await navigator.clipboard.writeText(marketing);
      setNotice("نُسخ النص. الصقه في واتساب.");
    } catch {
      setNotice("تعذر النسخ. حدد النص وانسخه يدوياً.");
    }
  }

  async function shareMarketing() {
    setNotice("");
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: store?.storeName || "إعلان", text: marketing });
        return;
      } catch { /* أُلغيت المشاركة: نكمل للنسخ الاحتياطي */ }
    }
    await copyMarketing();
  }

  const supported = voiceRecordingSupported();
  const busy = transcribeMutation.isPending;

  return (
    <main dir="rtl" className="min-h-screen bg-[#fffdf6] p-4 pb-10">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <header className={CARD}>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-black text-primary">🎙️ النسخة الصوتية</h1>
            <a href="/" className="text-sm font-bold text-primary/70 underline">العودة للمشروع</a>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-500">نسخة تجريبية تحت الاختبار: تحدث عن القطعة، ونحوّل كلامك إلى نص تسويقي جاهز.</p>
        </header>

        {!store && (
          <section className={CARD}>
            <h2 className="mb-3 text-base font-black text-primary">بيانات متجرك (تُحفظ في متصفحك فقط)</h2>
            <label className={FIELD_LABEL}>اسم المتجر</label>
            <input className={FIELD_INPUT} value={setupName} onChange={event => setSetupName(event.target.value)} placeholder="مثال: متجر لمسة" />
            <label className={`${FIELD_LABEL} mt-3`}>رقم هاتف التوصيل</label>
            <input className={FIELD_INPUT} value={setupPhone} onChange={event => setSetupPhone(event.target.value)} placeholder="مثال: 775565956" inputMode="tel" dir="ltr" />
            {setupError && <p className="mt-2 text-sm font-bold text-red-600">{setupError}</p>}
            <button type="button" onClick={saveSetup} className="mt-4 min-h-13 w-full rounded-2xl bg-primary px-5 py-3 text-base font-black text-primary-foreground">حفظ والمتابعة</button>
          </section>
        )}

        {store && (
          <section className={CARD}>
            <p className="text-sm font-bold text-slate-600">المتجر: <span className="font-black text-primary">{store.storeName}</span> — التوصيل: <span dir="ltr" className="font-black">{store.deliveryPhone || store.storePhone}</span></p>
          </section>
        )}

        <section className={`${CARD} flex flex-col items-center gap-3`}>
          {!supported && <p className="text-sm font-bold text-red-600">هذا المتصفح لا يدعم التسجيل. جرّب Chrome على أندرويد.</p>}
          <button
            type="button"
            onClick={() => void handleMic()}
            disabled={!supported || busy}
            className={`flex h-28 w-28 items-center justify-center rounded-full text-5xl text-primary-foreground shadow-lg transition ${isRecording ? "bg-red-500" : "bg-primary"} disabled:opacity-50`}
            aria-label={isRecording ? "إيقاف التسجيل" : "بدء التسجيل"}
          >
            {isRecording ? "⏹️" : "🎙️"}
          </button>
          <p className="text-lg font-black text-primary">
            {isRecording ? `جارٍ التسجيل… ${elapsedSeconds} ث` : busy ? "جارٍ تفريغ الصوت…" : "اضغط وتحدث عن القطعة"}
          </p>
          {isRecording && <p className="text-xs font-bold text-slate-500">الحد الأقصى دقيقتان، ويتوقف التسجيل تلقائياً.</p>}
          <p className="text-center text-xs font-bold text-slate-400">يُرسل التسجيل لخدمة التفريغ المجانية لتحويله نصاً، ولا يُحفظ الصوت في الخادم.</p>
          {recordError && <p className="text-sm font-bold text-red-600">{recordError}</p>}
          {audioUrl && <audio controls src={audioUrl} className="w-full" />}
          {recording && !busy && (
            <button type="button" onClick={() => void transcribeRecording(recording)} className="min-h-12 w-full rounded-2xl border border-primary/30 bg-white px-4 py-2 text-sm font-black text-primary">إعادة التفريغ</button>
          )}
          {transcribeError && <p className="text-sm font-bold text-red-600">{transcribeError}</p>}
        </section>

        {transcript !== "" && (
          <section className={CARD}>
            <h2 className="mb-2 text-base font-black text-primary">النص المفرّغ (عدّله كما تريد)</h2>
            <textarea
              className={`${FIELD_INPUT} min-h-28 leading-8`}
              value={transcript}
              onChange={event => setTranscript(event.target.value)}
            />
            <button type="button" onClick={reparseTranscript} className="mt-3 min-h-12 w-full rounded-2xl border border-primary/30 bg-white px-4 py-2 text-sm font-black text-primary">استخراج البيانات من النص</button>
          </section>
        )}

        {transcript !== "" && (
          <section className={CARD}>
            <h2 className="mb-3 text-base font-black text-primary">بيانات الإعلان</h2>
            <label className={FIELD_LABEL}>اسم القطعة</label>
            <input className={FIELD_INPUT} value={fields.productName} onChange={event => updateField("productName", event.target.value)} />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className={FIELD_LABEL}>السعر</label>
                <input className={FIELD_INPUT} value={fields.price} onChange={event => updateField("price", event.target.value)} inputMode="numeric" dir="ltr" />
              </div>
              <div>
                <label className={FIELD_LABEL}>السعر القديم</label>
                <input className={FIELD_INPUT} value={fields.oldPrice} onChange={event => updateField("oldPrice", event.target.value)} inputMode="numeric" dir="ltr" />
              </div>
              <div>
                <label className={FIELD_LABEL}>الخصم %</label>
                <input className={FIELD_INPUT} value={fields.discount} onChange={event => updateField("discount", event.target.value)} inputMode="numeric" dir="ltr" />
              </div>
              <div>
                <label className={FIELD_LABEL}>كود القطعة</label>
                <input className={FIELD_INPUT} value={fields.productCode} onChange={event => updateField("productCode", event.target.value)} dir="ltr" />
              </div>
            </div>
            <label className={`${FIELD_LABEL} mt-3`}>الألوان (افصل بينها بفاصلة)</label>
            <input className={FIELD_INPUT} value={fields.colors.join("، ")} onChange={event => updateField("colors", event.target.value.split(/[،,]/).map(part => part.trim()).filter(Boolean))} />
            <label className={`${FIELD_LABEL} mt-3`}>المقاسات (افصل بينها بفاصلة)</label>
            <input className={FIELD_INPUT} value={fields.sizes.join("، ")} onChange={event => updateField("sizes", event.target.value.split(/[،,]/).map(part => part.trim()).filter(Boolean))} dir="ltr" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className={FIELD_LABEL}>العمر من</label>
                <input className={FIELD_INPUT} value={fields.ageFrom} onChange={event => updateField("ageFrom", event.target.value)} inputMode="numeric" dir="ltr" />
              </div>
              <div>
                <label className={FIELD_LABEL}>إلى</label>
                <input className={FIELD_INPUT} value={fields.ageTo} onChange={event => updateField("ageTo", event.target.value)} inputMode="numeric" dir="ltr" />
              </div>
            </div>
            <button type="button" onClick={() => generate(variant)} className="mt-4 min-h-13 w-full rounded-2xl bg-primary px-5 py-3 text-base font-black text-primary-foreground">✨ توليد النص التسويقي</button>
          </section>
        )}

        {marketing !== "" && (
          <section className={CARD}>
            <h2 className="mb-2 text-base font-black text-primary">النص الجاهز</h2>
            <div className="whitespace-pre-wrap rounded-2xl bg-[#e7f6e9] p-4 text-base font-bold leading-8 text-slate-800">{marketing}</div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => generate(variant + 1)} className="min-h-12 rounded-2xl border border-primary/30 bg-white px-4 py-2 text-sm font-black text-primary">🔄 تغيير النص</button>
              <button type="button" onClick={() => void copyMarketing()} className="min-h-12 rounded-2xl border border-primary/30 bg-white px-4 py-2 text-sm font-black text-primary">📋 نسخ النص</button>
            </div>
            <button type="button" onClick={() => void shareMarketing()} className="mt-3 min-h-13 w-full rounded-2xl bg-[#1faa55] px-5 py-3 text-base font-black text-white">مشاركة في واتساب</button>
            {notice && <p className="mt-2 text-sm font-bold text-primary">{notice}</p>}
          </section>
        )}
      </div>
    </main>
  );
}
