export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.existingId = extra.existingId || null;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

/**
 * Fetch wrapper for the LaunchPad API.
 * Always sends credentials, X-Requested-With: launchpad, and JSON Content-Type for bodies.
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers: customHeaders = {},
    skipUnauthorizedHandler = false,
  } = options;

  const headers = {
    'X-Requested-With': 'launchpad',
    ...customHeaders,
  };

  let serializedBody;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'include',
      headers,
      body: serializedBody,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Check your connection and try again.'
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const code = data?.error?.code || `HTTP_${response.status}`;
    let message = data?.error?.message || response.statusText || 'Request failed';

    if (response.status === 429 && !data?.error?.message) {
      message = 'Too many requests. Please wait a few minutes and try again.';
    } else if (response.status >= 500 && !data) {
      message =
        'Backend API server is not responding (500). Make sure `npm run dev` is running.';
    }

    if (response.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(response.status, code, message, {
      existingId: data?.error?.existingId,
    });
  }

  return data;
}
