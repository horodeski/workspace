import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api, downloadFile } from '@/lib/api';
import { createTestQueryClient, createWrapper } from '@/test-utils/queryWrapper';
import { RoutinePage } from '../pages/RoutinePage';
import type { SupportEntry } from '../types/routine.types';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), del: jest.fn(), upload: jest.fn() },
  downloadFile: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), warning: jest.fn() } }));

const mockedApi = api as jest.Mocked<typeof api>;

const entry = (overrides: Partial<SupportEntry> = {}): SupportEntry => ({
  id: 'e1',
  date: '10/03',
  description: 'Ajudei no deploy',
  duration: '2h',
  observation: '',
  createdAt: '2026-03-10T10:00:00.000Z',
  attachments: [],
  ...overrides,
});

const attachment = (id: string, name: string) => ({
  id,
  supportEntryId: 'e1',
  name,
  mimeType: 'application/pdf',
  size: 1024,
  createdAt: '2026-03-10T10:00:00.000Z',
});

function mockServer(entries: SupportEntry[], text = 'TEXTO FORMATADO') {
  mockedApi.get.mockImplementation(async (url: string) =>
    url === '/support-entries/formatted-text' ? { text } : entries,
  );
}

function renderPage() {
  const Wrapper = createWrapper(createTestQueryClient());
  return render(
    <Wrapper>
      <RoutinePage />
    </Wrapper>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(navigator, { clipboard: { writeText: jest.fn().mockResolvedValue(undefined) } });
});

describe('RoutinePage', () => {
  it('shows the empty state when there are no entries', async () => {
    mockServer([]);
    renderPage();

    expect(await screen.findByText('Nenhuma atividade registrada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar texto/ })).not.toBeInTheDocument();
  });

  it('lists entries with the server-formatted preview', async () => {
    mockServer([entry()]);
    renderPage();

    expect(await screen.findByText('Ajudei no deploy')).toBeInTheDocument();
    expect(await screen.findByText('TEXTO FORMATADO')).toBeInTheDocument();
  });

  it('copies the freshest formatted text to the clipboard', async () => {
    mockServer([entry()], 'TEXTO ATUAL');
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Copiar texto/ }));

    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('TEXTO ATUAL'));
    expect((await screen.findAllByText('Copiado!')).length).toBeGreaterThan(0);
  });

  it('downloads every attachment through the authenticated endpoint', async () => {
    mockServer([entry({ attachments: [attachment('a1', 'foto.pdf'), attachment('a2', 'log.pdf')] })]);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Baixar anexos \(2\)/ }));

    await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(2));
    expect(downloadFile).toHaveBeenCalledWith('/support-entries/e1/attachments/a1/download', 'foto.pdf');
    expect(downloadFile).toHaveBeenCalledWith('/support-entries/e1/attachments/a2/download', 'log.pdf');
  });

  it('asks for confirmation before finalizing, then clears the card', async () => {
    mockServer([entry()]);
    mockedApi.post.mockResolvedValue({ count: 1 });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Finalizar card/ }));
    expect(mockedApi.post).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole('button', { name: 'Finalizar' }));

    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/support-entries/clear'));
  });

  it('adds an entry and uploads the attached files to it', async () => {
    mockServer([]);
    mockedApi.post.mockResolvedValue({ id: 'new-entry' });
    mockedApi.upload.mockResolvedValue({} as never);
    const { container } = renderPage();
    await screen.findByText('Nenhuma atividade registrada');

    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Nova atividade' } });
    fireEvent.change(screen.getByLabelText('Duração'), { target: { value: '1h' } });
    const file = new File(['x'], 'print.png', { type: 'image/png' });
    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() => expect(mockedApi.upload).toHaveBeenCalledWith('/support-entries/new-entry/attachments', file));
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/support-entries',
      expect.objectContaining({ description: 'Nova atividade', duration: '1h' }),
    );
  });
});
