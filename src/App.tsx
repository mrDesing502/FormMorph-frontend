import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createBrowserRouter, type DataRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createQueryClient } from '@/api/query-client';
import { Toaster } from '@/components/ui/toaster';
import { routes } from '@/routes/routes';
import { clearCacheOnSessionChange } from '@/routes/session-cache';

/** Las pruebas pasan su propio enrutador y cliente. */
export function App(props: { router?: DataRouter; queryClient?: QueryClient }) {
  const [router] = useState(() => props.router ?? createBrowserRouter(routes));
  const [queryClient] = useState(() => props.queryClient ?? createQueryClient());

  useEffect(() => clearCacheOnSessionChange(queryClient), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  );
}
