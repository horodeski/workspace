import { useCallback, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ConfirmDeleteDialog } from '@/components/ConfirmDeleteDialog';
import { QueryError } from '@/components/QueryError';
import { PageLoading } from '@/components/Spinner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BoardBar } from '../components/BoardBar';
import { BoardNameDialog } from '../components/BoardNameDialog';
import { FilterBar } from '../components/FilterBar';
import { FreeformCanvas } from '../components/FreeformCanvas';
import { ItemForm } from '../components/ItemForm';
import { useBoardModuleStore } from '../hooks/useBoardModuleStore';
import {
  useActiveBoard,
  useAddItem,
  useCreateBoard,
  useDeleteBoard,
  useItemGeometry,
  useRemoveItem,
  useRenameBoard,
  useUpdateItem,
  useUploadBoardImage,
} from '../hooks/useBoards';
import { useBoardPaste } from '../hooks/useBoardPaste';
import { useDeleteShortcut } from '../hooks/useDeleteShortcut';
import type { BoardItem, BoardItemFormData } from '../types/board.types';

/** The single dialog that is open at any time, if any. */
type DialogState =
  | { kind: 'item'; item: BoardItem | null }
  | { kind: 'create-board' }
  | { kind: 'rename-board'; boardId: string }
  | { kind: 'delete-board'; boardId: string }
  | { kind: 'delete-item'; itemId: string }
  | null;

