import { useEffect, useState } from 'react';
import { DEFAULT_AD_DETAILS, DEFAULT_TEMPLATE_SETTINGS } from '@shared/types';
import { renderAd } from '@/lib/canvasRenderer';
import { WardrobeToolBar } from '@/pages/Home';

const garment = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900" viewBox="0 0 700 900"><path d="M220 165 310 105h80l90 60 105 120-78 72-42-48 38 476H197l38-476-42 48-78-72z" fill="#D01720"/><path d="M310 105c0 70 80 70 80 0" fill="none" stroke="#8B1020" stroke-width="20"/><path d="M240 500h220" stroke="#F8D6D9" stroke-width="18"/></svg>')}`;

export default function StudioSheetVisualCheck() {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    let active = true;
    renderAd(DEFAULT_AD_DETAILS, { ...DEFAULT_TEMPLATE_SETTINGS, size: 'story' }, garment, { width: 350, height: 620, visualMode: 'garment' })
      .then(url => { if (active) setPreview(url); });
    return () => { active = false; };
  }, []);

  return (
    <main className="flex min-h-screen justify-center bg-slate-300" dir="rtl">
      <div className="flex min-h-screen w-full max-w-[400px] flex-col bg-[#fffdf6]">
        <header className="flex items-center gap-3 border-b border-[#ece8f4] bg-white px-4 py-3">
          <span className="text-sm font-black text-[#1f1c3b]">معاينة الإعلان</span>
        </header>
        <div className="relative flex flex-1 flex-col">
          <section className="relative z-0 flex h-[45vh] min-h-[280px] items-center justify-center bg-[#fffdf6] px-3 py-3">
            {preview && <img src={preview} alt="معاينة" className="max-h-full max-w-full rounded-xl object-contain shadow-sm" />}
          </section>
          <WardrobeToolBar activeTool={null} onTool={() => undefined} onDownload={() => undefined} onShareImage={() => undefined} onShareWhatsApp={() => undefined} onNewAd={() => undefined} />
        </div>
      </div>
    </main>
  );
}
