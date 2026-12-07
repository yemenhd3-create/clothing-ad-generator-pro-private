// معاينة بصرية (وضع التطوير فقط، ?voice-chat-check): تعرض بطاقات المحادثة بحالاتها
// الأربع — معلقة بلا اتصال، تُعالج، جاهزة، وخطأ — ببيانات وهمية بلا شبكة ولا تخزين.

import VoiceChatItemCard from '@/components/VoiceChatItemCard';
import type { VoiceChatItem } from '@shared/voiceChat';
import React from 'react';

const SAMPLE_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#f5ecd7"/><text x="200" y="150" font-size="28" text-anchor="middle" fill="#8a6d3b">صورة قطعة تجريبية</text></svg>');

const base: Omit<VoiceChatItem, 'status'> = {
  id: 'sample',
  imageDataUrl: SAMPLE_IMAGE,
  audioDataUrl: '',
  audioMime: 'audio/webm',
  durationMs: 21_000,
  createdAt: Date.now(),
  transcript: 'طقم بناتي السعر خمسة آلاف',
  marketing: '🔥 *ب 5000 ريال فقط*\n✨ *طقم بناتي* ✨\n⚡ الألوان محدودة… اطلبي الآن قبل ما يخلص لونك',
  variant: 0,
  bold: false,
};

const noop = () => {};

export default function VoiceChatVisualCheck() {
  return (
    <main dir="rtl" className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 bg-[#fffdf6] p-4">
      <h1 className="text-base font-black text-primary">معاينة بطاقات محادثة الصوت</h1>
      <VoiceChatItemCard item={{ ...base, id: 'pending', status: 'pending' }} isOnline={false} onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
      <VoiceChatItemCard item={{ ...base, id: 'processing', status: 'processing' }} isOnline onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
      <VoiceChatItemCard item={{ ...base, id: 'ready', status: 'ready' }} isOnline onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
      <VoiceChatItemCard item={{ ...base, id: 'bold', status: 'ready', bold: true }} isOnline onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
      <VoiceChatItemCard item={{ ...base, id: 'error', status: 'error', errorText: 'خدمة التفريغ المجانية مشغولة الآن. أعد المحاولة بعد قليل.' }} isOnline onRetry={noop} onChangeVariant={noop} onSaveEdit={noop} onToggleBold={noop} onShare={noop} />
    </main>
  );
}
