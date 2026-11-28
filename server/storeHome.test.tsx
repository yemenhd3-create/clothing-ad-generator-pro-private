// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StoreHome from '../client/src/components/StoreHome';

function renderStore(props: Partial<Parameters<typeof StoreHome>[0]> = {}) {
  const onOpen = vi.fn();
  render(<StoreHome showAssistant showMessages showDeveloper onOpen={onOpen} {...props} />);
  return onOpen;
}

describe('صفحة «متجري» الموحدة', () => {
  it('تعرض كل المداخل: القائد، الدفعات، البيانات، الرسائل، حول، والمطور', () => {
    renderStore();
    for (const label of ['متجري', 'القائد المحلي', 'دفعات الإعلانات', 'بيانات متجري', 'رسائل المشروع', 'حول التطبيق', 'لوحة المطور']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    cleanup();
  });

  it('يفتح القائد والدفعات وبيانات المتجر من مداخلها', () => {
    const onOpen = renderStore();
    fireEvent.click(screen.getByText('القائد المحلي'));
    expect(onOpen).toHaveBeenCalledWith('assistant');
    fireEvent.click(screen.getByText('دفعات الإعلانات'));
    expect(onOpen).toHaveBeenCalledWith('batch');
    fireEvent.click(screen.getByText('بيانات متجري'));
    expect(onOpen).toHaveBeenCalledWith('settings');
    cleanup();
  });

  it('يفتح حول التطبيق ولوحة المطور', () => {
    const onOpen = renderStore();
    fireEvent.click(screen.getByText('حول التطبيق'));
    expect(onOpen).toHaveBeenCalledWith('about');
    fireEvent.click(screen.getByText('لوحة المطور'));
    expect(onOpen).toHaveBeenCalledWith('developer');
    cleanup();
  });

  it('يخفي القائد والرسائل والمطور في الأوضاع المحدودة', () => {
    renderStore({ showAssistant: false, showMessages: false, showDeveloper: false });
    expect(screen.queryByText('القائد المحلي')).toBeNull();
    expect(screen.queryByText('دفعات الإعلانات')).toBeNull();
    expect(screen.queryByText('رسائل المشروع')).toBeNull();
    expect(screen.queryByText('لوحة المطور')).toBeNull();
    expect(screen.getByText('بيانات متجري')).toBeTruthy();
    cleanup();
  });
});
