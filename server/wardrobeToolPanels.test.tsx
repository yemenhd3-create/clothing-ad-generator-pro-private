// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WardrobeToolPanel } from '../client/src/pages/Home';
import { DEFAULT_AD_DETAILS, DEFAULT_TEMPLATE_SETTINGS } from '../shared/types';

function renderPanel(tool: 'theme' | 'badges' | 'elements') {
  const onChange = vi.fn();
  render(<WardrobeToolPanel
    tool={tool}
    settings={DEFAULT_TEMPLATE_SETTINGS}
    details={DEFAULT_AD_DETAILS}
    disabled={false}
    isMarketingGenerating={false}
    onClose={vi.fn()}
    onChange={onChange}
    onMarketingChange={vi.fn()}
    onGenerateMarketing={vi.fn()}
    onScaleCommit={vi.fn()}
    onRefine={vi.fn()}
  />);
  return onChange;
}

describe('لوحات ورقة تعديل الإعلان: النمط والشارات والعناصر بجوار أدواتها', () => {
  it('لوحة «نمط الإعلان» تبدل السمة البصرية مباشرة', () => {
    const onChange = renderPanel('theme');
    const firstThemeButton = screen.getAllByRole('button').find(button => button.textContent && button.textContent.trim().length > 0);
    expect(firstThemeButton).toBeTruthy();
    fireEvent.click(firstThemeButton!);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ visualTheme: expect.any(String) }));
    cleanup();
  });

  it('لوحة «شارات العرض» تضيف شارة وتدعم وضع «بدون»', () => {
    const onChange = renderPanel('badges');
    fireEvent.click(screen.getByRole('button', { name: 'جديد' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ badgeTypes: ['new'], badgeType: 'new' }));
    fireEvent.click(screen.getByRole('button', { name: 'بدون' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ badgeType: 'none', badgeTypes: [] }));
    cleanup();
  });

  it('لوحة «عناصر الإعلان» تبدل ظهور عنصر واحد دون المساس بالبقية', () => {
    const onChange = renderPanel('elements');
    const toggles = screen.getAllByRole('button').filter(button => button.getAttribute('aria-pressed') !== null);
    expect(toggles.length).toBeGreaterThan(0);
    fireEvent.click(toggles[0]);
    expect(onChange).toHaveBeenCalledTimes(1);
    const patch = onChange.mock.calls[0][0];
    expect(Object.keys(patch)).toHaveLength(1);
    expect(typeof Object.values(patch)[0]).toBe('boolean');
    cleanup();
  });
});
