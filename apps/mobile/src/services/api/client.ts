import type { QueryClient } from '@tanstack/react-query';
import { fetch as expoFetch } from 'expo/fetch';
import { API_TIMEOUT_MS, API_URL } from '@/src/constants/config';
import { useAppStore } from '@/src/stores/app.store';
import { tokenStore } from '@/src/services/storage/token-store';
import { ApiError, friendlyStatus } from './errors';

export interface ApiRequestOptions extends Omit<RequestInit, 'signal'> {
  auth?: boolean;
  timeoutMs?: number;
  retry?: number;
  /** External cancellation (e.g. the user pressed Stop). */
  signal?: AbortSignal;
}

type UnauthorizedHandler = () => void | Promise<void>;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let activeQueryClient: QueryClient | null = null;

const devLogging = typeof __DEV__ !== 'undefined' && __DEV__;

// Vercel can serve Brotli when the client advertises it, but React Native's
// fetch does not reliably decode Brotli on every platform. Ask for gzip, which
// the native networking stack handles transparently.
const ACCEPT_ENCODING = 'gzip';

function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  unauthorizedHandler = handler;
}

export function setActiveQueryClient(client: QueryClient): void {
  activeQueryClient = client;
}

export function clearQueryCache(): void {
  activeQueryClient?.clear();
}

async function buildHeaders(options: ApiRequestOptions): Promise<HeadersInit> {
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!headers.has('Accept-Encoding')) headers.set('Accept-Encoding', ACCEPT_ENCODING);

  if (options.auth !== false) {
    const tokens = await tokenStore.read();
    if (tokens?.accessToken) headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  }

  const workspaceId = useAppStore.getState().activeWorkspaceId;
  if (workspaceId && !headers.has('x-workspace-id')) headers.set('x-workspace-id', workspaceId);
  return headers;
}

async function refreshAccess(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const tokens = await tokenStore.read();
      if (!tokens?.refreshToken) return false;
      try {
        const response = await expoFetch(`${API_URL}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Encoding': ACCEPT_ENCODING },
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
        });
        if (!response.ok) return false;
        const data = (await response.json()) as {
          accessToken: string;
          refreshToken: string;
          csrfToken?: string;
        };
        if (!data.accessToken || !data.refreshToken) return false;
        await tokenStore.save(data);
        return true;
      } catch (error) {
        if (devLogging) console.warn('[api] token refresh failed', describeError(error));
        return false;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function isIdempotent(method: string, path: string): boolean {
  const upper = method.toUpperCase();
  if (upper === 'GET' || upper === 'HEAD' || upper === 'OPTIONS') return true;
  // Auth refresh is idempotent from client perspective; login/register are not.
  if (upper === 'POST' && path.startsWith('/auth/refresh')) return true;
  return false;
}

function shouldRetryStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function backoffMs(attempt: number): number {
  return Math.min(500 * 2 ** attempt, 2000);
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { auth = true, timeoutMs = API_TIMEOUT_MS, retry, ...init } = options;
  const method = (init.method ?? 'GET').toUpperCase();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_URL}/api${cleanPath}`;
  const maxRetries = retry ?? (isIdempotent(method, cleanPath) ? 1 : 0);

  const send = async (): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const isFormDataBody = typeof FormData !== 'undefined' && init.body instanceof FormData;
    // Expo's fetch decodes Brotli/Zstd from Vercel correctly, but cannot
    // serialize React Native's { uri } FormData parts for uploads.
    const requestFetch = isFormDataBody ? fetch : (expoFetch as unknown as typeof fetch);
    try {
      return await requestFetch(url, {
        ...init,
        headers: await buildHeaders({ ...options, auth }),
        signal: controller.signal,
      });
    } catch (error) {
      if (devLogging) console.warn(`[api] ${method} ${cleanPath} transport failed`, describeError(error));
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiError(408, friendlyStatus(408));
      }
      throw new ApiError(0, friendlyStatus(0));
    } finally {
      clearTimeout(timer);
    }
  };

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let response: Response;
    try {
      response = await send();
    } catch (error) {
      if (attempt < maxRetries && error instanceof ApiError && (error.status === 0 || error.status === 408)) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs(attempt)));
        continue;
      }
      throw error;
    }

    if (response.status === 401 && auth && !cleanPath.startsWith('/auth/refresh')) {
      const refreshed = await refreshAccess();
      if (refreshed) {
        try {
          response = await send();
        } catch (error) {
          if (attempt < maxRetries && error instanceof ApiError && (error.status === 0 || error.status === 408)) {
            await new Promise((resolve) => setTimeout(resolve, backoffMs(attempt)));
            continue;
          }
          throw error;
        }
      } else {
        // Nobody was signed in, so there is no session to end.
        if (!(await tokenStore.read())) throw new ApiError(401, friendlyStatus(401));
        await tokenStore.clear();
        await unauthorizedHandler?.();
        throw new ApiError(401, 'Your session has expired. Please sign in again.');
      }
    }

    if (!response.ok) {
      if (attempt < maxRetries && shouldRetryStatus(response.status) && isIdempotent(method, cleanPath)) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs(attempt)));
        continue;
      }
      const apiError = await ApiError.fromResponse(response);
      if (devLogging) {
        const requestId = apiError.requestId ? ` requestId=${apiError.requestId}` : '';
        console.warn(`[api] ${method} ${cleanPath} -> ${response.status}${requestId}`, apiError.message);
      }
      throw apiError;
    }

    const text = await response.text();
    if (!text) return null as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      if (devLogging) {
        console.warn(
          `[api] ${method} ${cleanPath} returned invalid JSON (status ${response.status}, ${response.headers.get('content-type') ?? 'no content-type'})`,
          text.slice(0, 300),
        );
      }
      throw new ApiError(response.status, friendlyStatus(response.status));
    }
  }

  throw new ApiError(0, friendlyStatus(0));
}

/**
 * Like `apiRequest`, but returns the raw `Response` so the caller can read a
 * streaming body (server-sent events). The timeout covers connecting and
 * receiving headers only; once the stream starts, the server-side deadlines
 * and the caller's `signal` govern it.
 */
export async function apiStreamRequest(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const { auth = true, timeoutMs = 60_000, retry: _retry, signal: external, ...init } = options;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_URL}/api${cleanPath}`;

  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', forwardAbort, { once: true });
  }
  let headersReceived = false;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response = await (expoFetch as unknown as typeof fetch)(url, {
      ...init,
      headers: await buildHeaders({ ...options, auth }),
      signal: controller.signal,
    });
    headersReceived = true;
    clearTimeout(timer);

    if (response.status === 401 && auth) {
      const refreshed = await refreshAccess();
      if (refreshed) {
        response = await (expoFetch as unknown as typeof fetch)(url, {
          ...init,
          headers: await buildHeaders({ ...options, auth }),
          signal: controller.signal,
        });
      }
    }
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError(408, friendlyStatus(408));
    }
    if (devLogging) console.warn(`[api] stream ${cleanPath} transport failed`, describeError(error));
    throw new ApiError(0, friendlyStatus(0));
  } finally {
    if (!headersReceived) clearTimeout(timer);
    // Keep the external listener while the body is still streaming; the
    // component's AbortController is short-lived, so this cannot accumulate.
  }
}

export function toQueryString(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (key === 'attributes' && value && typeof value === 'object') {
      Object.entries(value as Record<string, string | number | boolean>).forEach(([slug, attrValue]) => {
        search.set(`attributes[${slug}]`, String(attrValue));
      });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, String(item)));
      return;
    }
    search.set(key, String(value));
  });
  const result = search.toString();
  return result ? `?${result}` : '';
}
