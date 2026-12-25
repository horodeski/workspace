import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { api } from '@/lib/api';
import { createTestQueryClient, createWrapper } from '@/test-utils/queryWrapper';
import { WeeklyReviewEditPage } from '../pages/WeeklyReviewEditPage';
import type { Review } from '../types/review.types';

jest.mock('@/lib/api', () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
      public body?: unknown,
    ) {
      super(message);
    }
  }
  return {
    ApiError,
    api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), del: jest.fn() },
  };
});

// useBlocker needs a data router; the guard itself is covered in useUnsavedChangesGuard.test.
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useBlocker: () => ({ state: 'idle', proceed: jest.fn(), reset: jest.fn() }),
}));

// Tiptap's editing behaviour isn't what is under test here: use a plain textarea per field.
jest.mock('../components/ReflectionField', () => ({
  ReflectionField: (props: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    disabled?: boolean;
    error?: string;
  }) => (
    <div>
      <textarea
        aria-label={props.label}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value)}
      />
      {props.error && <p>{props.error}</p>}
    </div>
  ),
}));

const mockedApi = api as jest.Mocked<typeof api>;
const { ApiError } = jest.requireMock('@/lib/api');

const review = (overrides: Partial<Review> = {}): Review => ({
  id: 'review-1',
  weekNumber: 31,
  year: 2025,
  startDate: '2025-07-28',
  endDate: '2025-08-03',
  learning: 'Aprendi sobre testes',
  decisions: '',
  resolvedProblems: '',
  timeWaste: '',
  nextWeekFocus: '',
  createdAt: '2025-07-28T10:00:00.000Z',
  updatedAt: '2025-07-28T10:00:00.000Z',
  isLocked: true,
  ...overrides,
});

function renderPage(path: string) {
  const Wrapper = createWrapper(createTestQueryClient());
  return render(
    <Wrapper>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/weekly-review/:year/:week" element={<WeeklyReviewEditPage />} />
          <Route path="/weekly-review" element={<div data-testid="listing-page" />} />
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  );
}

const notFound = () => Promise.reject(new ApiError(404, 'Revisão não encontrada'));

beforeEach(() => jest.clearAllMocks());

describe('WeeklyReviewEditPage', () => {
  describe('URL params', () => {
    it.each(['/weekly-review/abc/5', '/weekly-review/2025/99', '/weekly-review/2025/0', '/weekly-review/2025/-3'])(
      'redirects %s to the listing',
      async (path) => {
        renderPage(path);
        expect(await screen.findByTestId('listing-page')).toBeInTheDocument();
        expect(mockedApi.get).not.toHaveBeenCalled();
      },
    );
  });

  describe('a locked review', () => {
    beforeEach(() => mockedApi.get.mockResolvedValue(review()));

    it('shows the locked banner, read-only fields and no save button', async () => {
      renderPage('/weekly-review/2025/31');

      expect(await screen.findByText('Concluída.')).toBeInTheDocument();
      expect(screen.getByLabelText('Aprendizados')).toBeDisabled();
      expect(screen.getByLabelText('Aprendizados')).toHaveValue('Aprendi sobre testes');
      expect(screen.queryByRole('button', { name: 'Salvar revisão' })).not.toBeInTheDocument();
    });

    it('unlocks through the API and enables editing', async () => {
      mockedApi.post.mockResolvedValue(review({ isLocked: false }));
      renderPage('/weekly-review/2025/31');

      fireEvent.click(await screen.findByRole('button', { name: 'Desbloquear edição' }));

      expect(await screen.findByRole('button', { name: 'Salvar revisão' })).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledWith('/reviews/review-1/unlock');
      expect(screen.getByLabelText('Aprendizados')).not.toBeDisabled();
    });
  });

  describe('a new review', () => {
    beforeEach(() => mockedApi.get.mockImplementation(notFound));

    it('does not save an empty review and asks for content', async () => {
      renderPage('/weekly-review/2025/31');

      fireEvent.click(await screen.findByRole('button', { name: 'Salvar revisão' }));

      expect(await screen.findByText('Preencha pelo menos um campo para salvar a revisão.')).toBeInTheDocument();
      expect(mockedApi.post).not.toHaveBeenCalled();
    });

    it('creates the review with YYYY-MM-DD dates (the backend rejects ISO datetimes), then locks it', async () => {
      mockedApi.post.mockResolvedValue(review({ id: 'created-1' }));
      renderPage('/weekly-review/2025/31');

      fireEvent.change(await screen.findByLabelText('Aprendizados'), { target: { value: 'Muita coisa' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar revisão' }));

      expect(await screen.findByText('Concluída.')).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledWith(
        '/reviews',
        expect.objectContaining({
          weekNumber: 31,
          year: 2025,
          startDate: '2025-07-28',
          endDate: '2025-08-03',
          learning: 'Muita coisa',
        }),
      );
    });

    it('does NOT claim success or lock the form when saving fails', async () => {
      mockedApi.post.mockRejectedValue(new ApiError(400, 'Data deve estar no formato YYYY-MM-DD'));
      renderPage('/weekly-review/2025/31');

      fireEvent.change(await screen.findByLabelText('Aprendizados'), { target: { value: 'Importante' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar revisão' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Data deve estar no formato YYYY-MM-DD');
      expect(screen.queryByText(/Weekly Review salva/)).not.toBeInTheDocument();
      expect(screen.queryByText('Concluída.')).not.toBeInTheDocument();
      // The user's text is still there and can be saved again.
      expect(screen.getByLabelText('Aprendizados')).toHaveValue('Importante');
      expect(screen.getByRole('button', { name: 'Salvar revisão' })).toBeEnabled();
    });

    it('can be unlocked right after the first save (no reload needed)', async () => {
      mockedApi.post
        .mockResolvedValueOnce(review({ id: 'created-1' }))
        .mockResolvedValueOnce(review({ id: 'created-1', isLocked: false }));
      renderPage('/weekly-review/2025/31');

      fireEvent.change(await screen.findByLabelText('Aprendizados'), { target: { value: 'Texto' } });
      fireEvent.click(screen.getByRole('button', { name: 'Salvar revisão' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Desbloquear edição' }));

      await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar revisão' })).toBeInTheDocument());
      expect(mockedApi.post).toHaveBeenLastCalledWith('/reviews/created-1/unlock');
    });
  });

  it('shows an error state with retry when the review cannot be loaded', async () => {
    mockedApi.get.mockRejectedValue(new ApiError(500, 'Erro interno'));
    renderPage('/weekly-review/2025/31');

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
