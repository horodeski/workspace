import { useState, useCallback, useRef, useEffect } from 'react';
import type { HandlePosition } from '../components/ResizeHandles';
import type { BoardItemType } from '../types/board.types';
import { MIN_ITEM_WIDTH, MIN_ITEM_HEIGHT, MAX_ITEM_WIDTH, MAX_ITEM_HEIGHT } from '../constants';

interface UseResizeInteractionOptions {
  itemId: string;
  itemType: BoardItemType;
  initialSize: { width: number; height: number };
  initialPosition: { x: number; y: number };
  zoom?: number;
  onResizeEnd: (
    id: string,
    size: { width: number; height: number },
    position: { x: number; y: number }
  ) => void;
}

interface UseResizeInteractionReturn {
  isResizing: boolean;
  currentSize: { width: number; height: number };
  currentPosition: { x: number; y: number };
  handleResizeStart: (handle: HandlePosition, e: React.PointerEvent) => void;
}

function isCornerHandle(handle: HandlePosition): boolean {
  return (
    handle === 'ne' || handle === 'nw' || handle === 'se' || handle === 'sw'
  );
}

function clampValue(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

interface ResizeResult {
  size: { width: number; height: number };
  position: { x: number; y: number };
}

export function computeResizeFromDelta(
  handle: HandlePosition,
  deltaX: number,
  deltaY: number,
  startSize: { width: number; height: number },
  startPosition: { x: number; y: number },
  itemType: BoardItemType,
  shiftHeld: boolean
): ResizeResult {
  let newWidth = startSize.width;
  let newHeight = startSize.height;
  let newX = startPosition.x;
  let newY = startPosition.y;

  // Apply delta based on handle direction
  switch (handle) {
    case 'se':
      newWidth = startSize.width + deltaX;
      newHeight = startSize.height + deltaY;
      break;
    case 'sw':
      newWidth = startSize.width - deltaX;
      newX = startPosition.x + deltaX;
      newHeight = startSize.height + deltaY;
      break;
    case 'ne':
      newWidth = startSize.width + deltaX;
      newHeight = startSize.height - deltaY;
      newY = startPosition.y + deltaY;
      break;
    case 'nw':
      newWidth = startSize.width - deltaX;
      newHeight = startSize.height - deltaY;
      newX = startPosition.x + deltaX;
      newY = startPosition.y + deltaY;
      break;
    case 'e':
      newWidth = startSize.width + deltaX;
      break;
    case 'w':
      newWidth = startSize.width - deltaX;
      newX = startPosition.x + deltaX;
      break;
    case 's':
      newHeight = startSize.height + deltaY;
      break;
    case 'n':
      newHeight = startSize.height - deltaY;
      newY = startPosition.y + deltaY;
      break;
  }

  // Aspect ratio lock for image-type cards on corner resize (without Shift)
  if (itemType === 'image' && isCornerHandle(handle) && !shiftHeld) {
    const aspectRatio = startSize.width / startSize.height;
    const widthDelta = Math.abs(newWidth - startSize.width);
    const heightDelta = Math.abs(newHeight - startSize.height);

    if (widthDelta >= heightDelta) {
      newHeight = newWidth / aspectRatio;
    } else {
      newWidth = newHeight * aspectRatio;
    }

    // Recalculate position for handles that adjust position
    if (handle === 'nw') {
      newX = startPosition.x + (startSize.width - newWidth);
      newY = startPosition.y + (startSize.height - newHeight);
    } else if (handle === 'ne') {
      newY = startPosition.y + (startSize.height - newHeight);
    } else if (handle === 'sw') {
      newX = startPosition.x + (startSize.width - newWidth);
    }
  }

  // Clamp size
  const clampedWidth = clampValue(newWidth, MIN_ITEM_WIDTH, MAX_ITEM_WIDTH);
  const clampedHeight = clampValue(newHeight, MIN_ITEM_HEIGHT, MAX_ITEM_HEIGHT);

  // Adjust position when clamping changed size for top/left handles
  if (
    (handle === 'w' || handle === 'nw' || handle === 'sw') &&
    clampedWidth !== newWidth
  ) {
    newX = startPosition.x + (startSize.width - clampedWidth);
  }
  if (
    (handle === 'n' || handle === 'nw' || handle === 'ne') &&
    clampedHeight !== newHeight
  ) {
    newY = startPosition.y + (startSize.height - clampedHeight);
  }

  // Clamp position (must be >= 0)
  const finalX = Math.max(0, newX);
  const finalY = Math.max(0, newY);

  return {
    size: { width: clampedWidth, height: clampedHeight },
    position: { x: finalX, y: finalY },
  };
}

export function useResizeInteraction(options: UseResizeInteractionOptions): UseResizeInteractionReturn {
  const { initialSize, initialPosition } = options;

  const [isResizing, setIsResizing] = useState(false);
  const [currentSize, setCurrentSize] = useState(initialSize);
  const [currentPosition, setCurrentPosition] = useState(initialPosition);

  // Latest props/state for the DOM listeners of a gesture in progress.
  const latest = useRef(options);
  latest.current = options;
  const current = useRef({ size: currentSize, position: currentPosition });
  current.current = { size: currentSize, position: currentPosition };

  const isResizingRef = useRef(false);
  const gesture = useRef<AbortController | null>(null);

  // Follow external size/position changes (server update, rollback) unless mid-resize.
  useEffect(() => {
    if (!isResizingRef.current) setCurrentSize(initialSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSize.width, initialSize.height]);

  useEffect(() => {
    if (!isResizingRef.current) setCurrentPosition(initialPosition);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPosition.x, initialPosition.y]);

  // Abort a gesture that is still running when the card unmounts.
  useEffect(() => () => gesture.current?.abort(), []);

  const handleResizeStart = useCallback((handle: HandlePosition, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const target = e.currentTarget as HTMLElement;
    const pointerId = e.pointerId;
    const startPointer = { x: e.clientX, y: e.clientY };
    const startSize = { ...current.current.size };
    const startPosition = { ...current.current.position };

    const resultAt = (event: PointerEvent) => {
      const zoom = latest.current.zoom ?? 1;
      return computeResizeFromDelta(
        handle,
        (event.clientX - startPointer.x) / zoom,
        (event.clientY - startPointer.y) / zoom,
        startSize,
        startPosition,
        latest.current.itemType,
        event.shiftKey,
      );
    };

    gesture.current?.abort();
    const controller = new AbortController();
    gesture.current = controller;
    const { signal } = controller;

    const finish = () => {
      try {
        target.releasePointerCapture(pointerId);
      } catch {
        // Already released
      }
      controller.abort();
      isResizingRef.current = false;
      setIsResizing(false);
    };

    target.setPointerCapture(pointerId);
    isResizingRef.current = true;
    setIsResizing(true);

    target.addEventListener(
      'pointermove',
      (event) => {
        const result = resultAt(event);
        setCurrentSize(result.size);
        setCurrentPosition(result.position);
      },
      { signal },
    );

    target.addEventListener(
      'pointerup',
      (event) => {
        finish();
        const result = resultAt(event);
        setCurrentSize(result.size);
        setCurrentPosition(result.position);
        latest.current.onResizeEnd(latest.current.itemId, result.size, result.position);
      },
      { signal },
    );

    // The browser can cancel a gesture (touch takeover, focus loss): restore the original geometry.
    target.addEventListener(
      'pointercancel',
      () => {
        finish();
        setCurrentSize(startSize);
        setCurrentPosition(startPosition);
      },
      { signal },
    );
  }, []);

  return { isResizing, currentSize, currentPosition, handleResizeStart };
}