export function BoardModulePage() {
  const { boardsQuery, boardQuery, boards, activeBoardId, setActiveBoardId } = useActiveBoard();
  const board = boardQuery.data;

  const filter = useBoardModuleStore((state) => (activeBoardId ? state.filters[activeBoardId] : undefined)) ?? 'all';
  const setFilter = useBoardModuleStore((state) => state.setFilter);

  const createBoard = useCreateBoard();
  const renameBoard = useRenameBoard();
  const deleteBoard = useDeleteBoard();
  const addItem = useAddItem(activeBoardId);
  const updateItem = useUpdateItem(activeBoardId);
  const removeItem = useRemoveItem(activeBoardId);
  const uploadImage = useUploadBoardImage(activeBoardId);
  const { move, resize } = useItemGeometry(activeBoardId);

  const [dialog, setDialog] = useState<DialogState>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const closeDialog = () => setDialog(null);

  const requestDeleteItem = useCallback((itemId: string) => setDialog({ kind: 'delete-item', itemId }), []);
  useDeleteShortcut(selectedItemId, requestDeleteItem);

  const pasteItem = useCallback(
    (content: string, type: BoardItem['type']) => addItem.mutateAsync({ content, type }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addItem.mutateAsync],
  );
  const pasteImage = useCallback(
    (file: File | Blob) => uploadImage.mutateAsync(file),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uploadImage.mutateAsync],
  );
  useBoardPaste({ enabled: board !== undefined, addItem: pasteItem, uploadImage: pasteImage });

  const visibleItems = useMemo(
    () => (board ? (filter === 'all' ? board.items : board.items.filter((item) => item.type === filter)) : []),
    [board, filter],
  );

  if (boardsQuery.isPending) return <PageLoading />;
  if (boardsQuery.isError) return <QueryError error={boardsQuery.error} onRetry={() => boardsQuery.refetch()} />;

  const boardName = (id: string) => boards.find((b) => b.id === id)?.name ?? '';

  const selectBoard = (id: string) => {
    setSelectedItemId(null);
    setActiveBoardId(id);
  };

  const submitItem = async (data: BoardItemFormData) => {
    try {
      if (dialog?.kind === 'item' && dialog.item) {
        await updateItem.mutateAsync({ id: dialog.item.id, content: data.content });
      } else {
        await addItem.mutateAsync(data);
      }
      closeDialog();
    } catch {
      // Keep the dialog open so the content isn't lost; the error is shown as a toast.
    }
  };

  return (
    <div className="flex h-full flex-col">
      <BoardBar
        boards={boards}
        activeBoardId={activeBoardId}
        onSelectBoard={selectBoard}
        onCreateBoard={() => setDialog({ kind: 'create-board' })}
        onRenameBoard={(boardId) => setDialog({ kind: 'rename-board', boardId })}
        onDeleteBoard={(boardId) => setDialog({ kind: 'delete-board', boardId })}
        canDelete={boards.length > 1}
      />

      <div className="flex items-center justify-between border-b px-4 py-2">
        <FilterBar value={filter} onChange={(next) => activeBoardId && setFilter(activeBoardId, next)} />
        <Button onClick={() => setDialog({ kind: 'item', item: null })} className="shrink-0 gap-2" disabled={!board}>
          <Plus className="h-4 w-4" />
          Adicionar
        </Button>
      </div>

      {boardQuery.isPending ? (
        <PageLoading label="Carregando quadro..." className="flex-1" />
      ) : boardQuery.isError ? (
        <QueryError error={boardQuery.error} onRetry={() => boardQuery.refetch()} />
      ) : (
        <FreeformCanvas
          items={visibleItems}
          emptyVariant={board && board.items.length > 0 ? 'no-filter-results' : 'no-items'}
          selectedItemId={selectedItemId}
          onSelect={setSelectedItemId}
          onDeselect={() => setSelectedItemId(null)}
          onEdit={(item) => setDialog({ kind: 'item', item })}
          onDelete={requestDeleteItem}
          onAddItem={() => setDialog({ kind: 'item', item: null })}
          onMove={move}
          onResize={resize}
        />
      )}

      <Dialog open={dialog?.kind === 'item'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.kind === 'item' && dialog.item ? 'Editar item' : 'Novo item'}</DialogTitle>
            <DialogDescription>
              {dialog?.kind === 'item' && dialog.item ? 'Edite o conteúdo do item.' : 'Adicione um novo item ao quadro.'}
            </DialogDescription>
          </DialogHeader>
          {dialog?.kind === 'item' && (
            <ItemForm
              key={dialog.item?.id ?? 'new'}
              defaultValues={dialog.item ? { content: dialog.item.content, type: dialog.item.type } : undefined}
              isSubmitting={addItem.isPending || updateItem.isPending}
              onSubmit={submitItem}
              onCancel={closeDialog}
            />
          )}
        </DialogContent>
      </Dialog>

      <BoardNameDialog
        open={dialog?.kind === 'create-board'}
        onOpenChange={(open) => !open && closeDialog()}
        mode="create"
        onSubmit={async (name) => {
          await createBoard.mutateAsync(name); // also makes the new board the active one
          setSelectedItemId(null);
        }}
      />

      <BoardNameDialog
        open={dialog?.kind === 'rename-board'}
        onOpenChange={(open) => !open && closeDialog()}
        mode="rename"
        initialName={dialog?.kind === 'rename-board' ? boardName(dialog.boardId) : ''}
        onSubmit={async (name) => {
          if (dialog?.kind === 'rename-board') await renameBoard.mutateAsync({ id: dialog.boardId, name });
        }}
      />

      <ConfirmDeleteDialog
        open={dialog?.kind === 'delete-board'}
        onOpenChange={(open) => !open && closeDialog()}
        title={dialog?.kind === 'delete-board' ? boardName(dialog.boardId) : ''}
        description={`Tem certeza que deseja excluir o quadro "${
          dialog?.kind === 'delete-board' ? boardName(dialog.boardId) : ''
        }"? Esta ação é permanente e não pode ser desfeita.`}
        onConfirm={async () => {
          if (dialog?.kind === 'delete-board') await deleteBoard.mutateAsync(dialog.boardId);
        }}
      />

      <ConfirmDeleteDialog
        open={dialog?.kind === 'delete-item'}
        onOpenChange={(open) => !open && closeDialog()}
        title="item"
        description="Tem certeza que deseja excluir este item? Esta ação não pode ser desfeita."
        onConfirm={async () => {
          if (dialog?.kind === 'delete-item') {
            await removeItem.mutateAsync(dialog.itemId);
            setSelectedItemId(null);
          }
        }}
      />
    </div>
  );
}
