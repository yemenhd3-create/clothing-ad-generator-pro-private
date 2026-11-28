import { ScanLine } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { analyzeImageQuality, type ImageQualityWarning } from '@/lib/imageQuality';

/** يولّد صورة صغيرة باهتة وضبابية لاختبار الفاحص عليها. */
function makePoorImage(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#4a4a52';
  context.fillRect(0, 0, 320, 320);
  context.fillStyle = '#55555e';
  context.beginPath();
  context.arc(160, 160, 90, 0, Math.PI * 2);
  context.fill();
  return canvas.toDataURL('image/png');
}

/**
 * معاينة تطويرية لفاحص جودة الصورة: يشغّل التحليل الحقيقي على صورة ضعيفة مولّدة.
 * تُفتح من ?image-quality-check أثناء التطوير فقط.
 */
export default function ImageQualityVisualCheck() {
  const [source] = useState(makePoorImage);
  const [warnings, setWarnings] = useState<ImageQualityWarning[] | null>(null);
  useEffect(() => {
    analyzeImageQuality(source).then(setWarnings);
  }, [source]);
  return (
    <div dir="rtl" className="min-h-screen bg-background p-4">
      <p className="mb-3 rounded-xl bg-white p-3 text-sm font-bold text-stone-700 shadow-sm">معاينة فاحص جودة الصورة (وضع تطويري) — صورة ضعيفة مولّدة.</p>
      <div className="rounded-[28px] border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-black text-primary"><ScanLine size={18} /> نتيجة الفحص</h3>
        <img src={source} alt="عينة ضعيفة" className="mx-auto mt-3 w-40 rounded-2xl border" />
        {warnings === null ? (
          <p className="mt-3 text-xs text-muted-foreground">جارٍ الفحص…</p>
        ) : warnings.length === 0 ? (
          <p className="mt-3 text-xs font-bold text-emerald-700">لا تنبيهات.</p>
        ) : (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-black text-amber-800">ملاحظة عن جودة الصورة</p>
            <ul className="mt-2 space-y-1">
              {warnings.map(warning => (
                <li key={warning.id} className="text-[11px] leading-5 text-amber-900">• {warning.message}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
