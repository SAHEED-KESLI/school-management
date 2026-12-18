/**
 * Lighthouse Schools — API transport.
 * All HTTP traffic goes through this module. Never hardcode API URLs in pages.
 *
 * Base URL: import.meta.env.VITE_API_BASE_URL (see .env.example), falling back
 * to the same-origin path `/api/v1`.
 *
 * Envelope: { success: boolean, message: string, data: T }
 * Auth: JWT access + refresh tokens in localStorage, with single-flight refresh.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "/api/v1").replace(/\/+$/, "");

export const ACCESS_TOKEN_KEY = "lighthouse.access_token";
export const REFRESH_TOKEN_KEY = "lighthouse.refresh_token";

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status = 0, data: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setAuthTokens(tokens: { access: string; refresh?: string }): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  if (tokens.refresh) localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
}

export function clearAuthTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

let onAuthFailure: (() => void) | null = null;

/** AuthProvider registers a callback so failed refreshes log the user out. */
export function setAuthFailureHandler(handler: (() => void) | null): void {
  onAuthFailure = handler;
}

/* -------------------------------------------------------------------------- */
/* Single-flight refresh                                                      */
/* -------------------------------------------------------------------------- */

let refreshPromise: Promise<string | null> | null = null;

/**
 * Refreshes the access token once, even when multiple requests fail with 401
 * simultaneously. All callers await the same in-flight promise.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) {
      clearAuthTokens();
      onAuthFailure?.();
      return null;
    }
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ refresh }),
      });
      const payload = (await response.json().catch(() => null)) as ApiEnvelope<{ access: string; refresh?: string }> | null;
      if (!response.ok || !payload?.success || !payload.data?.access) {
        clearAuthTokens();
        onAuthFailure?.();
        return null;
      }
      setAuthTokens(payload.data);
      return payload.data.access;
    } catch {
      // Network failure: keep tokens so the user can retry when back online.
      return null;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

/* -------------------------------------------------------------------------- */
/* Request core                                                               */
/* -------------------------------------------------------------------------- */

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Skip the Authorization header (login, refresh, forgot-password). */
  skipAuth?: boolean;
  /** Internal flag — prevents infinite refresh loops. */
  _retried?: boolean;
}

async function parseEnvelope<T>(response: Response): Promise<ApiEnvelope<T> | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth = false, _retried = false, headers, ...rest } = options;
  const url = `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body === undefined || body instanceof FormData ? (body as BodyInit | undefined) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Network error. Check your connection and try again.", 0);
  }

  // Access token expired → refresh once (single-flight) and retry the request.
  if (response.status === 401 && !skipAuth && !_retried) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return request<T>(path, { ...options, _retried: true });
    }
  }

  const envelope = await parseEnvelope<T>(response);
  if (!response.ok || !envelope?.success) {
    const message =
      envelope?.message ||
      (response.status === 401
        ? "Your session has expired. Please sign in again."
        : `Request failed with status ${response.status}.`);
    throw new ApiError(message, response.status, envelope?.data ?? null);
  }
  return envelope.data;
}

export const api = {
  request,
  get<T>(path: string, options?: Omit<RequestOptions, "method">) {
    return request<T>(path, { ...options, method: "GET" });
  },
  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return request<T>(path, { ...options, method: "POST", body });
  },
  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return request<T>(path, { ...options, method: "PUT", body });
  },
  patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return request<T>(path, { ...options, method: "PATCH", body });
  },
  delete<T>(path: string, options?: Omit<RequestOptions, "method">) {
    return request<T>(path, { ...options, method: "DELETE" });
  },
};

export default api;
