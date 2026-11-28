// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

vi.mock('sonner', () => ({ toast: { message: vi.fn() } }));
vi.mock('../client/src/lib/imageEnhance', () => ({
  enhanceImageLocally: vi.fn(async () => ({ changed: true, dataUrl: 'data:image/jpeg;base64,enhanced', applied: ['رفع الدقة'], hopeless: false })),
}));
vi.mock('../client/src/lib/imageQuality', () => ({ analyzeImageQuality: vi.fn(async () => []) }));
vi.mock('../client/src/lib/imageUploadFlow', () => ({
  prepareSelectedFile: (_input: HTMLInputElement, ready: () => void) => ready(),
  readImageWithFallback: vi.fn(async () => 'data:image/jpeg;base64,prepared'),
}));
vi.mock('../client/src/components/GarmentCropEditor', () => ({
  default: ({ onUseOriginal }: { onUseOriginal: () => void }) => <button type="button" onClick={onUseOriginal}>استخدام الصورة كاملة</button>,
}));

import ImageUploader from '../client/src/components/ImageUploader';

describe('تنبيه «حسّنا الصورة تلقائياً»', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('يظهر عائماً في الأعلى ويختفي تلقائياً حتى لا يغطي الأزرار', async () => {
    Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:photo'), configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    const onImageSelect = vi.fn();
    const { container } = render(<ImageUploader onImageSelect={onImageSelect} />);

    const galleryInput = container.querySelector<HTMLInputElement>('input[type="file"]:not([capture])')!;
    fireEvent.change(galleryInput, { target: { files: [new File(['photo'], 'dress.jpg', { type: 'image/jpeg' })] } });

    fireEvent.click(await screen.findByRole('button', { name: 'استخدام الصورة كاملة' }));

    await waitFor(() => expect(onImageSelect).toHaveBeenCalledWith('data:image/jpeg;base64,enhanced', expect.any(File)));
    expect(toast.message).toHaveBeenCalledWith('حسّنا الصورة تلقائياً على جهازك', expect.objectContaining({
      position: 'top-center',
      duration: expect.any(Number),
    }));
  });
});
