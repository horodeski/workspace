import { useCallback, useState, type ElementType } from 'react';
import { Image as ImageIcon, ImageOff, Link as LinkIcon, Pencil, Quote, StickyNote, Trash2 } from 'lucide-react';
import { RichTextContent } from '@/components/rich-text/RichTextContent';
import { cn } from '@/lib/utils';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../constants';
import { useDragInteraction } from '../hooks/useDragInteraction';
import { useKeyboardReposition } from '../hooks/useKeyboardReposition';
import { useResizeInteraction } from '../hooks/useResizeInteraction';
import type { BoardItem, BoardItemPosition, BoardItemSize, BoardItemType } from '../types/board.types';
import { ResizeHandles } from './ResizeHandles';

export interface PostItCardProps {
  item: BoardItem;
  zIndex: number;
  zoom: number;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onEdit: (item: BoardItem) => void;
  onDelete: (id: string) => void;
  onBringToFront: (id: string) => void;
  onMove: (id: string, position: BoardItemPosition) => void;
  onResize: (id: string, size: BoardItemSize, position: BoardItemPosition) => void;
}

// Post-its are deliberately "paper": pastel backgrounds with dark text, independent of the dark UI theme.
const TYPE_COLORS: Record<BoardItemType, string> = {
  note: '#fef9c3',
  quote: '#dbeafe',
  link: '#dcfce7',
  image: '#fce7f3',
};

const TYPE_ICONS: Record<BoardItemType, ElementType> = {
  quote: Quote,
  image: ImageIcon,
  link: LinkIcon,
  note: StickyNote,
};

const TYPE_LABELS: Record<BoardItemType, string> = {
  quote: 'citação',
  image: 'imagem',
  link: 'link',
  note: 'nota',
};

const CANVAS_SIZE = { width: CANVAS_WIDTH, height: CANVAS_HEIGHT };
const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

export function PostItCard({
  item,
  zIndex,
  zoom,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onBringToFront,
  onMove,
  onResize,
}: PostItCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const { isDragging, currentPosition, handlePointerDown } = useDragInteraction({
    itemId: item.id,
    initialPosition: item.position,
    canvasSize: CANVAS_SIZE,
    cardSize: item.size,
    zoom,
    onDragEnd: onMove,
    onBringToFront,
  });

  const { isResizing, currentSize, currentPosition: resizePosition, handleResizeStart } = useResizeInteraction({
    itemId: item.id,
    itemType: item.type,
    initialSize: item.size,
    initialPosition: item.position,
    zoom,
    onResizeEnd: onResize,
  });

  const { handleKeyDown, announcement } = useKeyboardReposition({
    itemId: item.id,
    position: item.position,
    size: item.size,
    canvasSize: CANVAS_SIZE,
    onPositionChange: onMove,
    onSizeChange: (id, size) => onResize(id, size, item.position),
  });

  const TypeIcon = TYPE_ICONS[item.type];
  const typeLabel = TYPE_LABELS[item.type];
  const showHandles = isHovered || isFocused || isSelected;

  // While interacting, render the live geometry; otherwise the server/optimistic one.
  const position = isDragging ? currentPosition : isResizing ? resizePosition : item.position;
  const size = isResizing ? currentSize : item.size;

  const handleImageLoad = useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.naturalWidth === 0 || img.naturalHeight === 0) setImageError(true);
    else setImageLoaded(true);
  }, []);

  return (
    <div
      role="group"
      aria-roledescription="item arrastável"
      aria-label={`${typeLabel}: ${item.content.replace(/<[^>]*>/g, '').slice(0, 50)}`}
      tabIndex={0}
      className={cn(
        'absolute touch-none select-none rounded-xl outline-none',
        'focus-visible:ring-2 focus-visible:ring-info focus-visible:ring-offset-2',
        isSelected && 'ring-2 ring-info ring-offset-2',
      )}
      style={{
        left: position.x,
        top: position.y,
        width: size.width,
        height: size.height,
        zIndex,
        backgroundColor: TYPE_COLORS[item.type],
        cursor: isDragging ? 'grabbing' : 'grab',
        transform: isDragging ? 'scale(1.03)' : 'scale(1)',
        boxShadow: isDragging
          ? '0 8px 24px rgba(0,0,0,0.35)'
          : isSelected
            ? '0 4px 16px rgba(59,130,246,0.25)'
            : '0 2px 8px rgba(0,0,0,0.25)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      }}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => {
        setIsFocused(true);
        onSelect(item.id); // keyboard users select by focusing (Delete then works from the page shortcut)
      }}
      onBlur={() => setIsFocused(false)}
      onPointerDown={(event) => {
        // Let links inside the card be clicked instead of starting a drag.
        if ((event.target as HTMLElement).closest('a')) return;
        handlePointerDown(event);
      }}
      onKeyDown={handleKeyDown}
      onDoubleClick={() => onEdit(item)}
      onClick={() => {
        onBringToFront(item.id);
        onSelect(item.id);
      }}
      data-testid={`postit-card-${item.id}`}
    >
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      <div className="relative flex h-full flex-col overflow-hidden p-3 text-zinc-800">
        <div className="mb-1 flex shrink-0 items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600">
            <TypeIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="flex gap-0.5">
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onEdit(item);
              }}
              aria-label={`Editar ${typeLabel}`}
              className="rounded p-1 text-zinc-500 transition-colors hover:bg-black/5 hover:text-zinc-800"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(item.id);
              }}
              aria-label={`Excluir ${typeLabel}`}
              className="rounded p-1 text-zinc-500 transition-colors hover:bg-black/5 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {item.type === 'image' ? (
            imageError || !isHttpUrl(item.content) ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
                <ImageOff className="h-8 w-8" aria-hidden="true" />
                <span className="text-center text-xs">Imagem não pôde ser carregada</span>
              </div>
            ) : (
              <>
                {!imageLoaded && (
                  <div className="flex h-full items-center justify-center">
                    <div className="h-6 w-6 animate-pulse rounded-full bg-zinc-300" />
                  </div>
                )}
                <img
                  src={item.content}
                  alt=""
                  draggable={false}
                  className={cn('h-full w-full rounded object-cover object-center', !imageLoaded && 'hidden')}
                  onError={() => setImageError(true)}
                  onLoad={handleImageLoad}
                  referrerPolicy="no-referrer"
                />
              </>
            )
          ) : item.type === 'link' && isHttpUrl(item.content) ? (
            <a
              href={item.content}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-sm text-blue-700 underline"
            >
              {item.content}
            </a>
          ) : (
            <RichTextContent
              content={item.content}
              className="text-zinc-800 [&_blockquote]:border-zinc-400 [&_blockquote]:text-zinc-600 [&_code]:bg-black/10"
            />
          )}
        </div>
      </div>

      <ResizeHandles onResizeStart={handleResizeStart} visible={showHandles} />
    </div>
  );
}
