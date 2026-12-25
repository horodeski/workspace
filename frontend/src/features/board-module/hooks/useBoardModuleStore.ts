import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoardFilter } from '../types/board.types';

/** UI-only state. Boards and items live in TanStack Query — see `useBoards.ts`. */
interface BoardUiState {
  /** Last board the user opened; falls back to the first board when missing or deleted. */
  activeBoardId: string | null;
  filters: Record<string, BoardFilter>;
  setActiveBoardId: (id: string | null) => void;
  setFilter: (boardId: string, filter: BoardFilter) => void;
}

export const useBoardModuleStore = create<BoardUiState>()(
  persist(
    (set) => ({
      activeBoardId: null,
      filters: {},
      setActiveBoardId: (id) => set({ activeBoardId: id }),
      setFilter: (boardId, filter) => set((state) => ({ filters: { ...state.filters, [boardId]: filter } })),
    }),
    { name: 'board-ui', partialize: (state) => ({ activeBoardId: state.activeBoardId }) },
  ),
);
