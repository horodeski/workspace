import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_ITEM_HEIGHT,
  MAX_ITEM_WIDTH,
  MIN_ITEM_HEIGHT,
  MIN_ITEM_WIDTH,
} from './constants';
import type { BoardItemPosition, BoardItemSize } from './types/board.types';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function clampSize(size: BoardItemSize): BoardItemSize {
  return {
    width: clamp(Math.round(size.width), MIN_ITEM_WIDTH, MAX_ITEM_WIDTH),
    height: clamp(Math.round(size.height), MIN_ITEM_HEIGHT, MAX_ITEM_HEIGHT),
  };
}

/** Rounds to whole pixels (the API rejects fractions) and keeps the item inside the canvas. */
export function clampPosition(position: BoardItemPosition, size: BoardItemSize): BoardItemPosition {
  return {
    x: clamp(Math.round(position.x), 0, CANVAS_WIDTH - size.width),
    y: clamp(Math.round(position.y), 0, CANVAS_HEIGHT - size.height),
  };
}

/** Clamps size first, then position against the clamped size. */
export function clampGeometry(size: BoardItemSize, position: BoardItemPosition) {
  const clampedSize = clampSize(size);
  return { size: clampedSize, position: clampPosition(position, clampedSize) };
}
