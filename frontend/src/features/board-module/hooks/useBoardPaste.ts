import { useEffect } from 'react';
import { toast } from 'sonner';
import { absoluteAssetUrl } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { isEditableTarget, isModalOpen } from '@/lib/dom';
import { ITEM_CONTENT_MAX_LENGTH } from '../constants';
import type { BoardItemType } from '../types/board.types';

const IMAGE_URL = /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i;

interface Options {
  enabled: boolean;
  addItem: (content: string, type: BoardItemType) => Promise<unknown>;
  uploadImage: (file: File | Blob) => Promise<{ url: string }>;
}

/**
 * Ctrl+V on the board creates an item: a pasted image is uploaded, an image
 * URL becomes an image card and any other text becomes a note. Ignored while
 * typing in a field or while a dialog is open.
 */
export function useBoardPaste({ enabled, addItem, uploadImage }: Options) {
  useEffect(() => {
    if (!enabled) return;

    const onPaste = async (event: ClipboardEvent) => {
      if (event.defaultPrevented || isEditableTarget(event.target) || isModalOpen()) return;

      const imageFile = Array.from(event.clipboardData?.items ?? [])
        .find((item) => item.type.startsWith('image/'))
        ?.getAsFile();

      try {
        if (imageFile) {
          event.preventDefault();
          const { url } = await uploadImage(imageFile);
          // The backend only accepts absolute http(s) URLs for image items.
          await addItem(absoluteAssetUrl(url), 'image');
          return;
        }

        const text = event.clipboardData?.getData('text/plain')?.trim();
        if (!text) return;

        if (text.length > ITEM_CONTENT_MAX_LENGTH) {
          toast.warning(`Texto cortado em ${ITEM_CONTENT_MAX_LENGTH} caracteres.`);
        }
        await addItem(text.slice(0, ITEM_CONTENT_MAX_LENGTH), IMAGE_URL.test(text) ? 'image' : 'note');
      } catch (error) {
        toast.error(getErrorMessage(error, 'Não foi possível adicionar o item colado.'));
      }
    };

    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [enabled, addItem, uploadImage]);
}
