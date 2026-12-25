import { API_URL } from './env';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ---------------------------------------------------------------------------
// Token storage (localStorage + in-memory mirror)
// ---------------------------------------------------------------------------

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const REFRESH_LOCK_NAME = 'workspace-token-refresh';
/** Seconds before expiry at which the access token is proactively refreshed. */
const REFRESH_MARGIN_SECONDS = 60;

export const API_BASE = `${API_URL}/api/v1`;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (private mode, quota): keep working in memory only.
  }
}

let accessToken: string | null = readStorage(ACCESS_TOKEN_KEY);
let refreshToken: string | null = readStorage(REFRESH_TOKEN_KEY);
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  return refreshToken;
}

function getTokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

function cancelProactiveRefresh() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleProactiveRefresh() {
  cancelProactiveRefresh();
  if (!accessToken) return;

  const exp = getTokenExpiry(accessToken);
  if (!exp) return;

  const delayMs = (exp - Math.floor(Date.now() / 1000) - REFRESH_MARGIN_SECONDS) * 1000;
  refreshTimer = setTimeout(() => {
    void refreshSession();
  }, Math.max(delayMs, 0));
}

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  refreshToken = refresh;
  writeStorage(ACCESS_TOKEN_KEY, access);
  writeStorage(REFRESH_TOKEN_KEY, refresh);
  scheduleProactiveRefresh();
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  writeStorage(ACCESS_TOKEN_KEY, null);
  writeStorage(REFRESH_TOKEN_KEY, null);
  cancelProactiveRefresh();
}

// ---------------------------------------------------------------------------
// Session expiry (the app decides what to do; the client never reloads the page)
// ---------------------------------------------------------------------------

const sessionExpiredListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

function expireSession() {
  clearTokens();
  sessionExpiredListeners.forEach((listener) => listener());
}

// ---------------------------------------------------------------------------
// Refresh (single-flight, and safe across tabs)
//
// The backend rotates refresh tokens and revokes *every* token when it sees a
// token reused, so two concurrent refreshes with the same token would log the
// user out. All callers therefore share one in-flight promise, and a Web Lock
// serialises refreshes across tabs.
// ---------------------------------------------------------------------------

type RefreshResult = 'ok' | 'invalid' | 'error';

let refreshInFlight: Promise<RefreshResult> | null = null;

async function performRefresh(staleAccessToken: string | null): Promise<RefreshResult> {
  // Another tab may already have rotated the tokens: adopt them instead of
  // spending (and thereby invalidating) the old refresh token.
  accessToken = readStorage(ACCESS_TOKEN_KEY);
  refreshToken = readStorage(REFRESH_TOKEN_KEY);
  if (accessToken && staleAccessToken && accessToken !== staleAccessToken) {
    scheduleProactiveRefresh();
    return 'ok';
  }
  if (!refreshToken) return 'invalid';

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      credentials: 'include',
    });

    if (res.status === 401 || res.status === 403 || res.status === 400) return 'invalid';
    if (!res.ok) return 'error';

    const data = (await res.json()) as { accessToken: string; refreshToken: string };
    setTokens(data.accessToken, data.refreshToken);
    return 'ok';
  } catch {
    return 'error';
  }
}

function refreshSession(): Promise<RefreshResult> {
  if (!refreshInFlight) {
    const stale = accessToken;
    const run = () => performRefresh(stale);
    const locked =
      typeof navigator !== 'undefined' && navigator.locks
        ? navigator.locks.request(REFRESH_LOCK_NAME, run)
        : run();

    refreshInFlight = locked
      .then((result) => {
        if (result === 'invalid') expireSession();
        return result;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

// Keep tabs in sync: tokens rotated or cleared elsewhere are picked up here.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== ACCESS_TOKEN_KEY && event.key !== REFRESH_TOKEN_KEY && event.key !== null) return;
    accessToken = readStorage(ACCESS_TOKEN_KEY);
    refreshToken = readStorage(REFRESH_TOKEN_KEY);
    if (!accessToken) expireSession();
    else scheduleProactiveRefresh();
  });
}

// Bootstrap: schedule a refresh for a token already in storage on page load.
scheduleProactiveRefresh();

// ---------------------------------------------------------------------------
// Request core
// ---------------------------------------------------------------------------

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** How to read a successful response. Defaults to JSON. */
  responseType?: 'json' | 'blob';
}

function buildInit(options: RequestOptions, token: string | null): RequestInit {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body; // the browser sets the multipart boundary
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (token) headers['Authorization'] = `Bearer ${token}`;

  return {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
    credentials: 'include',
  };
}

async function request<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const usedToken = accessToken;
  let res = await fetch(`${API_BASE}${url}`, buildInit(options, usedToken));

  if (res.status === 401 && (usedToken || refreshToken)) {
    // If the token already changed while this request was in flight, a refresh
    // has happened: just retry. Otherwise refresh (shared with concurrent 401s).
    const alreadyRefreshed = accessToken !== null && accessToken !== usedToken;
    const result = alreadyRefreshed ? 'ok' : await refreshSession();

    if (result === 'ok') {
      res = await fetch(`${API_BASE}${url}`, buildInit(options, accessToken));
    } else if (result === 'invalid') {
      throw new ApiError(401, 'Sessão expirada');
    } else {
      throw new ApiError(503, 'Não foi possível renovar a sessão');
    }
  }

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.message || 'Request failed', errorBody);
  }

  if (res.status === 204) return undefined as T;
  if (options.responseType === 'blob') return (await res.blob()) as T;
  return (await res.json()) as T;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

type Opts = Pick<RequestOptions, 'signal'>;

export const api = {
  get: <T>(url: string, opts?: Opts) => request<T>(url, { ...opts }),
  post: <T>(url: string, body?: unknown, opts?: Opts) => request<T>(url, { ...opts, method: 'POST', body }),
  put: <T>(url: string, body?: unknown, opts?: Opts) => request<T>(url, { ...opts, method: 'PUT', body }),
  patch: <T>(url: string, body?: unknown, opts?: Opts) => request<T>(url, { ...opts, method: 'PATCH', body }),
  del: <T = void>(url: string, opts?: Opts) => request<T>(url, { ...opts, method: 'DELETE' }),
  upload: <T>(url: string, file: File | Blob, fieldName = 'file', opts?: Opts) => {
    const formData = new FormData();
    formData.append(fieldName, file);
    return request<T>(url, { ...opts, method: 'POST', body: formData });
  },
  blob: (url: string, opts?: Opts) => request<Blob>(url, { ...opts, responseType: 'blob' }),
};

/** Downloads an authenticated endpoint by fetching it as a blob (plain <a href> can't send the Bearer token). */
export async function downloadFile(url: string, filename: string): Promise<void> {
  const blob = await api.blob(url);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

/** Resolves a server-relative path (e.g. an avatar) against the API host. */
export function assetUrl(path: string): string {
  return /^https?:\/\//i.test(path) ? path : `${API_URL}${path}`;
}

/** Like `assetUrl`, but always absolute (some backend validators require http(s)://). */
export function absoluteAssetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL || window.location.origin}${path}`;
}
