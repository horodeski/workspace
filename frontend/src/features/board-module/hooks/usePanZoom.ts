import { useCallback, useEffect, useRef, useState } from 'react';
import { isEditableTarget } from '@/lib/dom';

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.1;

interface View {
  x: number;
  y: number;
  zoom: number;
}

const INITIAL_VIEW: View = { x: 0, y: 0, zoom: 1 };
const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** Zooms so the point (cx, cy) — in container coordinates — stays under the cursor. */
function zoomAround(view: View, nextZoom: number, cx: number, cy: number): View {
  const zoom = clampZoom(nextZoom);
  if (zoom === view.zoom) return view;
  const scale = zoom / view.zoom;
  return { zoom, x: cx - scale * (cx - view.x), y: cy - scale * (cy - view.y) };
}

/**
 * Pan (middle mouse, or Space + drag) and zoom (wheel, or buttons) for a
 * canvas. Pass `containerRef` to the viewport element and spread `panHandlers`
 * on it.
 */
export function usePanZoom() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [view, setView] = useState<View>(INITIAL_VIEW);
  const [isPanning, setIsPanning] = useState(false);
  const pan = useRef({ pointerX: 0, pointerY: 0, originX: 0, originY: 0 });
  const spaceHeld = useRef(false);

  // React's onWheel is passive, so preventDefault (needed to stop the page from
  // scrolling while zooming) only works on a native, non-passive listener.
  useEffect(() => {
    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      const direction = event.deltaY > 0 ? -1 : 1;
      setView((current) =>
        zoomAround(current, current.zoom + direction * ZOOM_STEP, event.clientX - rect.left, event.clientY - rect.top),
      );
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [container]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !isEditableTarget(event.target)) spaceHeld.current = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') spaceHeld.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const zoomBy = useCallback(
    (delta: number) => {
      const rect = container?.getBoundingClientRect();
      setView((current) =>
        zoomAround(current, current.zoom + delta, (rect?.width ?? 0) / 2, (rect?.height ?? 0) / 2),
      );
    },
    [container],
  );

  const reset = useCallback(() => setView(INITIAL_VIEW), []);

  const endPan = useCallback(() => setIsPanning(false), []);

  const panHandlers = {
    /** Returns true when the event started a pan (so callers can skip their own click handling). */
    onPointerDown: (event: React.PointerEvent<HTMLElement>): boolean => {
      const isPanGesture = event.button === 1 || (event.button === 0 && spaceHeld.current);
      if (!isPanGesture) return false;

      event.preventDefault();
      event.stopPropagation();
      pan.current = { pointerX: event.clientX, pointerY: event.clientY, originX: view.x, originY: view.y };
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsPanning(true);
      return true;
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (!isPanning) return;
      setView((current) => ({
        ...current,
        x: pan.current.originX + event.clientX - pan.current.pointerX,
        y: pan.current.originY + event.clientY - pan.current.pointerY,
      }));
    },
    onPointerUp: endPan,
    onPointerCancel: endPan,
  };

  return { containerRef: setContainer, view, isPanning, panHandlers, zoomBy, reset, zoomStep: ZOOM_STEP };
}
