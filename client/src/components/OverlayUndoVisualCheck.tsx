import React, { useState } from 'react';
import { DEFAULT_TEMPLATE_SETTINGS, type TemplateSettings } from '@shared/types';
import { StudioOverlayEditor } from '@/pages/Home';

/**
 * معاينة تطويرية لتراجع/إعادة تحريك طبقات النص والسعر.
 * تُفتح من ?overlay-undo-check أثناء التطوير فقط.
 */
export default function OverlayUndoVisualCheck() {
  const [settings, setSettings] = useState<TemplateSettings>({ ...DEFAULT_TEMPLATE_SETTINGS });
  return (
    <div dir="rtl" className="min-h-screen bg-background p-4">
      <p className="mb-3 rounded-xl bg-white p-3 text-sm font-bold text-stone-700 shadow-sm">معاينة تراجع/إعادة التحريك (وضع تطويري).</p>
      <div className="rounded-[28px] border bg-card p-5 shadow-sm">
        <StudioOverlayEditor settings={settings} disabled={false} onChange={patch => setSettings(current => ({ ...current, ...patch }))} />
        <p className="mt-3 text-[11px] font-bold text-muted-foreground">
          موضع النص الحالي: {Math.round((settings.studioCaptionPosition?.x ?? 0.73) * 100)}% / {Math.round((settings.studioCaptionPosition?.y ?? 0.055) * 100)}%
        </p>
      </div>
    </div>
  );
}
