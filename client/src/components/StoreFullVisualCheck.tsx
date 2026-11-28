import React from 'react';
import StoreHome from './StoreHome';

/** معاينة تطوير لصفحة «متجري» كاملة بكل المداخل كما يراها مالك التطبيق. */
export default function StoreFullVisualCheck() {
  return (
    <main className="flex min-h-screen justify-center bg-slate-200" dir="rtl">
      <div className="flex min-h-screen w-full max-w-[400px] flex-col bg-[#faf7fd] px-3 py-4">
        <StoreHome showAssistant showMessages showDeveloper onOpen={() => undefined} />
      </div>
    </main>
  );
}
