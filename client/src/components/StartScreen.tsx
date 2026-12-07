// شاشة البداية: ثلاث بطاقات كبيرة يختار منها المستخدم مسار تجهيز إعلانه.
// الأولى تفتح المسار الحالي (تفريغ وخلفية)، الثانية وضع «نص تسويقي سريع» الحالي،
// والثالثة مسار «إعلان بالصوت» على هيئة محادثة.

import { Camera, Keyboard, Mic } from 'lucide-react';
import React from 'react';

const EMBEDDED_ANDROID_APP = import.meta.env.VITE_EMBEDDED_ANDROID_APP === 'true';
const LOGO_URL = EMBEDDED_ANDROID_APP ? '/app-logo.png' : '/manus-storage/marwan-designer-logo_df9b28d4.png';

interface PathCard {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}

const PATHS: PathCard[] = [
  {
    href: '/studio',
    icon: <Camera size={26} />,
    title: 'صورة وتفريغ',
    description: 'ارفع صورة القطعة، نفرّغها ونغيّر الخلفية ثم نكتب النص.',
  },
  {
    href: '/studio?mode=quick',
    icon: <Keyboard size={26} />,
    title: 'نص تسويقي فقط',
    description: 'اكتب بيانات الإعلان بنفسك واحصل على النص جاهزًا.',
  },
  {
    href: '/voice',
    icon: <Mic size={26} />,
    title: 'بالصوت كالمحادثة',
    description: 'ارفع الصورة وتكلّم، والنص يظهر تحتها في محادثة.',
  },
];

export default function StartScreen() {
  return (
    <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-[#fffdf6] p-4">
      <header className="mt-4 flex flex-col items-center text-center">
        <img src={LOGO_URL} alt="" className="h-14 w-14 object-contain" />
        <h1 className="mt-2 text-xl font-black text-primary">غرفة الملابس</h1>
        <p className="mt-1 text-sm font-bold text-muted-foreground">كيف تريد أن تجهّز إعلانك؟</p>
      </header>

      <section className="mt-6 flex flex-1 flex-col gap-3">
        {PATHS.map(path => (
          <button
            key={path.href}
            type="button"
            onClick={() => { window.location.href = path.href; }}
            className="flex items-center gap-3 rounded-3xl bg-white p-4 text-right shadow-[0_12px_32px_rgba(37,35,95,0.08)] active:scale-[0.98]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              {path.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-black text-primary">{path.title}</span>
              <span className="mt-0.5 block text-xs font-bold leading-5 text-muted-foreground">{path.description}</span>
            </span>
          </button>
        ))}
      </section>

      <p className="pb-4 text-center text-[11px] font-bold text-muted-foreground">كل المسارات تحفظ عملك على جهازك.</p>
    </main>
  );
}
