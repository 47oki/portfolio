import { httpError } from './http.js';
import { DEFAULT_PROJECTS } from './default-projects.js';

const PROJECTS_KEY = 'projects:v1';
const PROFILE_KEY = 'profile:v1';
const DEFAULT_PROFILE = { displayName: 'k6r8', username: 'k6r8', badge: 'CODE', bio: 'tworzę projekty, narzędzia i eksperymenty. sprawdzam pomysły w praktyce i uczę się przez budowanie.', status: 'building things', location: 'internet', focus: 'code / ideas / design', tags: ['code','design','experiments'], avatar: '' };
const STORE_BINDING_NAME = 'K6R8_STORE';

function storeFor(env) {
  const store = env?.[STORE_BINDING_NAME];
  if (!store) throw httpError('Brak bindingu Workers KV o nazwie K6R8_STORE. Skonfiguruj go w Cloudflare Pages.', 503);
  return store;
}

export async function getProfile(env) {
  const store = storeFor(env);
  const profile = await store.get(PROFILE_KEY, { type: 'json' });
  return profile && typeof profile === 'object' ? profile : { ...DEFAULT_PROFILE };
}

export async function saveProfile(env, profile) {
  const store = storeFor(env);
  await store.put(PROFILE_KEY, JSON.stringify(profile));
}

export function cleanProfile(input, oldProfile, avatar = null) {
  const username = text(input.username, 32).replace(/^@/, '').replace(/[^a-zA-Z0-9_.-]/g, '');
  const tags = parseTags(input.tags);
  return {
    displayName: text(input.displayName, 60) || 'k6r8',
    username: username || 'k6r8',
    badge: text(input.badge, 24) || 'CODE',
    bio: text(input.bio, 500),
    status: text(input.status, 60),
    location: text(input.location, 60),
    focus: text(input.focus, 80),
    tags: tags.slice(0, 10),
    avatar: avatar || validHttpUrl(input.avatarUrl) || oldProfile?.avatar || '',
    updatedAt: new Date().toISOString(),
  };
}

export async function getProjects(env) {
  const store = storeFor(env);
  const projects = await store.get(PROJECTS_KEY, { type: 'json' });
  if (Array.isArray(projects)) return projects;
  // Read-only fallback prevents the first public GET from consuming the per-key KV write limit.
  // The first admin edit/save writes the current list into KV; future deployments never overwrite it.
  return DEFAULT_PROJECTS.map((item) => ({ ...item }));
}

export async function storeProject(env, project) {
  const store = storeFor(env);
  const projects = await getProjects(env);
  const index = projects.findIndex((item) => item.id === project.id);
  if (index >= 0) projects[index] = project;
  else projects.push(project);
  await store.put(PROJECTS_KEY, JSON.stringify(projects));
}

export async function removeProject(env, id) {
  const store = storeFor(env);
  const projects = await getProjects(env);
  await store.put(PROJECTS_KEY, JSON.stringify(projects.filter((item) => item.id !== id)));
}

export function sortPublic(projects) {
  return projects.filter((project) => project.published)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export function text(value, max = 2000) {
  return String(value ?? '').trim().slice(0, max);
}

export function slugify(value) {
  return text(value, 120).toLowerCase().replace(/ø/g, 'o').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90)
    || `projekt-${Date.now()}`;
}

export function parseTags(value) {
  const values = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(values.map((tag) => text(tag, 30)).filter(Boolean))].slice(0, 8);
}

export function validHttpUrl(value) {
  const input = text(value, 500);
  if (!input) return '';
  try {
    const parsed = new URL(input);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function cleanProject(input, oldProject = null, coverImage = null) {
  const title = text(input.title, 100) || 'nowy projekt';
  const allowedThemes = ['blue'];
  const flag = (value) => value === 'true' || value === true || value === 'on';
  return {
    id: oldProject?.id || crypto.randomUUID(),
    slug: slugify(input.slug || title),
    title,
    category: text(input.category, 60) || 'projekt',
    summary: text(input.summary, 240),
    description: text(input.description, 5000),
    tags: parseTags(input.tags),
    status: text(input.status, 40) || 'w budowie',
    theme: allowedThemes.includes(input.theme) ? input.theme : 'blue',
    year: text(input.year, 12) || String(new Date().getFullYear()),
    url: validHttpUrl(input.url),
    github: validHttpUrl(input.github),
    featured: flag(input.featured),
    published: flag(input.published),
    coverImage: coverImage || validHttpUrl(input.imageUrl) || oldProject?.coverImage || '',
    createdAt: oldProject?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

export async function saveImage(env, file) {
  if (!file || typeof file.arrayBuffer !== 'function' || !file.size) return '';
  const store = storeFor(env);
  if (file.size > 5 * 1024 * 1024) throw httpError('Plik jest za duży. Maksymalny rozmiar to 5 MB.', 400);
  const type = String(file.type || '').toLowerCase();
  const extension = IMAGE_TYPES.get(type);
  if (!extension) throw httpError('Dozwolone formaty: JPG, PNG, WEBP i GIF.', 400);
  const key = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  await store.put(`upload:${key}`, await file.arrayBuffer(), {
    metadata: { contentType: type, originalName: text(file.name, 120) },
  });
  return `/uploads/${key}`;
}

export async function deleteImage(env, imagePath) {
  const store = env?.[STORE_BINDING_NAME];
  if (!store || typeof imagePath !== 'string' || !imagePath.startsWith('/uploads/')) return;
  const key = imagePath.slice('/uploads/'.length);
  if (!/^[0-9]+-[a-f0-9-]+\.(?:jpg|png|webp|gif)$/.test(key)) return;
  await store.delete(`upload:${key}`);
}

export function imageKey(filename) {
  return /^[0-9]+-[a-f0-9-]+\.(?:jpg|png|webp|gif)$/.test(filename) ? filename : null;
}
