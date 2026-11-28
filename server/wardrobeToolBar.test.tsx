// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WARDROBE_TOOL_GROUPS, WardrobeToolBar } from '../client/src/pages/Home';

function renderBar(onTool = vi.fn()) {
  const props = {
    activeTool: null,
    onTool,
    onDownload: vi.fn(),
    onShareImage: vi.fn(),
    onShareWhatsApp: vi.fn(),
    onNewAd: vi.fn(),
  } as const;
  render(<WardrobeToolBar {...props} />);
  return props;
}

describe('شريط أدوات الاستديو الجديد (ورقة تعديل)', () => {
  it('يعرض زر «تعديل الإعلان» وأزرار المشاركة ويخفي الأدوات التسع', () => {
    renderBar();
    expect(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/)).toBeTruthy();
    expect(screen.getByText('مشاركة في واتساب')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
  });

  it('يفتح الورقة بخمس مجموعات مفهومة', () => {
    renderBar();
    fireEvent.click(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/));
    expect(screen.getByRole('dialog')).toBeTruthy();
    for (const group of WARDROBE_TOOL_GROUPS) {
      expect(screen.getByText(group.label)).toBeTruthy();
    }
    expect(WARDROBE_TOOL_GROUPS.length).toBe(5);
    cleanup();
  });

  it('المجموعة الأحادية تفتح أداتها مباشرة وتغلق الورقة', () => {
    const props = renderBar();
    fireEvent.click(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/));
    fireEvent.click(screen.getByText('حجم القطعة وموضعها'));
    expect(props.onTool).toHaveBeenCalledWith('size');
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
  });

  it('المجموعة المتعددة تتوسع ثم تفتح الأداة المختارة', () => {
    const props = renderBar();
    fireEvent.click(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/));
    fireEvent.click(screen.getByText('القالب والمظهر'));
    fireEvent.click(screen.getByText('خلفية'));
    expect(props.onTool).toHaveBeenCalledWith('backdrop');
    cleanup();
  });

  it('مجموعة النصوص تفتح نص واتساب', () => {
    const props = renderBar();
    fireEvent.click(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/));
    fireEvent.click(screen.getByText('النصوص التسويقية'));
    fireEvent.click(screen.getByText('نص واتساب'));
    expect(props.onTool).toHaveBeenCalledWith('marketing');
    cleanup();
  });

  it('زر الإغلاق يخفي الورقة دون فتح أداة', () => {
    const props = renderBar();
    fireEvent.click(screen.getByText(/تعديل الإعلان — كل الأدوات هنا/));
    fireEvent.click(screen.getByLabelText('إغلاق أدوات التعديل'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(props.onTool).not.toHaveBeenCalled();
    cleanup();
  });

  it('أزرار النتيجة الكبيرة: واتساب أساسي وحفظ والصورة وإعلان جديد', () => {
    const props = renderBar();
    fireEvent.click(screen.getByText('مشاركة في واتساب'));
    expect(props.onShareWhatsApp).toHaveBeenCalled();
    fireEvent.click(screen.getByText('حفظ'));
    expect(props.onDownload).toHaveBeenCalled();
    fireEvent.click(screen.getByText('الصورة'));
    expect(props.onShareImage).toHaveBeenCalled();
    fireEvent.click(screen.getByText('إعلان جديد'));
    expect(props.onNewAd).toHaveBeenCalled();
    cleanup();
  });

  it('كل أداة من الأدوات الاثنتي عشرة موجودة في مجموعة', () => {
    const all = WARDROBE_TOOL_GROUPS.flatMap(group => group.tools.map(tool => tool.id));
    expect(all.sort()).toEqual(['adCopy', 'backdrop', 'badges', 'elements', 'format', 'marketing', 'overlay', 'refine', 'shadow', 'size', 'templates', 'theme'].sort());
  });
});
