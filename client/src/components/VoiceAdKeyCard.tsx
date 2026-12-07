import { Eye, EyeOff, KeyRound, Save, ShieldCheck, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'sonner';
import { identifyVoiceAdKeyProvider, maskVoiceAdKey, type VoiceAdKeyProvider } from '@shared/voiceAdKey';
import { clearVoiceAdKey, getVoiceAdKey, saveVoiceAdKey } from '@/lib/voiceAdKey';

const providerLabel: Record<VoiceAdKeyProvider, string> = {
  groq: 'Groq',
  gemini: 'Google Gemini',
};

/**
 * بطاقة «مفتاح إعلان الصوت» في قسم المفاتيح بلوحة المطور.
 * يُحفظ المفتاح في متصفح هذا الجهاز فقط (بلا تشفير)، ويُرسل مع طلب تفريغ الصوت
 * فقط، ولا يُعرض كاملاً بعد الحفظ. previewSavedKey لمعاينة التطوير فقط.
 */
export default function VoiceAdKeyCard({ previewSavedKey }: { previewSavedKey?: string }) {
  const preview = previewSavedKey !== undefined;
  const [savedKey, setSavedKey] = useState(() => previewSavedKey ?? getVoiceAdKey());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [masked, setMasked] = useState(true);
  const [error, setError] = useState('');

  const savedProvider = savedKey ? identifyVoiceAdKeyProvider(savedKey) : null;

  const startEdit = () => {
    setDraft('');
    setError('');
    setMasked(true);
    setEditing(true);
  };

  const save = () => {
    const value = draft.trim();
    const provider = identifyVoiceAdKeyProvider(value);
    if (!provider) {
      setError('الصيغة غير معروفة. مفاتيح Groq تبدأ بـ gsk_‎ ومفاتيح Gemini تبدأ بـ AIza.');
      return;
    }
    if (!preview) saveVoiceAdKey(value);
    setSavedKey(value);
    setEditing(false);
    setDraft('');
    setError('');
    toast.success('حُفظ مفتاح إعلان الصوت في هذا الجهاز.');
  };

  const remove = () => {
    if (!preview) clearVoiceAdKey();
    setSavedKey('');
    setEditing(false);
    setDraft('');
    setError('');
    toast.success('حُذف المفتاح من هذا الجهاز.');
  };

  return (
    <section className="rounded-[28px] bg-white p-5 shadow-[0_12px_30px_rgba(37,35,95,0.06)] sm:p-7" dir="rtl">
      <div className="flex items-start gap-2 text-primary">
        <KeyRound size={19} className="mt-1 shrink-0" />
        <div>
          <h3 className="font-black">مفتاح إعلان الصوت</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            اختياري. يُحفظ في متصفح هذا الجهاز فقط (بلا تشفير)، ويُرسل مع طلب تفريغ الصوت فقط عبر اتصال مشفر. الخادم لا يحفظه ولا يكتبه في السجل. عند وجوده يُستخدم أولاً، وعند غيابه يعمل مفتاح الخادم.
          </p>
        </div>
      </div>

      {savedKey && !editing ? (
        <div className="mt-4 rounded-2xl border border-stone-100 p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-foreground" dir="ltr">{maskVoiceAdKey(savedKey)}</span>
            {savedProvider && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">{providerLabel[savedProvider]}</span>}
          </div>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-muted-foreground"><ShieldCheck size={14} /> محفوظ في هذا الجهاز. لا يُعرض كاملاً مرة أخرى.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={startEdit} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-black text-primary-foreground transition active:scale-[0.98]"><Save size={16} />استبدال</button>
            <button type="button" onClick={remove} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-black text-red-700 transition active:scale-[0.98]"><Trash2 size={16} />حذف</button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-stone-100 p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-primary">ألصق المفتاح هنا</span>
            <button type="button" onClick={() => setMasked(current => !current)} className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">{masked ? <Eye size={15} /> : <EyeOff size={15} />}{masked ? 'إظهار مؤقت' : 'إخفاء'}</button>
          </div>
          <input
            value={draft}
            onChange={event => { setDraft(event.target.value); setError(''); }}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            style={{ WebkitTextSecurity: masked ? 'disc' : 'none' } as React.CSSProperties}
            className="min-h-11 w-full rounded-xl border border-stone-100 bg-secondary/70 p-3 text-left text-sm outline-none focus:border-primary"
            dir="ltr"
            placeholder="gsk_xxxx"
            aria-label="مفتاح إعلان الصوت"
          />
          {error && <p className="mt-2 text-xs font-bold text-red-700">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={!draft.trim()} onClick={save} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-black text-primary-foreground transition active:scale-[0.98] disabled:opacity-50"><Save size={16} />حفظ في هذا الجهاز</button>
            {editing && <button type="button" onClick={() => { setEditing(false); setDraft(''); setError(''); }} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-secondary px-4 text-sm font-black text-primary transition active:scale-[0.98]">إلغاء</button>}
          </div>
        </div>
      )}
    </section>
  );
}
