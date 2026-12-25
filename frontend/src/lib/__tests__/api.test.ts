/**
 * The API client keeps module-level token state, so every test loads a fresh copy.
 */
type ApiModule = typeof import('../api');

jest.mock('../env', () => ({ API_URL: '' }));

const fetchMock = jest.fn();

function response(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob(['file']),
  } as unknown as Response;
}

function loadApi(stored: { access?: string; refresh?: string } = {}): ApiModule {
  localStorage.clear();
  if (stored.access) localStorage.setItem('access_token', stored.access);
  if (stored.refresh) localStorage.setItem('refresh_token', stored.refresh);
  let mod!: ApiModule;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('../api');
  });
  return mod;
}

type Failure = Error & { status: number };

/** Awaits a promise that is expected to reject and returns the rejection. */
async function rejection(promise: Promise<unknown>): Promise<Failure> {
  try {
    await promise;
  } catch (error) {
    return error as Failure;
  }
  throw new Error('Expected the promise to reject');
}

const authHeader = (call: unknown[]) => (call[1] as RequestInit).headers as Record<string, string>;

beforeEach(() => {
  fetchMock.mockReset();
  (global as unknown as { fetch: typeof fetchMock }).fetch = fetchMock;
});

describe('api client', () => {
  it('sends the bearer token and parses JSON', async () => {
    const { api } = loadApi({ access: 'A1', refresh: 'R1' });
    fetchMock.mockResolvedValueOnce(response(200, { ok: true }));

    await expect(api.get('/things')).resolves.toEqual({ ok: true });

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/things');
    expect(authHeader(fetchMock.mock.calls[0]).Authorization).toBe('Bearer A1');
  });

  it('returns undefined for 204 responses', async () => {
    const { api } = loadApi({ access: 'A1' });
    fetchMock.mockResolvedValueOnce(response(204));

    await expect(api.del('/things/1')).resolves.toBeUndefined();
  });

  it('serialises JSON bodies (including falsy ones) and leaves FormData to the browser', async () => {
    const { api } = loadApi({ access: 'A1' });
    fetchMock.mockResolvedValue(response(200, {}));

    await api.patch('/x', { done: false });
    await api.upload('/x/upload', new Blob(['data']));

    const jsonInit = fetchMock.mock.calls[0][1] as RequestInit;
    expect(jsonInit.body).toBe('{"done":false}');
    expect(authHeader(fetchMock.mock.calls[0])['Content-Type']).toBe('application/json');

    const uploadInit = fetchMock.mock.calls[1][1] as RequestInit;
    expect(uploadInit.body).toBeInstanceOf(FormData);
    expect(authHeader(fetchMock.mock.calls[1])['Content-Type']).toBeUndefined();
  });

  it('throws ApiError carrying the server message and body', async () => {
    const { api, ApiError } = loadApi({ access: 'A1' });
    fetchMock.mockResolvedValueOnce(response(400, { message: 'Dados inválidos', details: [] }));

    const error = await rejection(api.post('/x', {}));

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Dados inválidos');
  });

  describe('token refresh', () => {
    it('refreshes only once when several requests get a 401 at the same time', async () => {
      const { api } = loadApi({ access: 'OLD', refresh: 'R1' });
      let refreshCalls = 0;
      fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
        if (url.endsWith('/auth/refresh')) {
          refreshCalls += 1;
          await Promise.resolve();
          return response(200, { accessToken: 'NEW', refreshToken: 'R2' });
        }
        const token = (init.headers as Record<string, string>).Authorization;
        return token === 'Bearer NEW' ? response(200, { ok: true }) : response(401, {});
      });

      const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

      expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
      // The backend revokes every token when a refresh token is reused, so this must be exactly 1.
      expect(refreshCalls).toBe(1);
      expect(localStorage.getItem('access_token')).toBe('NEW');
      expect(localStorage.getItem('refresh_token')).toBe('R2');
    });

    it('does not refresh again for a 401 that belongs to an already-replaced token', async () => {
      const { api, setTokens } = loadApi({ access: 'OLD', refresh: 'R1' });
      fetchMock
        .mockImplementationOnce(async () => {
          setTokens('NEW', 'R2'); // another request finished refreshing while this one was in flight
          return response(401, {});
        })
        .mockResolvedValueOnce(response(200, { ok: true }));

      await expect(api.get('/late')).resolves.toEqual({ ok: true });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/refresh'))).toBe(false);
      expect(authHeader(fetchMock.mock.calls[1]).Authorization).toBe('Bearer NEW');
    });

    it('adopts tokens rotated by another tab instead of spending the old refresh token', async () => {
      const { api } = loadApi({ access: 'OLD', refresh: 'R1' });
      // Another tab refreshed and wrote the new pair to storage.
      localStorage.setItem('access_token', 'FROM_OTHER_TAB');
      localStorage.setItem('refresh_token', 'R2');
      fetchMock.mockResolvedValueOnce(response(401, {})).mockResolvedValueOnce(response(200, { ok: true }));

      await expect(api.get('/x')).resolves.toEqual({ ok: true });

      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/refresh'))).toBe(false);
      expect(authHeader(fetchMock.mock.calls[1]).Authorization).toBe('Bearer FROM_OTHER_TAB');
    });

    it('expires the session (without reloading the page) when the refresh token is rejected', async () => {
      const { api, ApiError, onSessionExpired } = loadApi({ access: 'OLD', refresh: 'BAD' });
      const expired = jest.fn();
      onSessionExpired(expired);
      fetchMock.mockImplementation(async (url: string) =>
        url.endsWith('/auth/refresh') ? response(401, {}) : response(401, {}),
      );

      const error = await rejection(api.get('/x'));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(401);
      expect(expired).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('access_token')).toBeNull();
      expect(localStorage.getItem('refresh_token')).toBeNull();
    });

    it('keeps the session when the refresh fails for a transient reason', async () => {
      const { api, onSessionExpired } = loadApi({ access: 'OLD', refresh: 'R1' });
      const expired = jest.fn();
      onSessionExpired(expired);
      fetchMock.mockImplementation(async (url: string) => {
        if (url.endsWith('/auth/refresh')) throw new TypeError('network down');
        return response(401, {});
      });

      const error = await rejection(api.get('/x'));

      expect(error.status).toBe(503);
      expect(expired).not.toHaveBeenCalled();
      expect(localStorage.getItem('refresh_token')).toBe('R1');
    });

    it('does not try to refresh a failed login (there is no session yet)', async () => {
      const { api } = loadApi();
      fetchMock.mockResolvedValueOnce(response(401, { message: 'Credenciais inválidas' }));

      const error = await rejection(api.post('/auth/login', { email: 'a', password: 'b' }));

      expect(error.message).toBe('Credenciais inválidas');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('downloads', () => {
    it('fetches authenticated files as blobs and triggers a download', async () => {
      const { downloadFile } = loadApi({ access: 'A1' });
      fetchMock.mockResolvedValueOnce(response(200));
      const createObjectURL = jest.fn(() => 'blob:x');
      const revokeObjectURL = jest.fn();
      Object.assign(URL, { createObjectURL, revokeObjectURL });
      const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      await downloadFile('/attachments/1/download', 'report.pdf');

      expect(authHeader(fetchMock.mock.calls[0]).Authorization).toBe('Bearer A1');
      expect(click).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:x');
      click.mockRestore();
    });
  });

  describe('assetUrl helpers', () => {
    it('leaves absolute URLs alone and resolves relative paths', () => {
      const { assetUrl, absoluteAssetUrl } = loadApi();
      expect(assetUrl('https://cdn.example/a.png')).toBe('https://cdn.example/a.png');
      expect(assetUrl('/api/v1/auth/avatar/1')).toBe('/api/v1/auth/avatar/1');
      expect(absoluteAssetUrl('/api/v1/x')).toBe(`${window.location.origin}/api/v1/x`);
    });
  });
});
