import { Copy, LoaderCircle, RefreshCw, Send, SlidersHorizontal, Sparkles, Wand2 } from 'lucide-react';
import React, { useState } from 'react';
import type { AdDetails } from '@shared/types';
import type { MarketingTextCampaign, MarketingTextEmphasis, MarketingTextLength, MarketingTextTone } from '@shared/types';
import { DEFAULT_MARKETING_TEXT_PREFERENCES, MARKETING_TEXT_CAMPAIGN_LABELS, MARKETING_TEXT_EMPHASIS_LABELS, MARKETING_TEXT_TONE_LABELS, resolveMarketingTextPreferences } from '@shared/marketingText';
import MarketingPreferenceChips from './MarketingPreferenceChips';

const toneOptions = Object.entries(MARKETING_TEXT_TONE_LABELS) as Array<[MarketingTextTone, string]>;
const campaignOptions = Object.entries(MARKETING_TEXT_CAMPAIGN_LABELS) as Array<[MarketingTextCampaign, string]>;
const lengthOptions: Array<[MarketingTextLength, string]> = [['concise', 'مختصر'], ['short', 'أساسي'], ['medium', 'متوسط'], ['long', 'كبير']];
const emphasisOptions = Object.entries(MARKETING_TEXT_EMPHASIS_LABELS) as Array<[MarketingTextEmphasis, string]>;

interface QuickMarketingCopyPanelProps {
  details: AdDetails;
  onChange: (patch: Partial<AdDetails>) => void;
  onGenerate: (variant: number) => void;
  isGenerating: boolean;
  onCopy: () => void;
  onShareWhatsApp: () => void;
  onSwitchToFull: () => void;
}

/**
 * مسار «صورتي جاهزة»: لا تفريغ للخلفية ولا تصميم.
 * الواجهة الافتراضية خانة نص حرة واحدة يكتب فيها صاحب المحل كل شيء،
 * والحقول المنفصلة مخفية تحت زر «خيارات» لمن يريد الدقة.
 */
