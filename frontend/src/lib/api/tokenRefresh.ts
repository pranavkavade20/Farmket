export interface TokenRefreshPayload {
  access: string;
  refresh?: string;
}

export interface TokenStorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface TokenRefreshManagerOptions {
  refreshRequest?: (refreshToken: string) => Promise<TokenRefreshPayload>;
  storage?: TokenStorageAdapter;
  onForcedLogout?: () => void;
  onAccessTokenRefreshed?: (accessToken: string) => void;
}

const AUTH_EXCLUDED_PATH_FRAGMENTS = [
  '/accounts/login',
  '/accounts/register',
  '/accounts/password-reset',
  '/accounts/verify-email',
] as const;

export class MissingRefreshTokenError extends Error {
  constructor() {
    super('No refresh token available');
    this.name = 'MissingRefreshTokenError';
  }
}

export function isAuthRefreshExcludedRoute(url?: string): boolean {
  if (!url) return false;
  const normalized = url.toLowerCase();
  return AUTH_EXCLUDED_PATH_FRAGMENTS.some((fragment) => normalized.includes(fragment));
}

function getBrowserStorage(): TokenStorageAdapter | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  return globalThis.localStorage;
}

export function clearBrowserAuthSession(storage?: TokenStorageAdapter | null): void {
  const targetStorage = storage ?? getBrowserStorage();
  if (targetStorage) {
    targetStorage.removeItem('access_token');
    targetStorage.removeItem('refresh_token');
    targetStorage.removeItem('user');
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event('auth:logout'));
  }
}

export function createDefaultRefreshRequest(refreshUrl: string) {
  return async (refreshToken: string): Promise<TokenRefreshPayload> => {
    const response = await fetch(refreshUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ refresh: refreshToken }),
    });

    if (!response.ok) {
      throw new Error(`Token refresh failed with status ${response.status}`);
    }

    const payload = (await response.json()) as Partial<TokenRefreshPayload>;
    if (!payload?.access || typeof payload.access !== 'string') {
      throw new Error('Token refresh response omitted access token');
    }

    return {
      access: payload.access,
      refresh: payload.refresh,
    };
  };
}

/**
 * Creates a single-flight JWT refresh coordinator so concurrent 401 failures from Axios
 * interceptors and RTK Query hooks share a single `/accounts/login/refresh/` request.
 */
export function createTokenRefreshManager(options: TokenRefreshManagerOptions = {}) {
  let activeRefreshPromise: Promise<string> | null = null;
  const accessListeners = new Set<(token: string) => void>();

  if (options.onAccessTokenRefreshed) {
    accessListeners.add(options.onAccessTokenRefreshed);
  }

  const subscribeAccessTokenRefreshed = (listener: (token: string) => void): (() => void) => {
    accessListeners.add(listener);
    return () => {
      accessListeners.delete(listener);
    };
  };

  const triggerForcedLogout = () => {
    if (options.onForcedLogout) {
      options.onForcedLogout();
      return;
    }
    clearBrowserAuthSession(options.storage);
  };

  const refreshAccessToken = (refreshRequestOverride?: (refreshToken: string) => Promise<TokenRefreshPayload>): Promise<string> => {
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }

    const storage = options.storage ?? getBrowserStorage();
    const requestFn = refreshRequestOverride ?? options.refreshRequest;

    if (!requestFn) {
      return Promise.reject(new Error('No refresh request transport configured'));
    }

    const refreshToken = storage?.getItem('refresh_token') ?? null;
    if (!refreshToken) {
      triggerForcedLogout();
      return Promise.reject(new MissingRefreshTokenError());
    }

    activeRefreshPromise = (async () => {
      try {
        const result = await requestFn(refreshToken);
        storage?.setItem('access_token', result.access);
        if (result.refresh) {
          storage?.setItem('refresh_token', result.refresh);
        }
        for (const listener of accessListeners) {
          listener(result.access);
        }
        return result.access;
      } catch (error) {
        triggerForcedLogout();
        throw error;
      } finally {
        activeRefreshPromise = null;
      }
    })();

    return activeRefreshPromise;
  };

  const isRefreshInFlight = (): boolean => activeRefreshPromise !== null;

  return {
    refreshAccessToken,
    subscribeAccessTokenRefreshed,
    isRefreshInFlight,
  };
}

const singletonManager = createTokenRefreshManager();

export function refreshSessionAccessToken(refreshUrl: string): Promise<string> {
  return singletonManager.refreshAccessToken(createDefaultRefreshRequest(refreshUrl));
}

export function subscribeSessionAccessTokenRefreshed(
  listener: (token: string) => void
): () => void {
  return singletonManager.subscribeAccessTokenRefreshed(listener);
}

export interface ReauthResultLike {
  error?: { status?: number | string } | undefined;
}

/**
 * Pure RTK Query re-auth retry executor testable outside Redux/fetch.
 */
export async function executeBaseQueryWithReauth<TArgs, TResult extends ReauthResultLike>(
  args: TArgs,
  requestUrl: string | undefined,
  runBaseQuery: (queryArgs: TArgs) => TResult | PromiseLike<TResult>,
  refreshTokenFn: () => Promise<string>
): Promise<TResult> {
  const initialResult = await runBaseQuery(args);

  if (
    initialResult.error &&
    initialResult.error.status === 401 &&
    !isAuthRefreshExcludedRoute(requestUrl)
  ) {
    try {
      await refreshTokenFn();
      return await runBaseQuery(args);
    } catch {
      return initialResult;
    }
  }

  return initialResult;
}
