export interface SessionUser {
  name: string;
  avatarUrl: string | null;
}

const EMAIL_VERIFIED_KEY = 'email_verified';
const USER_NAME_KEY = 'user_name';
const USER_AVATAR_KEY = 'user_avatar';
/** Set on explicit logout so dev auto-login doesn't immediately sign back in. */
const LOGGED_OUT_KEY = 'logged_out';

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export const authStorage = {
  loadEmailVerified: () => safe(() => localStorage.getItem(EMAIL_VERIFIED_KEY) === 'true', false),

  loadUser: (): SessionUser | null =>
    safe(() => {
      const name = localStorage.getItem(USER_NAME_KEY);
      return name ? { name, avatarUrl: localStorage.getItem(USER_AVATAR_KEY) || null } : null;
    }, null),

  saveEmailVerified: () => safe(() => localStorage.setItem(EMAIL_VERIFIED_KEY, 'true'), undefined),

  saveUser: (user: SessionUser) =>
    safe(() => {
      localStorage.setItem(USER_NAME_KEY, user.name);
      if (user.avatarUrl) localStorage.setItem(USER_AVATAR_KEY, user.avatarUrl);
      else localStorage.removeItem(USER_AVATAR_KEY);
    }, undefined),

  /** Drops everything tied to the signed-in account. */
  clearSession: () =>
    safe(() => {
      localStorage.removeItem(EMAIL_VERIFIED_KEY);
      localStorage.removeItem(USER_NAME_KEY);
      localStorage.removeItem(USER_AVATAR_KEY);
    }, undefined),

  wasLoggedOut: () => safe(() => sessionStorage.getItem(LOGGED_OUT_KEY) !== null, false),
  markLoggedOut: () => safe(() => sessionStorage.setItem(LOGGED_OUT_KEY, '1'), undefined),
  clearLoggedOut: () => safe(() => sessionStorage.removeItem(LOGGED_OUT_KEY), undefined),
};
