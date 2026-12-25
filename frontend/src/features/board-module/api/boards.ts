import { api } from '@/lib/api';
import type {
  BoardDetail,
  BoardItemPosition,
  BoardItemSize,
  BoardItemType,
  BoardSummary,
} from '../types/board.types';

export const boardKeys = {
  all: ['boards'] as const,
  list: ['boards', 'list'] as const,
  detail: (id: string) => ['boards', 'detail', id] as const,
};

export const fetchBoards = (signal?: AbortSignal) => api.get<BoardSummary[]>('/boards', { signal });

export const fetchBoard = (id: string, signal?: AbortSignal) => api.get<BoardDetail>(`/boards/${id}`, { signal });

export const createBoard = (name: string) => api.post<BoardSummary>('/boards', { name });

export const renameBoard = (id: string, name: string) => api.patch(`/boards/${id}`, { name });

export const deleteBoard = (id: string) => api.del(`/boards/${id}`);

export const createItem = (boardId: string, content: string, type: BoardItemType) =>
  api.post(`/boards/${boardId}/items`, { content, type });

/** The backend only allows changing an item's content (its type is fixed at creation). */
export const updateItemContent = (boardId: string, id: string, content: string) =>
  api.patch(`/boards/${boardId}/items/${id}`, { content });

export const deleteItem = (boardId: string, id: string) => api.del(`/boards/${boardId}/items/${id}`);

export const moveItem = (boardId: string, id: string, position: BoardItemPosition) =>
  api.patch(`/boards/${boardId}/items/${id}/position`, position);

/** Size and position in a single atomic request (a resize from a top/left handle changes both). */
export const resizeItem = (boardId: string, id: string, size: BoardItemSize, position: BoardItemPosition) =>
  api.patch(`/boards/${boardId}/items/batch-update`, { items: [{ id, size, position }] });

export const uploadBoardImage = (boardId: string, file: File | Blob) =>
  api.upload<{ url: string }>(`/boards/${boardId}/upload`, file);
