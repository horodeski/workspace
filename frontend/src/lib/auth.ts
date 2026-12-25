import { API_BASE, setTokens } from './api';
import { DEV_EMAIL, DEV_PASSWORD, IS_DEV } from './env';

/**
 * Auto-login for development only.
 * Credentials come from git-ignored env files and are never part of a
 * production build (`IS_DEV` is statically false there).
 */
export async function autoLogin(): Promise<boolean> {
  if (!IS_DEV || !DEV_EMAIL || !DEV_PASSWORD) return false;

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEV_EMAIL, password: DEV_PASSWORD }),
      credentials: 'include',
    });

    if (!res.ok) return false;

    const data = await res.json();
    setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}
