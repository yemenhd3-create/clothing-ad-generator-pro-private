import React, { useState } from 'react';
import GarmentCropEditor from './GarmentCropEditor';

/** صورة مولّدة: خلفية فاتحة وقميص أحمر في المنتصف لاختبار اقتراح القص. */
function makeShirtImage(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 800;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#f2f0ea';
  context.fillRect(0, 0, 600, 800);
  context.fillStyle = '#b43232';
  // جسم القميص
  context.fillRect(190, 260, 220, 320);
  // الأكمام
  context.fillRect(130, 260, 70, 170);
  context.fillRect(400, 260, 70, 170);
  // الياقة
  context.fillStyle = '#f2f0ea';
  context.beginPath();
  context.arc(300, 260, 35, 0, Math.PI);
  context.fill();
  return canvas.toDataURL('image/png');
}

/**
 * معاينة تطويرية لاقتراح القص التلقائي في محرر القص.
 * تُفتح من ?crop-suggestion-check أثناء التطوير فقط.
 */
export default function CropSuggestionVisualCheck() {
  const [source] = useState(makeShirtImage);
  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <GarmentCropEditor source={source} onSave={() => undefined} onUseOriginal={() => undefined} itemLabel="صورة تجريبية مولّدة" />
    </div>
  );
}
