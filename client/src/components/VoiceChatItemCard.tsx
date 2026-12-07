// بطاقة واحدة في محادثة «إعلان بالصوت»: الصورة، وتحتها النص التسويقي، وأيقوناته الأربع.
// مكوّن عرض خالص بلا شبكة ولا تخزين: يستقبل البطاقة ودوال الحدث، فيسهل فحصه بصريًا واختباره.

import { pendingLabel, voiceChatShareText, type VoiceChatItem } from '@shared/voiceChat';
import { Bold, Pencil, RefreshCw, Share2 } from 'lucide-react';
import React, { useState } from 'react';

const ICON_BTN_BASE = 'flex h-10 w-10 items-center justify-center rounded-full border shadow-sm active:scale-95 disabled:opacity-40';
const ICON_BTN_IDLE = `${ICON_BTN_BASE} border-primary/20 bg-white text-primary`;
/** الحالة النشطة: لا تجمع لوني خلفية ونص متعارضين في العنصر نفسه — صرّح بكل زوج على حدة. */
const ICON_BTN_ACTIVE = `${ICON_BTN_BASE} border-primary bg-primary text-white`;

export interface VoiceChatItemCardProps {
  item: VoiceChatItem;
  isOnline: boolean;
  onRetry: (item: VoiceChatItem) => void;
  onChangeVariant: (item: VoiceChatItem) => void;
  onSaveEdit: (item: VoiceChatItem, text: string) => void;
  onToggleBold: (item: VoiceChatItem) => void;
  onShare: (item: VoiceChatItem) => void;
}

export default function VoiceChatItemCard({ item, isOnline, onRetry, onChangeVariant, onSaveEdit, onToggleBold, onShare }: VoiceChatItemCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const busy = item.status === 'pending' || item.status === 'processing';
  const ready = item.status === 'ready' && Boolean(item.marketing);

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-[0_12px_32px_rgba(37,35,95,0.08)]" data-testid="voice-chat-card">
      <img src={item.imageDataUrl} alt="صورة القطعة" className="max-h-80 w-full object-contain bg-[#fffdf6]" />

      {item.audioDataUrl && (
        <div className="px-4 pt-3">
          <audio controls src={item.audioDataUrl} className="w-full" preload="metadata" />
        </div>
      )}

      <div className="p-4">
        {busy && (
          <p className="flex items-center gap-2 text-sm font-bold text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
            {item.status === 'processing' ? 'جارٍ تجهيز النص…' : pendingLabel(isOnline)}
          </p>
        )}

        {item.status === 'error' && (
          <div className="space-y-2">
            <p className="text-sm font-bold text-red-600">{item.errorText || 'تعذر تجهيز النص.'}</p>
            <button type="button" onClick={() => onRetry(item)} className="rounded-full bg-primary px-4 py-2 text-sm font-black text-white active:scale-95">
              إعادة المحاولة
            </button>
          </div>
        )}

        {ready && !editing && (
          <>
            <p
              dir="rtl"
              className={`whitespace-pre-wrap text-[15px] leading-7 text-slate-800 ${item.bold ? 'font-black' : 'font-bold'}`}
            >
              {item.marketing}
            </p>
            <div className="mt-3 flex items-center gap-2" dir="rtl">
              <button type="button" title="تغيير النص التسويقي" onClick={() => onChangeVariant(item)} className={ICON_BTN_IDLE}>
                <RefreshCw size={18} />
              </button>
              <button type="button" title="تعديل النص" onClick={() => { setDraft(item.marketing || ''); setEditing(true); }} className={ICON_BTN_IDLE}>
                <Pencil size={18} />
              </button>
              <button type="button" title={item.bold ? 'إلغاء العريض' : 'جعل النص عريضًا'} onClick={() => onToggleBold(item)} className={item.bold ? ICON_BTN_ACTIVE : ICON_BTN_IDLE}>
                <Bold size={18} />
              </button>
              <button type="button" title="مشاركة عبر واتساب" onClick={() => onShare(item)} className={ICON_BTN_IDLE}>
                <Share2 size={18} />
              </button>
            </div>
            {item.bold && (
              <p className="mt-2 text-[11px] font-bold text-muted-foreground">وضع العريض مفعّل: سيظهر النص عريضًا عند لصقه في واتساب.</p>
            )}
          </>
        )}

        {ready && editing && (
          <div className="space-y-2">
            <textarea
              dir="rtl"
              rows={6}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              className="w-full rounded-2xl border border-primary/20 bg-white px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { onSaveEdit(item, draft); setEditing(false); }}
                className="rounded-full bg-primary px-4 py-2 text-sm font-black text-white active:scale-95"
              >
                حفظ
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-full border border-primary/20 bg-white px-4 py-2 text-sm font-black text-primary active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export { voiceChatShareText };
