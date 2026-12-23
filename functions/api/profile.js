import { errorResponse, json } from '../_lib/http.js';
import { getProfile } from '../_lib/projects.js';

export async function onRequestGet({ env }) {
  try {
    return json(await getProfile(env));
  } catch (error) {
    return errorResponse(error, 'Nie udało się pobrać profilu.');
  }
}
