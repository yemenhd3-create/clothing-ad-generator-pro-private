import { Bot, ChevronLeft, Info, MessageCircle, Settings } from 'lucide-react';
import React from 'react';

export type StoreDestination = 'assistant' | 'settings' | 'messages' | 'about';

interface StoreHomeProps {
  showAssistant: boolean;
  showMessages: boolean;
  onOpen: (destination: StoreDestination) => void;
}

/**
 * تبويب «متجري»: كل ما يخص المتجر في مكان واحد بدل تبويبات متفرقة.
 * القائد المحلي والإعدادات والرسائل وحول التطبيق تفتح من هنا.
 */
export default function StoreHome({ showAssistant, showMessages, onOpen }: StoreHomeProps) {
  const entries: Array<{ id: StoreDestination; icon: typeof Bot; title: string; description: string }> = [
    ...(showAssistant ? [{ id: 'assistant' as const, icon: Bot, title: 'القائد المحلي', description: 'مساعدك الذكي على الهاتف: يخطط ويكتب ويتذكر تفضيلات متجرك.' }] : []),
    { id: 'settings', icon: Settings, title: 'إعدادات الإعلان', description: 'الشعار، الألوان، بيانات المركز، وتذييل الإعلان.' },
    ...(showMessages ? [{ id: 'messages' as const, icon: MessageCircle, title: 'رسائل المشروع', description: 'تنبيهات ورسائل من فريق التطبيق.' }] : []),
    { id: 'about', icon: Info, title: 'حول التطبيق', description: 'الإصدار، الخصوصية، وطريقة العمل.' },
  ];

  return (
    <section className="space-y-3" aria-label="متجري" dir="rtl">
      <div className="mb-1 px-1">
        <h2 className="text-xl font-black text-foreground">متجري</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">كل ما يخص متجرك في مكان واحد: المساعد، الإعدادات، والرسائل.</p>
      </div>
      {entries.map(entry => (
        <button
          key={entry.id}
          type="button"
          onClick={() => onOpen(entry.id)}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#ece8f0] bg-white p-4 text-right shadow-sm transition active:scale-[0.98]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><entry.icon size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-foreground">{entry.title}</span>
            <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">{entry.description}</span>
          </span>
          <ChevronLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      ))}
    </section>
  );
}
