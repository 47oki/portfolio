import { errorResponse, json } from '../_lib/http.js';
import { imageKey } from '../_lib/projects.js';

export async function onRequestGet({ env, params }) {
  const key = imageKey(String(params.filename || ''));
  if (!key) return json({ error: 'Nie znaleziono obrazu.' }, 404);
  if (!env?.K6R8_STORE) return json({ error: 'Brak bindingu Workers KV o nazwie K6R8_STORE.' }, 503);
  try {
    const object = await env.K6R8_STORE.getWithMetadata(`upload:${key}`, { type: 'arrayBuffer' });
    if (!object?.value) return json({ error: 'Nie znaleziono obrazu.' }, 404);
    const headers = new Headers({
      'cache-control': 'public, max-age=3600, must-revalidate',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
    headers.set('content-type', object.metadata?.contentType || 'application/octet-stream');
    return new Response(object.value, { headers });
  } catch (error) {
    return errorResponse(error, 'Nie udało się pobrać obrazu.');
  }
}
