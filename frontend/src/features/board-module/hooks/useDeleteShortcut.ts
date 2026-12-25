import { useEffect } from 'react';
import { isEditableTarget, isModalOpen } from '@/lib/dom';

/** Delete/Backspace asks to delete the selected item (never while typing or in a dialog). */
export function useDeleteShortcut(selectedId: string | null, onRequestDelete: (id: string) => void) {
  useEffect(() => {
    if (!selectedId) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (isEditableTarget(event.target) || isModalOpen()) return;
      event.preventDefault();
      onRequestDelete(selectedId);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedId, onRequestDelete]);
}
