// معاينة بصرية (وضع التطوير فقط، ?voice-chat-check): تعرض بطاقة بحالاتها، وأمامها
// القوالب الأربعة لزر «تغيير النص» مبنية من جملة مروان الحرفية — بلا شبكة ولا تخزين.

import VoiceChatItemCard from '@/components/VoiceChatItemCard';
import { parseVoiceTranscript } from '@shared/voiceFields';
import { buildVoiceMarketingText } from '@shared/voiceMarketing';
import type { VoiceChatItem } from '@shared/voiceChat';
import React from 'react';

const SAMPLE_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#f5ecd7"/><text x="200" y="150" font-size="28" text-anchor="middle" fill="#8a6d3b">صورة قطعة تجريبية</text></svg>');

const MARWAN_SENTENCE = 'فستان بناتي جميل جدا متوفر لدينا ثلاثة الوان الاصفر والاسود والرمادي الكمية ٥٠ قطعة السعر ٥ الف ريال خصم ٢٠% المقاسات متوسط وصغير وكبير';

const base: Omit<VoiceChatItem, 'status'> = {
  id: 'sample',
  imageDataUrl: SAMPLE_IMAGE,
  audioDataUrl: '',
  audioMime: 'audio/webm',
  durationMs: 21_000,
  createdAt: Date.now(),
  transcript: MARWAN_SENTENCE,
  marketing: '',
  variant: 0,
  bold: false,
};

const noop = () => {};

export default function VoiceChatVisualCheck() {
  const fields = parseVoiceTranscript(MARWAN_SENTENCE);
  const variants = [0, 1, 2, 3].map(v => buildVoiceMarketingText(fields, { storeName: '' }, v));
  return (
    <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 bg-[#fffdf6] p-4">
      <h1 className="text-base font-black text-primary">قوالب «تغيير النص» الأربعة من جملة مروان</h1>
      {variants.map((marketing, v) => (
        <section key={v}>
          <p className="mb-1 text-xs font-bold text-muted-foreground">القالب {v + 1}</p>
          <VoiceChatItemCard item={{ ...base, id: `variant-${v}`, status: 'ready', marketing, variant: v }} isOnline onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
        </section>
      ))}
    </main>
  );
}
