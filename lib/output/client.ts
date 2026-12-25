/** A failed request. The code says why, so the page can explain it in the reader's language. */
export class ApiError extends Error {
  code: string;
  params?: Record<string, string | number>;
  constructor(code: string, message: string, params?: Record<string, string | number>) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

/** Calls our own API with JSON. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline', 'No connection');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    throw new ApiError(data?.code ?? (res.status === 429 ? 'slowDown' : 'generic'), data?.error ?? 'Request failed', data?.params);
  }
  return data as T;
}
