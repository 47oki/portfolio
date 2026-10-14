export function json(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-frame-options': 'DENY',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(error, context = 'Żądanie nie powiodło się.') {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) {
    console.error(`[k6r8 Pages Function] ${context}`, error?.stack || error?.message || 'unknown error');
    return json({ error: status === 503 ? (error?.message || 'Usługa nie jest skonfigurowana.') : 'Wystąpił błąd serwera. Sprawdź logi funkcji w Cloudflare.' }, status);
  }
  return json({ error: error?.message || context }, status);
}

export function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function originAllowed(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function cookieValue(request, name) {
  const cookie = request.headers.get('cookie') || '';
  const prefix = `${name}=`;
  const pair = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : '';
}

export function sessionCookie(token, request, maxAgeSeconds = 43200) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `k6r8_admin=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Strict${secure}`;
}
