// Minimal API client. Every call sends the stored token and turns error bodies
// ({ error: { code, message, details } }) into ApiError.
const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'se.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, { code = 'ERROR', message = 'Request failed', details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, body) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, { code: 'NETWORK', message: 'Cannot reach the server. Is the backend running?' });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('se:unauthorized'));
    throw new ApiError(res.status, data?.error);
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),

  /** Multipart upload (browser sets the Content-Type boundary itself). */
  async upload(path, formData) {
    let res;
    try {
      res = await fetch(BASE + path, { method: 'POST', headers: { Authorization: `Bearer ${tokenStore.get()}` }, body: formData });
    } catch {
      throw new ApiError(0, { code: 'NETWORK', message: 'Cannot reach the server. Is the backend running?' });
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) window.dispatchEvent(new Event('se:unauthorized'));
      throw new ApiError(res.status, data?.error);
    }
    return data;
  },

  /** Download a protected file and hand it to the browser. */
  async download(path, filename) {
    const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new ApiError(res.status, data?.error);
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
