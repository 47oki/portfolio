import { cookieValue, httpError } from './http.js';

const SESSION_TTL_SECONDS = 12 * 60 * 60;
const encoder = new TextEncoder();

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function signingKey(secret, usages = ['sign', 'verify']) {
  if (!secret || String(secret).length < 32) throw httpError('Brak konfiguracji SESSION_SECRET (wymagane co najmniej 32 znaki).', 503);
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usages);
}

export async function createSessionToken(secret) {
  const payload = base64url(encoder.encode(JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    nonce: crypto.randomUUID(),
  })));
  const key = await signingKey(secret, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return `${payload}.${base64url(signature)}`;
}

export async function hasValidSession(request, env) {
  if (!env?.SESSION_SECRET || !env?.ADMIN_PASSWORD) return false;
  const token = cookieValue(request, 'k6r8_admin');
  const parts = token.split('.');
  if (!token || parts.length !== 2) return false;
  try {
    const key = await signingKey(env.SESSION_SECRET, ['verify']);
    const signature = fromBase64url(parts[1]);
    const valid = await crypto.subtle.verify('HMAC', key, signature, encoder.encode(parts[0]));
    if (!valid) return false;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64url(parts[0])));
    return Number.isFinite(payload.exp) && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function requireAdmin(context) {
  if (await hasValidSession(context.request, context.env)) return null;
  return new Response(JSON.stringify({ error: 'Sesja wygasła. Zaloguj się ponownie.' }), {
    status: 401,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function passwordMatches(candidate, expected) {
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(candidate))),
    crypto.subtle.digest('SHA-256', encoder.encode(String(expected))),
  ]);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

export { SESSION_TTL_SECONDS };
