import { errorResponse, json } from '../_lib/http.js';
import { getProjects, sortPublic } from '../_lib/projects.js';

export async function onRequestGet({ env }) {
  try {
    return json(sortPublic(await getProjects(env)));
  } catch (error) {
    return errorResponse(error, 'Nie udało się pobrać publicznych projektów.');
  }
}
