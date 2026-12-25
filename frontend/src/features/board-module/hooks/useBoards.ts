import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  boardKeys,
  createBoard,
  createItem,
  deleteBoard,
  deleteItem,
  fetchBoard,
  fetchBoards,
  moveItem,
  renameBoard,
  resizeItem,
  updateItemContent,
  uploadBoardImage,
} from '../api/boards';
import { clampGeometry, clampPosition } from '../geometry';
import type { BoardDetail, BoardItem, BoardItemPosition, BoardItemSize, BoardItemType } from '../types/board.types';
import { useBoardModuleStore } from './useBoardModuleStore';

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useBoards() {
  return useQuery({ queryKey: boardKeys.list, queryFn: ({ signal }) => fetchBoards(signal) });
}

export function useBoard(id: string | null) {
  return useQuery({
    queryKey: boardKeys.detail(id ?? ''),
    queryFn: ({ signal }) => fetchBoard(id as string, signal),
    enabled: id !== null,
  });
}

/** Resolves which board is open: the remembered one if it still exists, otherwise the first. */
export function useActiveBoard() {
  const boardsQuery = useBoards();
  const storedId = useBoardModuleStore((state) => state.activeBoardId);
  const setActiveBoardId = useBoardModuleStore((state) => state.setActiveBoardId);

  const boards = boardsQuery.data;
  const activeBoardId = boards?.find((board) => board.id === storedId)?.id ?? boards?.[0]?.id ?? null;
  const boardQuery = useBoard(activeBoardId);

  return { boardsQuery, boardQuery, boards: boards ?? [], activeBoardId, setActiveBoardId };
}

// ---------------------------------------------------------------------------
// Board mutations (name errors are shown inline in the dialog, hence `silent`)
// ---------------------------------------------------------------------------

export function useCreateBoard() {
  const queryClient = useQueryClient();
  const setActiveBoardId = useBoardModuleStore((state) => state.setActiveBoardId);

  return useMutation({
    mutationFn: (name: string) => createBoard(name),
    meta: { silent: true },
    onSuccess: (created) => setActiveBoardId(created.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.all }),
  });
}

export function useRenameBoard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameBoard(id, name),
    meta: { silent: true },
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.all }),
  });
}

export function useDeleteBoard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteBoard(id),
    onSuccess: (_data, id) => queryClient.removeQueries({ queryKey: boardKeys.detail(id) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.list }),
  });
}

// ---------------------------------------------------------------------------
// Item mutations
// ---------------------------------------------------------------------------

export function useAddItem(boardId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ content, type }: { content: string; type: BoardItemType }) =>
      createItem(boardId as string, content, type),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.detail(boardId ?? '') }),
  });
}

export function useUpdateItem(boardId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => updateItemContent(boardId as string, id, content),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.detail(boardId ?? '') }),
  });
}

export function useRemoveItem(boardId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteItem(boardId as string, id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKeys.detail(boardId ?? '') }),
  });
}

export function useUploadBoardImage(boardId: string | null) {
  return useMutation({ mutationFn: (file: File | Blob) => uploadBoardImage(boardId as string, file) });
}

// ---------------------------------------------------------------------------
// Move / resize: optimistic, and a failure rolls back only the fields of the
// item that failed (never a snapshot of the whole board, which could undo
// unrelated changes that landed in the meantime).
// ---------------------------------------------------------------------------

type Geometry = Pick<BoardItem, 'position' | 'size'>;

export function useItemGeometry(boardId: string | null) {
  const queryClient = useQueryClient();
  const key = boardKeys.detail(boardId ?? '');

  const findItem = (id: string) => queryClient.getQueryData<BoardDetail>(key)?.items.find((item) => item.id === id);

  const patchItem = (id: string, patch: Partial<Geometry>) =>
    queryClient.setQueryData<BoardDetail>(key, (board) =>
      board ? { ...board, items: board.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) } : board,
    );

  const moveMutation = useMutation({
    mutationFn: ({ id, position }: { id: string; position: BoardItemPosition; previous: Geometry }) =>
      moveItem(boardId as string, id, position),
    onMutate: async ({ id, position }) => {
      await queryClient.cancelQueries({ queryKey: key });
      patchItem(id, { position });
    },
    onError: (_error, { id, previous }) => patchItem(id, { position: previous.position }),
  });

  const resizeMutation = useMutation({
    mutationFn: ({ id, size, position }: { id: string; size: BoardItemSize; position: BoardItemPosition; previous: Geometry }) =>
      resizeItem(boardId as string, id, size, position),
    onMutate: async ({ id, size, position }) => {
      await queryClient.cancelQueries({ queryKey: key });
      patchItem(id, { size, position });
    },
    onError: (_error, { id, previous }) => patchItem(id, previous),
  });

  return {
    move(id: string, position: BoardItemPosition) {
      const item = findItem(id);
      if (!item) return;
      moveMutation.mutate({
        id,
        position: clampPosition(position, item.size),
        previous: { position: item.position, size: item.size },
      });
    },
    resize(id: string, size: BoardItemSize, position: BoardItemPosition) {
      const item = findItem(id);
      if (!item) return;
      const next = clampGeometry(size, position);
      resizeMutation.mutate({ id, ...next, previous: { position: item.position, size: item.size } });
    },
  };
}
