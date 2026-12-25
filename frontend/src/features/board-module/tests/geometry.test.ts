import { clampGeometry, clampPosition, clampSize } from '../geometry';
import { CANVAS_HEIGHT, CANVAS_WIDTH, MAX_ITEM_HEIGHT, MAX_ITEM_WIDTH, MIN_ITEM_HEIGHT, MIN_ITEM_WIDTH } from '../constants';
import { computeResizeFromDelta } from '../hooks/useResizeInteraction';

describe('geometry', () => {
  it('rounds positions to whole pixels (the API rejects fractions)', () => {
    expect(clampPosition({ x: 10.6, y: 20.4 }, { width: 200, height: 100 })).toEqual({ x: 11, y: 20 });
  });

  it('keeps items inside the canvas', () => {
    const size = { width: 240, height: 180 };
    expect(clampPosition({ x: -50, y: -5 }, size)).toEqual({ x: 0, y: 0 });
    expect(clampPosition({ x: 99999, y: 99999 }, size)).toEqual({
      x: CANVAS_WIDTH - size.width,
      y: CANVAS_HEIGHT - size.height,
    });
  });

  it('clamps sizes to the allowed range', () => {
    expect(clampSize({ width: 5, height: 5 })).toEqual({ width: MIN_ITEM_WIDTH, height: MIN_ITEM_HEIGHT });
    expect(clampSize({ width: 5000, height: 5000 })).toEqual({ width: MAX_ITEM_WIDTH, height: MAX_ITEM_HEIGHT });
  });

  it('clamps position against the clamped (not the requested) size', () => {
    const { size, position } = clampGeometry({ width: 5000, height: 100 }, { x: CANVAS_WIDTH, y: 0 });
    expect(size.width).toBe(MAX_ITEM_WIDTH);
    expect(position.x).toBe(CANVAS_WIDTH - MAX_ITEM_WIDTH);
  });
});

describe('computeResizeFromDelta', () => {
  const size = { width: 300, height: 200 };
  const position = { x: 100, y: 100 };

  it('grows from the south-east corner without moving', () => {
    const result = computeResizeFromDelta('se', 50, 30, size, position, 'note', false);
    expect(result).toEqual({ size: { width: 350, height: 230 }, position });
  });

  it('moves the origin when resizing from the north-west corner', () => {
    const result = computeResizeFromDelta('nw', -40, -20, size, position, 'note', false);
    expect(result.size).toEqual({ width: 340, height: 220 });
    expect(result.position).toEqual({ x: 60, y: 80 });
  });

  it('stops shrinking at the minimum size and pins the opposite edge', () => {
    const result = computeResizeFromDelta('w', 1000, 0, size, position, 'note', false);
    expect(result.size.width).toBe(MIN_ITEM_WIDTH);
    expect(result.position.x).toBe(position.x + size.width - MIN_ITEM_WIDTH);
  });

  it('locks the aspect ratio of image cards on corners unless Shift is held', () => {
    const locked = computeResizeFromDelta('se', 100, 0, size, position, 'image', false);
    expect(locked.size.width / locked.size.height).toBeCloseTo(300 / 200);

    const free = computeResizeFromDelta('se', 100, 0, size, position, 'image', true);
    expect(free.size).toEqual({ width: 400, height: 200 });
  });
});
