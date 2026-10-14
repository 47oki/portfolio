import { json, originAllowed, sessionCookie } from '../_lib/http.js';

export function onRequestPost({ request }) {
  if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', request, 0) });
}
