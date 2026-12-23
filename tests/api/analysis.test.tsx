import { QueryClientProvider, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createQueryClient } from '@/api/query-client';
import { segmentKeys } from '@/api/query-keys';
import { previewSegmentOptions, segmentsListOptions, useCreateSegment } from '@/api/segments';
import { compareOptions, statsOptions } from '@/api/stats';
import type { Condition } from '@/lib/form-schema';
import { API } from './helpers';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const condition: Condition = { all: [{ fieldKey: 'edad', op: 'gt', value: 18 }] };
const stats = { total: 7, trend: [{ bucket: '2026-01-15', count: 7 }], fields: {} };
const segment = {
  id: 's1',
  formId: 'f1',
  name: 'Adultos',
  segment: condition,
  createdAt: '2026-01-15T00:00:00.000Z',
};

function setup<T>(hook: () => T) {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

describe('estadísticas', () => {
  it('manda los filtros y el segmento como JSON', async () => {
    let search = new URLSearchParams();
    server.use(
      http.get(`${API}/forms/f1/stats`, ({ request }) => {
        search = new URL(request.url).searchParams;
        return HttpResponse.json(stats);
      }),
    );
    const params = {
      version: 2,
      from: '2026-01-01T06:00:00.000Z',
      to: '2026-02-01T05:59:59.999Z',
      granularity: 'week',
      segment: condition,
    } as const;
    const { result } = setup(() => useQuery(statsOptions('f1', params)));
    await waitFor(() => expect(result.current.data).toEqual(stats));
    expect(Object.fromEntries(search)).toEqual({
      version: '2',
      from: params.from,
      to: params.to,
      granularity: 'week',
      segment: JSON.stringify(condition),
    });
  });

  it('compara versiones separadas por comas', async () => {
    const body = {
      fieldKey: 'edad',
      versions: [
        { version: 1, total: 0, stat: null, suppressed: true },
        { version: 2, total: 8, stat: { answeredRate: 1 } },
      ],
    };
    let versions: string | null = null;
    server.use(
      http.get(`${API}/forms/f1/stats/compare`, ({ request }) => {
        versions = new URL(request.url).searchParams.get('versions');
        return HttpResponse.json(body);
      }),
    );
    const { result } = setup(() => useQuery(compareOptions('f1', 'edad', [1, 2])));
    await waitFor(() => expect(result.current.data).toEqual(body));
    expect(versions).toBe('1,2');
    expect(compareOptions('f1', 'edad', []).enabled).toBe(false);
  });
});

describe('segmentos', () => {
  it('lista por formulario', async () => {
    let formId: string | null = null;
    server.use(
      http.get(`${API}/segments`, ({ request }) => {
        formId = new URL(request.url).searchParams.get('formId');
        return HttpResponse.json({ items: [segment], nextCursor: null });
      }),
    );
    const { result } = setup(() => useInfiniteQuery(segmentsListOptions('f1')));
    await waitFor(() => expect(result.current.data?.pages[0]?.items).toEqual([segment]));
    expect(formId).toBe('f1');
  });

  it('la vista previa es un POST leído como consulta', async () => {
    let body: unknown;
    server.use(
      http.post(`${API}/forms/f1/segments/preview`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ count: 7, stats });
      }),
    );
    const { result } = setup(() => useQuery(previewSegmentOptions('f1', condition)));
    await waitFor(() => expect(result.current.data).toEqual({ count: 7, stats }));
    expect(body).toEqual({ segment: condition });
  });

  it('crear invalida las listas', async () => {
    let body: unknown;
    server.use(
      http.post(`${API}/segments`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(segment, { status: 201 });
      }),
    );
    const { result, client } = setup(() => useCreateSegment());
    client.setQueryData(segmentKeys.list(), { pages: [], pageParams: [] });
    client.setQueryData(segmentKeys.list('f1'), { pages: [], pageParams: [] });
    const input = { formId: 'f1', name: 'Adultos', segment: condition };
    await expect(result.current.mutateAsync(input)).resolves.toEqual(segment);
    expect(body).toEqual(input);
    expect(client.getQueryState(segmentKeys.list())?.isInvalidated).toBe(true);
    expect(client.getQueryState(segmentKeys.list('f1'))?.isInvalidated).toBe(true);
  });
});
