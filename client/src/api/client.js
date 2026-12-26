export class ApiError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    });
  } catch {
    throw new ApiError('OFFLINE');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.error?.code ?? 'SERVER_ERROR', data?.error?.details);
  return data;
}
