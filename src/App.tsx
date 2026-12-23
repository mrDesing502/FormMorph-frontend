import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createBrowserRouter, type DataRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { toast } from 'sonner';
import { ERROR_MESSAGES } from '@/api/errors';
import { createQueryClient } from '@/api/query-client';
import { Toaster } from '@/components/ui/toaster';
import { sessions } from '@/lib/session';
import { routes } from '@/routes/routes';
import { clearCacheOnSessionChange } from '@/routes/session-cache';

/** Las pruebas pasan su propio enrutador y cliente. */
export function App(props: { router?: DataRouter; queryClient?: QueryClient }) {
  const [router] = useState(() => props.router ?? createBrowserRouter(routes));
  const [queryClient] = useState(() => props.queryClient ?? createQueryClient());

  useEffect(() => clearCacheOnSessionChange(queryClient), [queryClient]);
  useEffect(
    () => sessions.onRevoke(() => toast.error(ERROR_MESSAGES.MEMBERSHIP_REVOKED)),
    [],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  );
}
