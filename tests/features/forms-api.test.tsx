import { QueryClientProvider, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createQueryClient } from '@/api/query-client';
import {
  formKeys,
  formOptions,
  formsListOptions,
  formSummarySchema,
  useArchiveForm,
  useCreateForm,
  usePublishForm,
  useSaveDraft,
  useUpdateForm,
  versionOptions,
  versionsOptions,
  versionSummarySchema,
} from '@/features/forms/api';
import { templatesListOptions, useCloneTemplate } from '@/features/templates/api';
import { API } from '../api/helpers';
import { allTypesDraft, makeForm, makeTemplate, makeVersion } from './forms.fixtures';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const form = makeForm();
const summary = formSummarySchema.parse(form); // sin el borrador

function setup<T>(hook: () => T) {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

/** Deja en caché una lista para comprobar que la mutación la marca como vieja. */
function seedList(client: ReturnType<typeof createQueryClient>) {
  client.setQueryData(formKeys.list(), { pages: [], pageParams: [] });
  return () => client.getQueryState(formKeys.list())?.isInvalidated;
}

describe('consultas', () => {
  it('lista por cursor, sin el borrador', async () => {
    server.use(
      http.get(`${API}/forms`, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.has('cursor')
            ? { items: [], nextCursor: null }
            : { items: [summary], nextCursor: 'c1' },
        ),
      ),
    );
    const { result } = setup(() => useInfiniteQuery(formsListOptions()));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    expect(result.current.data?.pages[0]?.items).toEqual([summary]);
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });

  it('detalle, versiones y versión inmutable', async () => {
    const version = makeVersion();
    const versionSummary = versionSummarySchema.parse(version);
    server.use(
      http.get(`${API}/forms/${form.id}`, () => HttpResponse.json(form)),
      http.get(`${API}/forms/${form.id}/versions`, () =>
        HttpResponse.json({ items: [versionSummary], nextCursor: null }),
      ),
      http.get(`${API}/forms/${form.id}/versions/1`, () => HttpResponse.json(version)),
    );
    const { result } = setup(() => ({
      detail: useQuery(formOptions(form.id)),
      versions: useInfiniteQuery(versionsOptions(form.id)),
      version: useQuery(versionOptions(form.id, 1)),
    }));
    await waitFor(() => expect(result.current.version.data).toEqual(version));
    await waitFor(() => expect(result.current.detail.data).toEqual(form));
    await waitFor(() => expect(result.current.versions.data?.pages[0]?.items).toHaveLength(1));
    expect(versionOptions(form.id, 1).staleTime).toBe(Infinity);
  });

  it('plantillas con filtro de industria', async () => {
    let industry: string | null = null;
    server.use(
      http.get(`${API}/templates`, ({ request }) => {
        industry = new URL(request.url).searchParams.get('industry');
        return HttpResponse.json({ items: [makeTemplate()], nextCursor: null });
      }),
    );
    const { result } = setup(() => useInfiniteQuery(templatesListOptions('Salud')));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(industry).toBe('Salud');
  });
});

describe('mutaciones', () => {
  it('crear guarda el detalle e invalida la lista', async () => {
    let body: unknown;
    server.use(
      http.post(`${API}/forms`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(form, { status: 201 });
      }),
    );
    const { result, client } = setup(() => useCreateForm());
    const stale = seedList(client);
    await result.current.mutateAsync({ title: 'Encuesta' });
    expect(body).toEqual({ title: 'Encuesta' });
    expect(client.getQueryData(formKeys.detail(form.id))).toEqual(form);
    expect(stale()).toBe(true);
  });

  it('guardar borrador envía solo fields y settings, y en orden', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.put(`${API}/forms/${form.id}/draft`, async ({ request }) => {
        const body = (await request.json()) as { settings: { consentText?: string } };
        bodies.push(body);
        return HttpResponse.json({ ...form, draft: body, title: `v${bodies.length}` });
      }),
    );
    const { result, client } = setup(() => useSaveDraft(form.id));
    const stale = seedList(client);
    const first = allTypesDraft();
    const second = { ...first, settings: { consentText: 'Otro' } };
    // Campos de más no deben viajar: el backend es estricto.
    const extra = { ...first, title: 'no va' };
    await Promise.all([result.current.mutateAsync(extra), result.current.mutateAsync(second)]);
    expect(bodies).toEqual([first, second]);
    expect(client.getQueryData(formKeys.detail(form.id))).toMatchObject({ title: 'v2' });
    expect(stale()).toBe(true);
  });

  it('actualizar y archivar reemplazan el detalle', async () => {
    server.use(
      http.patch(`${API}/forms/${form.id}`, () => HttpResponse.json({ ...form, title: 'Nuevo' })),
      http.post(`${API}/forms/${form.id}/archive`, () =>
        HttpResponse.json({ ...form, status: 'archived' }),
      ),
    );
    const { result, client } = setup(() => ({
      update: useUpdateForm(form.id),
      archive: useArchiveForm(form.id),
    }));
    await result.current.update.mutateAsync({ title: 'Nuevo' });
    expect(client.getQueryData(formKeys.detail(form.id))).toMatchObject({ title: 'Nuevo' });
    await result.current.archive.mutateAsync();
    expect(client.getQueryData(formKeys.detail(form.id))).toMatchObject({ status: 'archived' });
  });

  it('publicar invalida detalle, lista y versiones', async () => {
    server.use(
      http.post(`${API}/forms/${form.id}/publish`, () =>
        HttpResponse.json({ version: 2 }, { status: 201 }),
      ),
    );
    const { result, client } = setup(() => usePublishForm(form.id));
    const stale = seedList(client);
    client.setQueryData(formKeys.detail(form.id), form);
    client.setQueryData(formKeys.versions(form.id), { pages: [], pageParams: [] });
    await expect(result.current.mutateAsync()).resolves.toEqual({ version: 2 });
    expect(client.getQueryState(formKeys.detail(form.id))?.isInvalidated).toBe(true);
    expect(client.getQueryState(formKeys.versions(form.id))?.isInvalidated).toBe(true);
    expect(stale()).toBe(true);
  });

  it('un VERSION_CONFLICT vuelve a pedir el formulario', async () => {
    server.use(
      http.patch(`${API}/forms/${form.id}`, () =>
        HttpResponse.json({ error: { code: 'VERSION_CONFLICT', message: 'x' } }, { status: 409 }),
      ),
    );
    const { result, client } = setup(() => useUpdateForm(form.id));
    client.setQueryData(formKeys.detail(form.id), form);
    await expect(result.current.mutateAsync({ anonymous: true })).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    expect(client.getQueryState(formKeys.detail(form.id))?.isInvalidated).toBe(true);
  });

  it('clonar invalida la lista de formularios', async () => {
    server.use(
      http.post(`${API}/templates/t1/clone`, () => HttpResponse.json(form, { status: 201 })),
    );
    const { result, client } = setup(() => useCloneTemplate());
    const stale = seedList(client);
    await expect(result.current.mutateAsync('t1')).resolves.toMatchObject({ id: form.id });
    expect(stale()).toBe(true);
  });
});
