// Centralized HTTP client: every request goes through apiRequest().
// - Sends/parses JSON
// - Attaches the officer JWT when auth: true
// - Turns the server's { error: { code, message, details } } into an ApiError
// - On 401 for an authenticated call, clears the token and notifies the app (auto logout)

const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'dcp_token';

export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export async function apiRequest(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Is the API running?');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const err = data?.error || {};
    if (response.status === 401 && auth) {
      tokenStore.clear();
      unauthorizedHandler?.();
    }
    throw new ApiError(
      response.status,
      err.code || 'HTTP_ERROR',
      err.message || `Request failed (${response.status})`,
      err.details || []
    );
  }

  return data;
}
