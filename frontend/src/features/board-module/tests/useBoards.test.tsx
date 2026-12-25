import { act, renderHook, waitFor } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { createTestQueryClient, createWrapper } from '@/test-utils/queryWrapper';
import { boardKeys } from '../api/boards';
import { useBoardModuleStore } from '../hooks/useBoardModuleStore';
import { useActiveBoard, useItemGeometry } from '../hooks/useBoards';
import type { BoardDetail, BoardItem } from '../types/board.types';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), del: jest.fn(), upload: jest.fn() },
  absoluteAssetUrl: (p: string) => p,
}));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));

const mockedApi = api as jest.Mocked<typeof api>;

const item = (id: string, x: number, y: number): BoardItem => ({
  id,
  content: id,
  type: 'note',
  createdAt: '',
  updatedAt: '',
  position: { x, y },
  size: { width: 200, height: 100 },
});

const board = (id: string, items: BoardItem[]): BoardDetail => ({ id, name: id, createdAt: '', updatedAt: '', items });

beforeEach(() => {
  jest.clearAllMocks();
  useBoardModuleStore.setState({ activeBoardId: null, filters: {} });
});

describe('useActiveBoard', () => {
  const summaries = [
    { id: 'b1', name: 'One', createdAt: '2026-01-01', updatedAt: '' },
    { id: 'b2', name: 'Two', createdAt: '2026-01-02', updatedAt: '' },
  ];

  it('opens the first board when nothing is remembered', async () => {
    mockedApi.get.mockImplementation(async (url: string) => (url === '/boards' ? summaries : board('b1', [])));

    const { result } = renderHook(() => useActiveBoard(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.activeBoardId).toBe('b1'));
  });

  it('opens the remembered board, and falls back to the first one if it was deleted', async () => {
    mockedApi.get.mockImplementation(async (url: string) => (url === '/boards' ? summaries : board('b2', [])));
    useBoardModuleStore.setState({ activeBoardId: 'b2' });

    const { result, rerender } = renderHook(() => useActiveBoard(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.activeBoardId).toBe('b2'));

    act(() => useBoardModuleStore.setState({ activeBoardId: 'gone' }));
    rerender();
    expect(result.current.activeBoardId).toBe('b1');
  });
});

describe('useItemGeometry', () => {
  function setup() {
    const client = createTestQueryClient();
    client.setQueryData(boardKeys.detail('b1'), board('b1', [item('i1', 10, 10), item('i2', 300, 300)]));
    const { result } = renderHook(() => ({ geometry: useItemGeometry('b1'), client: useQueryClient() }), {
      wrapper: createWrapper(client),
    });
    const read = (id: string) => client.getQueryData<BoardDetail>(boardKeys.detail('b1'))!.items.find((i) => i.id === id)!;
    return { result, read };
  }

  it('moves optimistically, sending clamped whole-pixel coordinates', async () => {
    mockedApi.patch.mockResolvedValue({} as never);
    const { result, read } = setup();

    act(() => result.current.geometry.move('i1', { x: 50.7, y: -20 }));

    await waitFor(() => expect(read('i1').position).toEqual({ x: 51, y: 0 }));
    await waitFor(() => expect(mockedApi.patch).toHaveBeenCalled());
    expect(mockedApi.patch).toHaveBeenCalledWith('/boards/b1/items/i1/position', { x: 51, y: 0 });
  });

  it('rolls back only the failed item, keeping unrelated changes that landed meanwhile', async () => {
    let rejectMove!: (e: Error) => void;
    mockedApi.patch.mockReturnValue(new Promise((_, reject) => (rejectMove = reject)) as Promise<never>);
    const { result, read } = setup();

    act(() => result.current.geometry.move('i1', { x: 400, y: 400 }));
    await waitFor(() => expect(read('i1').position).toEqual({ x: 400, y: 400 }));

    // Meanwhile another item changes (e.g. a different, successful update).
    const client = result.current.client;
    act(() => {
      client.setQueryData<BoardDetail>(boardKeys.detail('b1'), (b) => ({
        ...b!,
        items: b!.items.map((i) => (i.id === 'i2' ? { ...i, position: { x: 777, y: 555 } } : i)),
      }));
    });

    await act(async () => rejectMove(new Error('network')));

    await waitFor(() => expect(read('i1').position).toEqual({ x: 10, y: 10 }));
    expect(read('i2').position).toEqual({ x: 777, y: 555 });
  });

  it('resizes with one atomic batch request carrying size and position', async () => {
    mockedApi.patch.mockResolvedValue({} as never);
    const { result, read } = setup();

    act(() => result.current.geometry.resize('i1', { width: 400, height: 250 }, { x: 5, y: 5 }));

    await waitFor(() => expect(read('i1').size).toEqual({ width: 400, height: 250 }));
    await waitFor(() => expect(mockedApi.patch).toHaveBeenCalledTimes(1));
    expect(mockedApi.patch).toHaveBeenCalledWith('/boards/b1/items/batch-update', {
      items: [{ id: 'i1', size: { width: 400, height: 250 }, position: { x: 5, y: 5 } }],
    });
  });
});
