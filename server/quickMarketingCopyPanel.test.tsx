// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdDetails } from '../shared/types';
import { DEFAULT_MARKETING_TEXT_PREFERENCES, resolveMarketingTextPreferences } from '../shared/marketingText';

import QuickMarketingCopyPanel from '../client/src/components/QuickMarketingCopyPanel';

function buildDetails(patch: Partial<AdDetails> = {}): AdDetails {
  return {
    productName: '', headline: '', discount: '', quantity: '', colors: [], price: '', currency: 'ريال',
    features: [], storeName: '', storePhone: '', marketingText: '', ...patch,
  };
}

function renderPanel(details: AdDetails, overrides: Record<string, unknown> = {}) {
  const props = {
    details,
    onChange: vi.fn(),
    onGenerate: vi.fn(),
    isGenerating: false,
    onCopy: vi.fn(),
    onShareWhatsApp: vi.fn(),
    onSwitchToFull: vi.fn(),
    ...overrides,
  };
  render(<QuickMarketingCopyPanel {...(props as Parameters<typeof QuickMarketingCopyPanel>[0])} />);
  return props;
}

describe('لوحة النص التسويقي السريع (مسار صورتي جاهزة)', () => {
  afterEach(cleanup);

  it('الواجهة الافتراضية: خانة حرة واحدة وزر النص فقط، والحقول مخفية', () => {
    renderPanel(buildDetails());
    expect(screen.getByLabelText('وصف حر للقطعة والعروض')).toBeTruthy();
    expect(screen.getByText('اكتب لي النص الآن')).toBeTruthy();
    expect(screen.queryByPlaceholderText('مثال: فستان سهرة أحمر')).toBeNull();
    expect(screen.queryByPlaceholderText('5000')).toBeNull();
    expect(screen.queryByPlaceholderText('77xxxxxxx')).toBeNull();
  });

  it('الكتابة في الخانة الحرة تحفظ كتعليمات مخصصة تصل للمولد', () => {
    const props = renderPanel(buildDetails());
    fireEvent.change(screen.getByLabelText('وصف حر للقطعة والعروض'), { target: { value: 'فستان أحمر، خصم 20%' } });
    expect(props.onChange).toHaveBeenCalledWith({
      marketingPreferences: { ...DEFAULT_MARKETING_TEXT_PREFERENCES, customInstructions: 'فستان أحمر، خصم 20%' },
    });
  });

  it('زر «المزيد» يعرض شرائح الأسلوب والحقول المنفصلة ويخفيها عند الضغط مجدداً', () => {
    renderPanel(buildDetails());
    fireEvent.click(screen.getByText('المزيد'));
    expect(screen.getByText('الأسلوب والنبرة:')).toBeTruthy();
    expect(screen.getByText('طول النص:')).toBeTruthy();
    expect(screen.getByText('الحملة:')).toBeTruthy();
    expect(screen.getByText('التنسيق:')).toBeTruthy();
    expect(screen.getByPlaceholderText('مثال: فستان سهرة أحمر')).toBeTruthy();
    expect(screen.getByPlaceholderText('5000')).toBeTruthy();
    expect(screen.getByPlaceholderText('77xxxxxxx')).toBeTruthy();
    fireEvent.click(screen.getByText('إخفاء'));
    expect(screen.queryByPlaceholderText('مثال: فستان سهرة أحمر')).toBeNull();
  });

  it('شريحة النبرة ترسل الاختيار ضمن تفضيلات التسويق', () => {
    const props = renderPanel(buildDetails());
    fireEvent.click(screen.getByText('المزيد'));
    fireEvent.click(screen.getByText('مرح ومبهج'));
    expect(props.onChange).toHaveBeenCalledWith({
      marketingPreferences: { ...DEFAULT_MARKETING_TEXT_PREFERENCES, tone: 'playful' },
    });
  });

  it('زر التوليد يستدعي onGenerate بالصيغة الأولى', () => {
    const props = renderPanel(buildDetails({ productName: 'عباية' }));
    fireEvent.click(screen.getByText('اكتب لي النص الآن'));
    expect(props.onGenerate).toHaveBeenCalledWith(1);
  });

  it('بعد وجود نص تظهر أزرار النسخ والواتساب وصيغة أخرى', () => {
    const props = renderPanel(buildDetails({ productName: 'عباية', marketingText: 'نص جاهز للنشر', marketingTextEngine: 'local' }));
    fireEvent.click(screen.getByText('نسخ'));
    expect(props.onCopy).toHaveBeenCalled();
    fireEvent.click(screen.getByText('واتساب'));
    expect(props.onShareWhatsApp).toHaveBeenCalled();
    fireEvent.click(screen.getByText('صيغة أخرى'));
    expect(props.onGenerate).toHaveBeenCalledWith(2);
  });

  it('زر التصميم الكامل يعيد للمسار الأصلي', () => {
    const props = renderPanel(buildDetails());
    fireEvent.click(screen.getByText(/أريد تصميم الإعلان كاملاً/));
    expect(props.onSwitchToFull).toHaveBeenCalled();
  });

  it('أثناء التوليد يظهر التحميل ويتعطل الزر', () => {
    renderPanel(buildDetails(), { isGenerating: true });
    const button = screen.getByText('جارٍ تحسين النص…').closest('button');
    expect(button?.disabled).toBe(true);
  });
});

describe('إصلاحات ملاحظات مروان على الهاتف', () => {
  afterEach(cleanup);

  it('يحافظ على المسافات أثناء الكتابة على لوحة مفاتيح Android (تركيب النص)', () => {
    function Harness() {
      const [details, setDetails] = React.useState<AdDetails>(buildDetails());
      return <QuickMarketingCopyPanel details={details} onChange={patch => setDetails(current => ({ ...current, ...patch }))} onGenerate={vi.fn()} isGenerating={false} onCopy={vi.fn()} onShareWhatsApp={vi.fn()} onSwitchToFull={vi.fn()} />;
    }
    render(<Harness />);
    const field = screen.getByLabelText('وصف حر للقطعة والعروض') as HTMLTextAreaElement;

    fireEvent.compositionStart(field);
    fireEvent.change(field, { target: { value: 'فستان ' } });
    fireEvent.compositionEnd(field);
    expect(field.value).toBe('فستان ');

    fireEvent.change(field, { target: { value: 'فستان بلوشيتتة' } });
    expect(field.value).toBe('فستان بلوشيتتة');
    expect(field.value).toContain(' ');
  });

  it('طول النص الافتراضي قصير (أساسي) في الشريحة وفي التفضيلات المحلولة', () => {
    expect(resolveMarketingTextPreferences(undefined).length).toBe('short');
    renderPanel(buildDetails());
    fireEvent.click(screen.getByText('المزيد'));
    const basicChip = screen.getByRole('button', { name: 'أساسي' });
    expect(basicChip.getAttribute('aria-pressed')).toBe('true');
  });
});
