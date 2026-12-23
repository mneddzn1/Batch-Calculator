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

/** Calls our own API. Sends FormData as it is, and anything else as JSON. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline', 'No connection');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    // The host itself refuses very large uploads before our code runs.
    throw new ApiError(data?.code ?? (res.status === 413 ? 'fileBig' : 'generic'), data?.error ?? 'Request failed', data?.params);
  }
  return data as T;
}
