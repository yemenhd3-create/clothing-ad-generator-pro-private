import React from 'react';
import { TooltipProvider } from './ui/tooltip';
import { Toaster } from './ui/sonner';
import Home from '@/pages/Home';

/** معاينة تطوير للتطبيق الكامل (وضع صديق) لفحص التنقل وتبويب «متجري». */
export default function StoreNavVisualCheck() {
  return <TooltipProvider><Home friendTestMode /><Toaster /></TooltipProvider>;
}
