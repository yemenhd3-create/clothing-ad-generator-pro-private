// معاينة بصرية (وضع التطوير فقط، ?voice-ad-key-check): بطاقة «مفتاح إعلان الصوت»
// في حالتيها — فارغة بلا مفتاح، ومحفوظة بقناع آخر أربعة محارف — بلا شبكة ولا تخزين فعلي.

import VoiceAdKeyCard from '@/components/VoiceAdKeyCard';
import React from 'react';

export default function VoiceAdKeyVisualCheck() {
  return (
    <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 bg-[#fffdf6] p-4">
      <h1 className="text-base font-black text-primary">معاينة بطاقة مفتاح إعلان الصوت</h1>
      <VoiceAdKeyCard />
      <VoiceAdKeyCard previewSavedKey="gsk_previewONLYnotreal0000wxyz" />
    </main>
  );
}
