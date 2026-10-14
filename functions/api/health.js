import { json } from '../_lib/http.js';

export function onRequestGet({ env }) {
  return json({ ok: true, app: 'k6r8.space', storageConfigured: Boolean(env.K6R8_STORE), storage: 'Cloudflare Workers KV' });
}
