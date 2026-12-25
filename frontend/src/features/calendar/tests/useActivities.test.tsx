import { act, renderHook, waitFor } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { createTestQueryClient, createWrapper } from '@/test-utils/queryWrapper';
import { toActivity } from '../api/activities';
import { getMonthGridRange, useActivitiesForDate, useCreateActivity, useToggleActivity } from '../hooks/useActivities';
import type { ActivityDto } from '../types/calendar.types';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), del: jest.fn(), upload: jest.fn() },
  downloadFile: jest.fn(),
}));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));

const mockedApi = api as jest.Mocked<typeof api>;

const dto = (overrides: Partial<ActivityDto> = {}): ActivityDto => ({
  id: 'a1',
  title: 'Task',
  description: '',
  date: '2026-03-10',
  instanceDate: '2026-03-10',
  isRecurrenceInstance: false,
  completedOnDate: false,
  startTime: null,
  duration: null,
  recurrence: 'none',
  priority: null,
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
  ...overrides,
});

beforeEach(() => jest.clearAllMocks());

describe('toActivity', () => {
  it('maps the backend completion flag and defaults attachments', () => {
    const activity = toActivity(dto({ completedOnDate: true }));
    expect(activity.completed).toBe(true);
    expect(activity.attachments).toEqual([]);
    expect('completedOnDate' in activity).toBe(false);
  });
});

describe('getMonthGridRange', () => {
  it('spans 42 days starting on the Monday on/before the 1st', () => {
    const { start, end } = getMonthGridRange(new Date(2026, 2, 15)); // March 2026 starts on a Sunday
    expect(start).toEqual(new Date(2026, 1, 23)); // Monday 23 Feb
    expect(end).toEqual(new Date(2026, 3, 5)); // 41 days later
  });
});

describe('useActivitiesForDate', () => {
  it('fetches the day once and exposes mapped activities', async () => {
    mockedApi.get.mockResolvedValue([dto({ completedOnDate: true })]);

    const { result } = renderHook(() => useActivitiesForDate(new Date(2026, 2, 10)), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.data?.[0].completed).toBe(true);
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get.mock.calls[0][0]).toBe('/activities?date=2026-03-10');
  });
});

describe('useToggleActivity', () => {
  function setup() {
    const client = createTestQueryClient();
    const key = ['activities', 'day', '2026-03-10'];
    client.setQueryData(key, [toActivity(dto())]);
    const wrapper = createWrapper(client);
    const { result } = renderHook(() => ({ toggle: useToggleActivity(), client: useQueryClient() }), { wrapper });
    return { result, client, key };
  }

  it('flips the item immediately (optimistically) and sends the occurrence date', async () => {
    let resolve!: () => void;
    mockedApi.patch.mockReturnValue(new Promise<void>((r) => (resolve = r)) as Promise<never>);
    const { result, client, key } = setup();

    act(() => result.current.toggle.mutate({ id: 'a1', date: '2026-03-10' }));

    await waitFor(() => expect(client.getQueryData<{ completed: boolean }[]>(key)?.[0].completed).toBe(true));
    expect(mockedApi.patch).toHaveBeenCalledWith('/activities/a1/toggle', { date: '2026-03-10' });
    resolve();
  });

  it('rolls back when the request fails', async () => {
    mockedApi.patch.mockRejectedValue(new Error('boom'));
    const { result, client, key } = setup();

    await act(async () => {
      await result.current.toggle.mutateAsync({ id: 'a1', date: '2026-03-10' }).catch(() => {});
    });

    expect(client.getQueryData<{ completed: boolean }[]>(key)?.[0].completed).toBe(false);
  });

  it('only touches the occurrence on that day', async () => {
    mockedApi.patch.mockResolvedValue(undefined as never);
    const client = createTestQueryClient();
    client.setQueryData(['activities', 'range', 'x', 'y'], [
      toActivity(dto({ instanceDate: '2026-03-10' })),
      toActivity(dto({ instanceDate: '2026-03-11' })),
    ]);
    const { result } = renderHook(() => useToggleActivity(), { wrapper: createWrapper(client) });

    act(() => result.current.mutate({ id: 'a1', date: '2026-03-10' }));

    await waitFor(() => {
      const [first, second] = client.getQueryData<{ completed: boolean }[]>(['activities', 'range', 'x', 'y'])!;
      expect(first.completed).toBe(true);
      expect(second.completed).toBe(false);
    });
  });
});

describe('useCreateActivity', () => {
  const payload = {
    title: 'New',
    description: '',
    date: '2026-03-10',
    startTime: null,
    duration: null,
    recurrence: 'none' as const,
    priority: null,
  };

  it('uploads queued files to the created activity', async () => {
    mockedApi.post.mockResolvedValue({ id: 'new-id' });
    mockedApi.upload.mockResolvedValue({} as never);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const { result } = renderHook(() => useCreateActivity(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ payload, files: [file] });
    });

    expect(mockedApi.upload).toHaveBeenCalledWith('/activities/new-id/attachments', file);
  });

  it('still succeeds (and reports the file) when an attachment upload fails', async () => {
    const { toast } = jest.requireMock('sonner');
    mockedApi.post.mockResolvedValue({ id: 'new-id' });
    mockedApi.upload.mockRejectedValue(new Error('too big'));
    const file = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    const { result } = renderHook(() => useCreateActivity(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ payload, files: [file] });
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('big.pdf'));
  });
});
