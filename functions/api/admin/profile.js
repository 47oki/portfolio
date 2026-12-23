import { requireAdmin } from '../../_lib/auth.js';
import { errorResponse, httpError, json, originAllowed } from '../../_lib/http.js';
import { cleanProfile, deleteImage, getProfile, saveImage, saveProfile } from '../../_lib/projects.js';

export async function onRequestGet(context) {
  const denied = await requireAdmin(context);
  if (denied) return denied;
  try { return json(await getProfile(context.env)); }
  catch (error) { return errorResponse(error, 'Nie udało się pobrać profilu.'); }
}

export async function onRequestPut(context) {
  const { request, env } = context;
  if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
  const denied = await requireAdmin(context);
  if (denied) return denied;
  let newAvatar = '';
  try {
    const oldProfile = await getProfile(env);
    const form = await request.formData();
    const file = form.get('avatar');
    if (file && typeof file.arrayBuffer === 'function' && file.size > 0) newAvatar = await saveImage(env, file);
    const profile = cleanProfile(Object.fromEntries(form.entries()), oldProfile, newAvatar || null);
    await saveProfile(env, profile);
    if (newAvatar && oldProfile.avatar) await deleteImage(env, oldProfile.avatar).catch(() => {});
    return json(profile);
  } catch (error) {
    if (newAvatar) await deleteImage(env, newAvatar).catch(() => {});
    return errorResponse(error, 'Nie udało się zapisać profilu.');
  }
}
