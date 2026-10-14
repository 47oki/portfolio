import { requireAdmin } from '../../_lib/auth.js';
import { errorResponse, httpError, json, originAllowed } from '../../_lib/http.js';
import { cleanProject, deleteImage, getProjects, saveImage, storeProject } from '../../_lib/projects.js';

export async function onRequestGet(context) {
  const denied = await requireAdmin(context);
  if (denied) return denied;
  try {
    const projects = await getProjects(context.env);
    return json(projects.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))));
  } catch (error) {
    return errorResponse(error, 'Nie udało się pobrać projektów w panelu.');
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!originAllowed(request)) return json({ error: 'Żądanie z nieznanego źródła.' }, 403);
  const denied = await requireAdmin(context);
  if (denied) return denied;
  let coverImage = '';
  try {
    const form = await request.formData();
    const file = form.get('image');
    if (file && typeof file.arrayBuffer === 'function' && file.size > 0) coverImage = await saveImage(env, file);
    const projects = await getProjects(env);
    const project = cleanProject(Object.fromEntries(form.entries()), null, coverImage);
    if (projects.some((item) => item.slug === project.slug)) project.slug = `${project.slug}-${Date.now().toString().slice(-5)}`;
    await storeProject(env, project);
    return json(project, 201);
  } catch (error) {
    if (coverImage) await deleteImage(env, coverImage).catch(() => {});
    return errorResponse(error, 'Nie udało się utworzyć projektu.');
  }
}
