import { QueryClientProvider, useQuery, type QueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createQueryClient } from '@/api/query-client';
import { publicFormQuery } from './api';
import { FinalScreen, loadKind } from './final-screen';
import { Flow } from './flow';
import { PublicFormLoading } from './load-states';

// El diálogo del tema pesa: se descarga después del formulario.
const ThemeButton = lazy(async () => {
  const module = await import('@/components/navigation/theme-button');
  return { default: module.ThemeButton };
});

function Content({ slug }: { slug: string }) {
  const { data, error, isFetching, refetch } = useQuery(publicFormQuery(slug));

  useEffect(() => {
    if (data) document.title = `${data.title} · FormMorph`;
  }, [data]);

  if (data) return <Flow slug={slug} form={data} />;
  if (error) {
    return (
      <FinalScreen
        kind={loadKind(error)}
        error={error}
        retrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }
  return <PublicFormLoading />;
}

/** Entrada de `/f/:slug`: sin enrutador ni panel. */
export function PublicFormApp(props: { slug: string; queryClient?: QueryClient }) {
  const [queryClient] = useState(() => props.queryClient ?? createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center gap-2 border-b bg-card px-4 py-2">
          <span className="font-display text-lg font-semibold">FormMorph</span>
          <div className="ml-auto size-11">
            <Suspense>
              <ThemeButton />
            </Suspense>
          </div>
        </header>
        <main
          id="contenido"
          className="mx-auto flex w-full max-w-2xl min-w-0 flex-1 flex-col overflow-x-clip px-4 pt-4"
        >
          <Content slug={props.slug} />
        </main>
      </div>
    </QueryClientProvider>
  );
}
