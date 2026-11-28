import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { Toaster } from './ui/sonner';

/**
 * معاينة تطويرية لتنبيه «حسّنا الصورة تلقائياً»: يجب أن يطفو في الأعلى
 * ويختفي تلقائياً بدل تغطية الأزرار أسفل الشاشة.
 */
export default function EnhanceToastVisualCheck() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      toast.message('حسّنا الصورة تلقائياً على جهازك', {
        description: 'تحسين محلي بلا رفع لأي خادم: رفع الدقة، تصحيح الإضاءة والتباين، شحذ الحواف.',
        position: 'top-center',
        duration: 6000,
        action: { label: 'استخدام الأصلية', onClick: () => undefined },
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main dir="rtl" className="flex min-h-screen flex-col bg-[#faf7fd]">
      <Toaster />
      <div className="flex-1 p-4">
        <p className="rounded-xl bg-white p-3 text-sm font-bold text-stone-700 shadow-sm">معاينة تنبيه التحسين التلقائي (وضع تطويري).</p>
      </div>
      <div className="sticky bottom-0 space-y-2 border-t border-primary/10 bg-white p-4">
        <button type="button" className="reference-primary w-full">إنشاء صورة الاستديو</button>
        <button type="button" className="reference-outline w-full">صورتي جاهزة — أريد نصاً تسويقياً فقط</button>
      </div>
    </main>
  );
}
