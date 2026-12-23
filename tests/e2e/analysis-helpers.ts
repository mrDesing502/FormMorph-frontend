/** Preparación por la API de formularios publicados con respuestas conocidas. */
import { expect, type APIRequestContext } from '@playwright/test';
import type { Api } from './api';
import { API_URL } from './constants';
import { unique } from './fixtures';

export const DESKTOP = { width: 1280, height: 800 };
export const MOBILE = { width: 375, height: 740 };

export async function apiGet<T>(request: APIRequestContext, path: string, token: string): Promise<T> {
  const response = await request.get(`${API_URL}/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), `GET ${path} → ${response.status()}`).toBe(true);
  return (await response.json()) as T;
}

export const SURVEY = [
  { fieldKey: 'nombre', type: 'short_text', label: 'Tu nombre' },
  { fieldKey: 'recomienda', type: 'nps', label: 'Nos recomiendas' },
  { fieldKey: 'atencion', type: 'scale', label: 'Atención recibida', min: 1, max: 5 },
  { fieldKey: 'plan', type: 'single_choice', label: 'Plan elegido', options: ['Básico', 'Premium'] },
];

export const CONTACT = [
  { fieldKey: 'correo', type: 'email', label: 'Tu correo' },
  ...SURVEY,
  { fieldKey: 'dpi', type: 'short_text', label: 'Tu DPI', sensitive: true },
];

export interface Published {
  id: string;
  title: string;
  slug: string;
}

export interface Submission {
  answers: Record<string, unknown>;
  marketing?: boolean;
}

/** Crea, publica y responde un formulario. Los envíos van en paralelo, cada uno desde otra IP. */
export async function publishForm(
  api: Api,
  request: APIRequestContext,
  token: string,
  {
    fields,
    submissions = [],
    anonymous = false,
  }: { fields: object[]; submissions?: Submission[]; anonymous?: boolean },
): Promise<Published> {
  const title = `Encuesta ${unique()}`;
  const { id } = await api.post<{ id: string }>('/forms', { title, anonymous }, token);
  const draft = await request.put(`${API_URL}/v1/forms/${id}/draft`, {
    data: { fields, settings: { consentText: 'Acepto el uso de mis datos.' } },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(draft.ok(), `PUT draft → ${draft.status()}`).toBe(true);
  await api.post(`/forms/${id}/publish`, {}, token);
  const { slug } = await apiGet<{ slug: string }>(request, `/forms/${id}`, token);
  await Promise.all(
    submissions.map(({ answers, marketing = false }) =>
      api.post(`/public/forms/${slug}/responses`, {
        version: 1,
        answers,
        consent: { given: true, marketing },
      }),
    ),
  );
  return { id, title, slug };
}
