import { requireAdmin } from '../../../_lib/auth.js';
import { errorResponse, json, originAllowed, httpError } from '../../../_lib/http.js';
import { cleanProject, deleteImage, getProjects, removeProject, saveImage, storeProject } from '../../../_lib/projects.js';

export async function onRequestPut(context) {
  const { request, env, params } = context;
  if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
  const denied = await requireAdmin(context);
  if (denied) return denied;
  let newImage = '';
  try {
    const id = String(params.id || '');
    const projects = await getProjects(env);
    const index = projects.findIndex((item) => item.id === id);
    if (index < 0) throw httpError('Nie znaleziono projektu.', 404);
    const oldProject = projects[index];
    const form = await request.formData();
    const file = form.get('image');
    if (file && typeof file.arrayBuffer === 'function' && file.size > 0) newImage = await saveImage(env, file);
    const updated = cleanProject(Object.fromEntries(form.entries()), oldProject, newImage || null);
    if (projects.some((item) => item.id !== oldProject.id && item.slug === updated.slug)) updated.slug = `${updated.slug}-${Date.now().toString().slice(-5)}`;
    await storeProject(env, updated);
    if (newImage && oldProject.coverImage) await deleteImage(env, oldProject.coverImage).catch((error) => console.error('Nie udało się usunąć poprzedniego obrazu z KV.', error));
    return json(updated);
  } catch (error) {
    if (newImage) await deleteImage(env, newImage).catch(() => {});
    return errorResponse(error, 'Nie udało się zaktualizować projektu.');
  }
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
  const denied = await requireAdmin(context);
  if (denied) return denied;
  try {
    const id = String(params.id || '');
    const projects = await getProjects(env);
    const found = projects.find((item) => item.id === id);
    if (!found) throw httpError('Nie znaleziono projektu.', 404);
    await removeProject(env, id);
    if (found.coverImage) await deleteImage(env, found.coverImage).catch((error) => console.error('Nie udało się usunąć obrazu z KV.', error));
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Nie udało się usunąć projektu.');
  }
}
