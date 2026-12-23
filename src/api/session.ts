// The access token lives in sessionStorage: it is gone when the tab closes, unlike localStorage.
// Scripts on the page can still read it, so the Content-Security-Policy (vite.config.ts) is what
// keeps foreign scripts off the page.

const KEY = 'pennywise-token';

function tryStorage<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch { return fallback; } // storage can be blocked by the browser
}

// Versions up to 1.0 kept the token in localStorage; don't leave it lying there.
tryStorage(() => localStorage.removeItem(KEY), undefined);

let token = tryStorage(() => sessionStorage.getItem(KEY), null);

export const session = {
  get token() { return token; },
  set token(value: string | null) {
    token = value;
    tryStorage(() => (value ? sessionStorage.setItem(KEY, value) : sessionStorage.removeItem(KEY)), undefined);
  },
  /** Called when the server says the session is over. */
  onExpired: () => {},
};
