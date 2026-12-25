import { useState, useRef, useCallback, useEffect } from 'react';

interface UseDragInteractionOptions {
  itemId: string;
  initialPosition: { x: number; y: number };
  canvasSize: { width: number; height: number };
  cardSize: { width: number; height: number };
  zoom?: number;
  onDragEnd: (id: string, position: { x: number; y: number }) => void;
  onBringToFront: (id: string) => void;
}

interface UseDragInteractionReturn {
  isDragging: boolean;
  currentPosition: { x: number; y: number };
  handlePointerDown: (e: React.PointerEvent) => void;
}

export function useDragInteraction(options: UseDragInteractionOptions): UseDragInteractionReturn {
  const { initialPosition } = options;

  const [isDragging, setIsDragging] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(initialPosition);

  // Latest props/state for the DOM listeners of a gesture in progress.
  const latest = useRef(options);
  latest.current = options;
  const currentPositionRef = useRef(currentPosition);
  currentPositionRef.current = currentPosition;

  const isDraggingRef = useRef(false);
  const gesture = useRef<AbortController | null>(null);

  // Follow external position changes (server update, rollback) unless mid-drag.
  const prevInitialPosition = useRef(initialPosition);
  useEffect(() => {
    const prev = prevInitialPosition.current;
    if (prev.x !== initialPosition.x || prev.y !== initialPosition.y) {
      if (!isDraggingRef.current) setCurrentPosition(initialPosition);
      prevInitialPosition.current = initialPosition;
    }
  }, [initialPosition]);

  // Abort a gesture that is still running when the card unmounts.
  useEffect(() => () => gesture.current?.abort(), []);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return; // primary button / touch only

    e.preventDefault();
    e.stopPropagation();

    const element = e.currentTarget as HTMLElement;
    const pointerId = e.pointerId;
    const startPointer = { x: e.clientX, y: e.clientY };
    const startPosition = { ...currentPositionRef.current };

    const positionAt = (event: PointerEvent) => {
      const { canvasSize, cardSize, zoom = 1 } = latest.current;
      const x = startPosition.x + (event.clientX - startPointer.x) / zoom;
      const y = startPosition.y + (event.clientY - startPointer.y) / zoom;
      return {
        x: Math.max(0, Math.min(x, canvasSize.width - cardSize.width)),
        y: Math.max(0, Math.min(y, canvasSize.height - cardSize.height)),
      };
    };

    // One controller per gesture: aborting removes all three listeners at once.
    gesture.current?.abort();
    const controller = new AbortController();
    gesture.current = controller;
    const { signal } = controller;

    const finish = () => {
      try {
        element.releasePointerCapture(pointerId);
      } catch {
        // Already released
      }
      controller.abort();
      isDraggingRef.current = false;
      setIsDragging(false);
    };

    element.setPointerCapture(pointerId);
    isDraggingRef.current = true;
    setIsDragging(true);
    latest.current.onBringToFront(latest.current.itemId);

    element.addEventListener('pointermove', (event) => setCurrentPosition(positionAt(event)), { signal });

    element.addEventListener(
      'pointerup',
      (event) => {
        finish();
        const final = positionAt(event);
        setCurrentPosition(final);
        // A plain click (no movement) must not trigger a request.
        if (final.x !== startPosition.x || final.y !== startPosition.y) {
          latest.current.onDragEnd(latest.current.itemId, final);
        }
      },
      { signal },
    );

    // The browser can cancel a gesture (touch scroll takeover, focus loss): snap back.
    element.addEventListener(
      'pointercancel',
      () => {
        finish();
        setCurrentPosition(startPosition);
      },
      { signal },
    );
  }, []);

  return { isDragging, currentPosition, handlePointerDown };
}