export default function QuickMarketingCopyPanel({ details, onChange, onGenerate, isGenerating, onCopy, onShareWhatsApp, onSwitchToFull }: QuickMarketingCopyPanelProps) {
  const [variant, setVariant] = useState(1);
  const [showOptions, setShowOptions] = useState(false);
  const hasText = Boolean(details.marketingText.trim());
  const preferences = resolveMarketingTextPreferences(details.marketingPreferences);
  // القيمة المعروضة تُقرأ خاماً بلا تنظيف: clean() داخل resolve يحذف المسافة الزائدة أثناء الكتابة
  // فيكسر تركيب لوحة مفاتيح Android فتلتصق الكلمات. التنظيف يحدث عند التوليد فقط.
  const freeBrief = details.marketingPreferences?.customInstructions || '';
  const setFreeBrief = (value: string) => onChange({ marketingPreferences: { ...DEFAULT_MARKETING_TEXT_PREFERENCES, ...(details.marketingPreferences || {}), customInstructions: value } });
  const updatePreferences = (patch: Record<string, unknown>) => onChange({ marketingPreferences: { ...DEFAULT_MARKETING_TEXT_PREFERENCES, ...(details.marketingPreferences || {}), ...patch } });

  return (
    <div className="space-y-4" dir="rtl">
      <p className="rounded-2xl border border-primary/10 bg-primary/[0.045] p-4 text-xs leading-5 text-muted-foreground">سنستخدم صورتك كما هي: بدون تفريغ خلفية وبدون تعديل. اكتب كل شيء في الخانة ثم اضغط زر النص.</p>

      <label className="block">
        <span className="mb-1 block text-xs font-black text-foreground">اكتب كل شيء عن القطعة هنا</span>
        <textarea
          value={freeBrief}
          maxLength={300}
          rows={3}
          onChange={event => setFreeBrief(event.target.value)}
          placeholder="مثال: فستان سهرة أحمر، السعر 8500 ريال، خصم 20% اليوم فقط، الطلب واتساب 777123456"
          aria-label="وصف حر للقطعة والعروض"
          className="w-full rounded-2xl border border-[#e8e4ed] bg-white p-4 text-sm font-bold leading-7 text-foreground outline-none focus:border-primary"
        />
        <span className="mt-1 block text-left text-[10px] font-bold text-muted-foreground">{freeBrief.length}/300</span>
      </label>

      <button type="button" disabled={isGenerating} onClick={() => onGenerate(variant)} className="reference-primary w-full">
        {isGenerating ? <LoaderCircle className="animate-spin" size={20} /> : <Sparkles size={20} />}
        {isGenerating ? 'جارٍ تحسين النص…' : hasText ? 'حسّن النص مرة أخرى' : 'اكتب لي النص الآن'}
      </button>

      <button type="button" aria-expanded={showOptions} onClick={() => setShowOptions(value => !value)} className="reference-outline w-full">
        <SlidersHorizontal size={16} />{showOptions ? 'إخفاء' : 'المزيد'}
      </button>

      {showOptions && (
        <div className="space-y-3 rounded-2xl border border-primary/15 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-muted-foreground">اختيارات بنقرة واحدة تُحفظ تلقائياً وتُستخدم في كل نص جديد.</p>
          <MarketingPreferenceChips label="الأسلوب والنبرة" options={toneOptions} value={preferences.tone || 'persuasive'} onChange={tone => updatePreferences({ tone })} />
          <MarketingPreferenceChips label="طول النص" options={lengthOptions} value={preferences.length || 'medium'} onChange={length => updatePreferences({ length })} />
          <MarketingPreferenceChips label="الحملة" options={campaignOptions} value={preferences.campaign || 'professional'} onChange={campaign => updatePreferences({ campaign })} />
          <MarketingPreferenceChips label="التنسيق" options={emphasisOptions} value={preferences.emphasis || 'featured'} onChange={emphasis => updatePreferences({ emphasis, format: 'whatsapp' })} />
          <p className="border-t border-primary/10 pt-3 text-[11px] font-bold text-muted-foreground">حقول دقيقة اختيارية؛ ما تكتبه هنا يُدمج مع الخانة الحرة.</p>
          <label className="block">
            <span className="mb-1 block text-xs font-black text-foreground">اسم المنتج</span>
            <input type="text" value={details.productName} onChange={event => onChange({ productName: event.target.value })} placeholder="مثال: فستان سهرة أحمر" className="w-full rounded-xl border border-[#e8e4ed] bg-white px-4 py-3 text-sm font-bold text-foreground outline-none focus:border-primary" />
          </label>
          <div className="flex gap-3">
            <label className="block flex-1">
              <span className="mb-1 block text-xs font-black text-foreground">السعر (اختياري)</span>
              <input type="text" inputMode="numeric" value={details.price} onChange={event => onChange({ price: event.target.value })} placeholder="5000" className="w-full rounded-xl border border-[#e8e4ed] bg-white px-4 py-3 text-sm font-bold text-foreground outline-none focus:border-primary" />
            </label>
            <label className="block w-28">
              <span className="mb-1 block text-xs font-black text-foreground">العملة</span>
              <input type="text" value={details.currency} onChange={event => onChange({ currency: event.target.value })} placeholder="ريال" className="w-full rounded-xl border border-[#e8e4ed] bg-white px-4 py-3 text-sm font-bold text-foreground outline-none focus:border-primary" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-black text-foreground">رقم واتساب المتجر (اختياري)</span>
            <input type="tel" inputMode="tel" dir="ltr" value={details.storePhone} onChange={event => onChange({ storePhone: event.target.value })} placeholder="77xxxxxxx" className="w-full rounded-xl border border-[#e8e4ed] bg-white px-4 py-3 text-left text-sm font-bold text-foreground outline-none focus:border-primary" />
          </label>
        </div>
      )}

      {hasText && (
        <div className="space-y-3">
          <textarea value={details.marketingText} onChange={event => onChange({ marketingText: event.target.value })} rows={7} className="w-full rounded-2xl border border-[#e8e4ed] bg-white p-4 text-sm font-bold leading-7 text-foreground outline-none focus:border-primary" aria-label="النص التسويقي" />
          <p className="text-center text-[11px] font-bold text-muted-foreground">{details.marketingTextEngine === 'cloud' ? 'نص محسّن بأفضل نموذج متاح — عدّله بحرية' : 'نص فوري من مولد الهاتف — عدّله بحرية'}</p>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={onCopy} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-primary px-2 text-sm font-black text-primary-foreground transition active:scale-[.98]"><Copy size={17} />نسخ</button>
            <button type="button" onClick={onShareWhatsApp} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-2 text-sm font-black text-white transition active:scale-[.98]"><Send size={17} />واتساب</button>
            <button type="button" disabled={isGenerating} onClick={() => { const next = variant + 1; setVariant(next); onGenerate(next); }} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-primary/20 bg-white px-2 text-sm font-black text-primary transition active:scale-[.98] disabled:opacity-50"><RefreshCw size={17} />صيغة أخرى</button>
          </div>
        </div>
      )}

      <button type="button" onClick={onSwitchToFull} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#e8e4ed] bg-white px-4 text-xs font-black text-muted-foreground transition active:scale-[.98]">
        <Wand2 size={16} />أريد تصميم الإعلان كاملاً (تفريغ الخلفية)
      </button>
    </div>
  );
}
