import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { autoLogin } from '@/lib/auth';
import { api, clearTokens, getAccessToken, getRefreshToken, onSessionExpired } from '@/lib/api';
import { PageLoading } from '@/components/Spinner';
import { LoginPage, type LoginResult } from './LoginPage';
import { VerifyEmailPage } from './VerifyEmailPage';
import { AuthContext } from './AuthContext';
import { authStorage, type SessionUser } from './authStorage';

type Status = 'booting' | 'signed-out' | 'needs-verification' | 'ready';

function initialStatus(): Status {
  if (!getAccessToken()) return 'booting'; // may still auto-login (dev)
  return authStorage.loadEmailVerified() ? 'ready' : 'needs-verification';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>(initialStatus);
  const [user, setUser] = useState<SessionUser | null>(() => authStorage.loadUser());

  const applyUser = useCallback((next: SessionUser) => {
    setUser(next);
    authStorage.saveUser(next);
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      applyUser(await api.get<SessionUser>('/auth/me'));
    } catch {
      // The avatar/name are cosmetic; a failure must not block the app.
    }
  }, [applyUser]);

  /** Drops all local state tied to the account (no network involved). */
  const endSession = useCallback(() => {
    clearTokens();
    authStorage.clearSession();
    queryClient.clear();
    setUser(null);
    setStatus('signed-out');
  }, [queryClient]);

  const logout = useCallback(() => {
    const refreshToken = getRefreshToken();
    if (refreshToken) api.post('/auth/logout', { refreshToken }).catch(() => {});
    authStorage.markLoggedOut();
    endSession();
  }, [endSession]);

  // The API client reports refresh failures here instead of reloading the page.
  useEffect(() => onSessionExpired(endSession), [endSession]);

  // Boot: adopt an existing session or (dev only) sign in automatically.
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (getAccessToken()) {
        if (!authStorage.loadUser()) await fetchProfile();
        return;
      }
      if (authStorage.wasLoggedOut()) {
        if (!cancelled) setStatus('signed-out');
        return;
      }
      const ok = await autoLogin();
      if (cancelled) return;
      if (ok) {
        authStorage.saveEmailVerified();
        setStatus('ready');
        await fetchProfile();
      } else {
        setStatus('signed-out');
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [fetchProfile]);

  const handleLogin = useCallback(
    ({ emailVerified, user: loggedUser }: LoginResult) => {
      authStorage.clearLoggedOut();
      if (loggedUser) applyUser(loggedUser);
      if (emailVerified) authStorage.saveEmailVerified();
      setStatus(emailVerified ? 'ready' : 'needs-verification');
    },
    [applyUser],
  );

  const handleVerified = useCallback(() => {
    authStorage.saveEmailVerified();
    setStatus('ready');
  }, []);

  const value = useMemo(() => ({ user, logout }), [user, logout]);

  if (status === 'booting') return <PageLoading label="Conectando..." className="min-h-screen" />;
  if (status === 'signed-out') return <LoginPage onSuccess={handleLogin} />;
  if (status === 'needs-verification') return <VerifyEmailPage onVerified={handleVerified} onLogout={logout} />;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
