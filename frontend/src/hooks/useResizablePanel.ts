import { useCallback, useRef, useState } from 'react';

interface Options {
  min: number;
  max: number;
  initial: number;
  /** Pixels moved per arrow-key press on the separator. */
  keyboardStep?: number;
}

/**
 * Width state + props for a drag handle on the LEFT edge of a right-hand panel.
 * Uses pointer capture (no document listeners to leak) and supports arrow keys.
 */
export function useResizablePanel({ min, max, initial, keyboardStep = 16 }: Options) {
  const [width, setWidth] = useState(initial);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);

  const clamp = useCallback((value: number) => Math.min(max, Math.max(min, value)), [min, max]);

  const separatorProps = {
    role: 'separator' as const,
    tabIndex: 0,
    'aria-orientation': 'vertical' as const,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': width,
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { startX: event.clientX, startWidth: width };
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (!drag.current) return;
      setWidth(clamp(drag.current.startWidth + (drag.current.startX - event.clientX)));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onPointerCancel: () => {
      drag.current = null;
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === 'ArrowLeft') setWidth((w) => clamp(w + keyboardStep));
      else if (event.key === 'ArrowRight') setWidth((w) => clamp(w - keyboardStep));
      else return;
      event.preventDefault();
    },
  };

  return { width, separatorProps };
}
