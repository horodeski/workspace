import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createTestQueryClient, createWrapper } from '@/test-utils/queryWrapper';
import { AuthProvider } from '../AuthProvider';
import { useAuth } from '../useAuth';

const mockGetAccessToken = jest.fn();
let expiredListener: (() => void) | null = null;

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
  getAccessToken: () => mockGetAccessToken(),
  getRefreshToken: () => 'refresh-token',
  clearTokens: jest.fn(),
  onSessionExpired: (listener: () => void) => {
    expiredListener = listener;
    return () => {
      expiredListener = null;
    };
  },
}));
jest.mock('@/lib/auth', () => ({ autoLogin: jest.fn().mockResolvedValue(false) }));
jest.mock('../LoginPage', () => ({
  LoginPage: ({ onSuccess }: { onSuccess: (r: { emailVerified: boolean; user: null }) => void }) => (
    <div>
      <p>login-page</p>
      <button onClick={() => onSuccess({ emailVerified: true, user: null })}>sign-in</button>
    </div>
  ),
}));
jest.mock('../VerifyEmailPage', () => ({
  VerifyEmailPage: ({ onVerified }: { onVerified: () => void }) => (
    <div>
      <p>verify-page</p>
      <button onClick={onVerified}>verify</button>
    </div>
  ),
}));

import { api, clearTokens } from '@/lib/api';
const mockedApi = api as jest.Mocked<typeof api>;

function Child() {
  const { user, logout } = useAuth();
  return (
    <div>
      <p>app-content</p>
      <p data-testid="user">{user?.name ?? 'nobody'}</p>
      <button onClick={logout}>logout</button>
    </div>
  );
}

function renderProvider() {
  const Wrapper = createWrapper(createTestQueryClient());
  return render(
    <Wrapper>
      <AuthProvider>
        <Child />
      </AuthProvider>
    </Wrapper>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  expiredListener = null;
  mockedApi.post.mockResolvedValue({} as never);
});

describe('AuthProvider', () => {
  it('shows the login page when there is no session', async () => {
    mockGetAccessToken.mockReturnValue(null);
    sessionStorage.setItem('logged_out', '1');

    renderProvider();

    expect(await screen.findByText('login-page')).toBeInTheDocument();
  });

  it('renders the app for a stored, verified session and exposes the cached user', async () => {
    mockGetAccessToken.mockReturnValue('token');
    localStorage.setItem('email_verified', 'true');
    localStorage.setItem('user_name', 'Ada');

    renderProvider();

    expect(await screen.findByText('app-content')).toBeInTheDocument();
    expect(screen.getByTestId('user')).toHaveTextContent('Ada');
  });

  it('asks an unverified session to verify its email first', async () => {
    mockGetAccessToken.mockReturnValue('token');
    localStorage.setItem('user_name', 'Ada');

    renderProvider();

    expect(await screen.findByText('verify-page')).toBeInTheDocument();
    fireEvent.click(screen.getByText('verify'));
    expect(await screen.findByText('app-content')).toBeInTheDocument();
  });

  it('signs in through the login page', async () => {
    mockGetAccessToken.mockReturnValue(null);
    sessionStorage.setItem('logged_out', '1');

    renderProvider();
    fireEvent.click(await screen.findByText('sign-in'));

    expect(await screen.findByText('app-content')).toBeInTheDocument();
    expect(sessionStorage.getItem('logged_out')).toBeNull();
  });

  it('logs out: revokes the refresh token, clears cached account data and shows the login page', async () => {
    mockGetAccessToken.mockReturnValue('token');
    localStorage.setItem('email_verified', 'true');
    localStorage.setItem('user_name', 'Ada');
    renderProvider();

    fireEvent.click(await screen.findByText('logout'));

    expect(await screen.findByText('login-page')).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledWith('/auth/logout', { refreshToken: 'refresh-token' });
    expect(clearTokens).toHaveBeenCalled();
    expect(localStorage.getItem('user_name')).toBeNull();
    expect(sessionStorage.getItem('logged_out')).toBe('1');
  });

  it('ends the session locally when the API client reports it expired (no page reload)', async () => {
    mockGetAccessToken.mockReturnValue('token');
    localStorage.setItem('email_verified', 'true');
    localStorage.setItem('user_name', 'Ada');
    renderProvider();
    await screen.findByText('app-content');

    act(() => expiredListener?.());

    await waitFor(() => expect(screen.getByText('login-page')).toBeInTheDocument());
    // A stale "verified" flag must not let the next account skip email verification.
    expect(localStorage.getItem('email_verified')).toBeNull();
    expect(localStorage.getItem('user_name')).toBeNull();
    expect(mockedApi.post).not.toHaveBeenCalledWith('/auth/logout', expect.anything());
  });
});
