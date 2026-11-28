// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StoreHome from '../client/src/components/StoreHome';

describe('تبويب «متجري» الموحد', () => {
  it('يعرض مداخل القائد والإعدادات والرسائل وحول التطبيق', () => {
    render(<StoreHome showAssistant showMessages onOpen={vi.fn()} />);
    expect(screen.getByText('متجري')).toBeTruthy();
    expect(screen.getByText('القائد المحلي')).toBeTruthy();
    expect(screen.getByText('إعدادات الإعلان')).toBeTruthy();
    expect(screen.getByText('رسائل المشروع')).toBeTruthy();
    expect(screen.getByText('حول التطبيق')).toBeTruthy();
    cleanup();
  });

  it('يفتح القائد المحلي عند الضغط على مدخله', () => {
    const onOpen = vi.fn();
    render(<StoreHome showAssistant showMessages onOpen={onOpen} />);
    fireEvent.click(screen.getByText('القائد المحلي'));
    expect(onOpen).toHaveBeenCalledWith('assistant');
    cleanup();
  });

  it('يفتح الإعدادات وحول التطبيق من مداخلهما', () => {
    const onOpen = vi.fn();
    render(<StoreHome showAssistant showMessages onOpen={onOpen} />);
    fireEvent.click(screen.getByText('إعدادات الإعلان'));
    expect(onOpen).toHaveBeenCalledWith('settings');
    fireEvent.click(screen.getByText('حول التطبيق'));
    expect(onOpen).toHaveBeenCalledWith('about');
    cleanup();
  });

  it('يخفي القائد والرسائل في الأوضاع المحدودة', () => {
    render(<StoreHome showAssistant={false} showMessages={false} onOpen={vi.fn()} />);
    expect(screen.queryByText('القائد المحلي')).toBeNull();
    expect(screen.queryByText('رسائل المشروع')).toBeNull();
    expect(screen.getByText('إعدادات الإعلان')).toBeTruthy();
    cleanup();
  });
});
