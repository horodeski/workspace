import { useCallback, useRef, useState } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../constants';
import { usePanZoom } from '../hooks/usePanZoom';
import type { BoardItem, BoardItemPosition, BoardItemSize } from '../types/board.types';
import { EmptyState } from './EmptyState';
import { PostItCard } from './PostItCard';

export interface FreeformCanvasProps {
  items: BoardItem[];
  emptyVariant: 'no-items' | 'no-filter-results';
  selectedItemId: string | null;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onEdit: (item: BoardItem) => void;
  onDelete: (id: string) => void;
  onAddItem: () => void;
  onMove: (id: string, position: BoardItemPosition) => void;
  onResize: (id: string, size: BoardItemSize, position: BoardItemPosition) => void;
}

export function FreeformCanvas({
  items,
  emptyVariant,
  selectedItemId,
  onSelect,
  onDeselect,
  onEdit,
  onDelete,
  onAddItem,
  onMove,
  onResize,
}: FreeformCanvasProps) {
  const { containerRef, view, isPanning, panHandlers, zoomBy, reset, zoomStep } = usePanZoom();

  // Stacking order is session-only: the backend has no z-index field.
  const [zIndexMap, setZIndexMap] = useState<Record<string, number>>({});
  const topZIndex = useRef(0);
  const bringToFront = useCallback((id: string) => {
    topZIndex.current += 1;
    const next = topZIndex.current;
    setZIndexMap((prev) => ({ ...prev, [id]: next }));
  }, []);

  if (items.length === 0) {
    return (
      <div className="relative flex-1 overflow-hidden" data-testid="freeform-canvas">
        <EmptyState variant={emptyVariant} onAddItem={onAddItem} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative flex-1 overflow-hidden"
      style={{ cursor: isPanning ? 'grabbing' : 'default' }}
      data-testid="freeform-canvas"
      onPointerDown={(event) => {
        if (panHandlers.onPointerDown(event)) return;
        // Clicking empty canvas (the viewport or the board surface) clears the selection.
        const target = event.target as HTMLElement;
        if (event.button === 0 && (target === event.currentTarget || target.dataset.canvasSurface)) onDeselect();
      }}
      onPointerMove={panHandlers.onPointerMove}
      onPointerUp={panHandlers.onPointerUp}
      onPointerCancel={panHandlers.onPointerCancel}
    >
      <div
        className="absolute origin-top-left"
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          willChange: 'transform',
        }}
        data-canvas-surface="true"
        data-testid="freeform-canvas-inner"
      >
        {items.map((item) => (
          <PostItCard
            key={item.id}
            item={item}
            zIndex={zIndexMap[item.id] ?? 0}
            zoom={view.zoom}
            isSelected={selectedItemId === item.id}
            onSelect={onSelect}
            onEdit={onEdit}
            onDelete={onDelete}
            onBringToFront={bringToFront}
            onMove={onMove}
            onResize={onResize}
          />
        ))}
      </div>

      <div className="absolute bottom-3 right-3 z-50 flex items-center gap-1 rounded-md border bg-background/80 px-1 py-0.5 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => zoomBy(-zoomStep)}
          className="px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Diminuir zoom"
        >
          −
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-w-[3rem] px-2 py-1 text-center text-xs text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Resetar visualização"
        >
          {Math.round(view.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomBy(zoomStep)}
          className="px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Aumentar zoom"
        >
          +
        </button>
      </div>
    </div>
  );
}
