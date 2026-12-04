// The only file that calls fetch(). Every service goes through here.

// All failures are thrown as ApiError, mirroring the backend's error shape
// { error: { code, message, details } }.
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Called when any request (other than the auth endpoints) returns 401,
// meaning the session has expired. Set once in main.jsx.
let unauthorizedHandler = null;
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

async function request(method, path, { body, formData } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin', // sends the httpOnly session cookie
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: formData ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON body, for example a proxy error page.
  }

  if (!response.ok) {
    const error = payload?.error;
    if (response.status === 401 && unauthorizedHandler && !path.startsWith('/auth/')) {
      unauthorizedHandler();
    }
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ??
        (response.status >= 500
          ? 'The server is unavailable. Please try again shortly.'
          : `Request failed (${response.status}).`),
      error?.details
    );
  }
  return payload;
}

export const apiClient = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, { body }),
  upload: (path, formData) => request('POST', path, { formData }),
};

// Builds "?a=1&b=2" from an object, skipping empty values.
export function queryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
