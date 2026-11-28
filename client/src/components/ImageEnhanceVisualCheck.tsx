import { Wand2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { enhanceImageLocally, type LocalEnhancementResult } from '@/lib/imageEnhance';

/** صورة ضعيفة مولّدة: صغيرة، داكنة، وحوافها ناعمة. */
function makeWeakImage(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 520;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#3f3f45';
  context.fillRect(0, 0, 420, 520);
  context.fillStyle = '#6a4a4a';
  context.fillRect(130, 150, 160, 240);
  context.fillStyle = '#593f3f';
  context.fillRect(90, 150, 50, 130);
  context.fillRect(280, 150, 50, 130);
  // تعويم خفيف لمحاكاة الضبابية
  const blurred = document.createElement('canvas');
  blurred.width = 420;
  blurred.height = 520;
  const blurContext = blurred.getContext('2d')!;
  blurContext.filter = 'blur(2px)';
  blurContext.drawImage(canvas, 0, 0);
  return blurred.toDataURL('image/png');
}

/**
 * معاينة تطويرية للتحسين المحلي التلقائي: الأصلية مقابل المحسّنة على الجهاز.
 * تُفتح من ?image-enhance-check أثناء التطوير فقط.
 */
export default function ImageEnhanceVisualCheck() {
  const [source] = useState(makeWeakImage);
  const [result, setResult] = useState<LocalEnhancementResult | null>(null);
  useEffect(() => {
    enhanceImageLocally(source).then(setResult);
  }, [source]);
  return (
    <div dir="rtl" className="min-h-screen bg-background p-4">
      <p className="mb-3 rounded-xl bg-white p-3 text-sm font-bold text-stone-700 shadow-sm">معاينة التحسين المحلي (وضع تطويري) — صورة ضعيفة مولّدة.</p>
      <div className="rounded-[28px] border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-black text-primary"><Wand2 size={18} /> قبل وبعد التحسين</h3>
        {result && (
          <p className="mt-2 text-xs font-bold text-muted-foreground">
            {result.changed ? `طُبّق: ${result.applied.join('، ')}` : 'الصورة جيدة، لا تحسين.'}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <figure>
            <img src={source} alt="الأصلية" className="w-full rounded-2xl border" />
            <figcaption className="mt-1 text-center text-[11px] font-black text-muted-foreground">الأصلية</figcaption>
          </figure>
          <figure>
            {result ? (
              <img src={result.dataUrl} alt="المحسّنة" className="w-full rounded-2xl border border-primary/30" />
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl border text-xs text-muted-foreground">جارٍ التحسين…</div>
            )}
            <figcaption className="mt-1 text-center text-[11px] font-black text-primary">المحسّنة على الجهاز</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
