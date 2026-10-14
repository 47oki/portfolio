import { createSessionToken, passwordMatches, SESSION_TTL_SECONDS } from '../_lib/auth.js';
import { errorResponse, httpError, json, originAllowed, sessionCookie } from '../_lib/http.js';

const WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 7;
// Best-effort per-isolate throttle. The original Express app also used in-memory rate limiting.
const loginAttempts = new Map();

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
    if (!env?.K6R8_STORE) throw httpError('Brak bindingu Workers KV o nazwie K6R8_STORE.', 503);
    if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD === 'zmien-to-na-wlasne-mocne-haslo') {
      throw httpError('Ustaw sekret ADMIN_PASSWORD w Cloudflare Pages.', 503);
    }
    if (!env.SESSION_SECRET || env.SESSION_SECRET === 'zmien-to-na-losowy-sekret-minimum-32-znaki' || env.SESSION_SECRET.length < 32) {
      throw httpError('Ustaw sekret SESSION_SECRET (minimum 32 znaki) w Cloudflare Pages.', 503);
    }

    let body;
    try { body = await request.json(); } catch { throw httpError('Nieprawidłowe żądanie logowania.', 400); }
    const candidate = String(body?.password || '').slice(0, 512);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const now = Date.now();
    let attempt = loginAttempts.get(ip);
    if (!attempt || now - attempt.windowStartedAt > WINDOW_MS) {
      attempt = { count: 0, windowStartedAt: now, blockedUntil: 0 };
      loginAttempts.set(ip, attempt);
    }
    if (attempt.blockedUntil > now) {
      return json({ error: 'Za dużo prób logowania. Spróbuj ponownie za kilka minut.' }, 429, { 'retry-after': String(Math.ceil((attempt.blockedUntil - now) / 1000)) });
    }

    const matches = await passwordMatches(candidate, env.ADMIN_PASSWORD);
    if (!matches) {
      attempt.count += 1;
      if (attempt.count >= MAX_ATTEMPTS) attempt.blockedUntil = now + LOCK_MS;
      loginAttempts.set(ip, attempt);
      return json({ error: 'Nieprawidłowe hasło.' }, 401);
    }

    loginAttempts.delete(ip);
    const token = await createSessionToken(env.SESSION_SECRET);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, request, SESSION_TTL_SECONDS) });
  } catch (error) {
    return errorResponse(error, 'Błąd logowania administratora.');
  }
}
