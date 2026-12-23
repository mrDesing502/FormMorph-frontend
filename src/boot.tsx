import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createQueryClient } from '@/api/query-client';
import { buttonVariants } from '@/components/ui/button-variants';
import { publicFormQuery } from '@/features/public-form/api';
import { publicSlug } from '@/lib/public-path';

export type Loaders = {
  app: (pathname: string) => Promise<ReactNode>;
  publicForm: (slug: string) => Promise<ReactNode>;
};

// Primera pantalla de las rutas más visitadas: se pide a la vez que la app, no después.
const FIRST_SCREENS: Record<string, () => Promise<unknown>> = {
  '/': () =>
    Promise.all([
      import('@/routes/public/layout'),
      import('@/features/landing/landing-page'),
    ]),
  '/login': () =>
    Promise.all([
      import('@/routes/public/layout'),
      import('@/features/auth/org-login-page'),
    ]),
};

// `import()` separados: el formulario público no descarga el panel ni el enrutador.
const LOADERS: Loaders = {
  app: async (pathname) => {
    // Es un adelanto: si falla, el enrutador lo vuelve a pedir y muestra el error.
    FIRST_SCREENS[pathname]?.().catch(() => {});
    const { App } = await import('@/App');
    return <App />;
  },
  publicForm: async (slug) => {
    // El formulario se pide mientras se descarga la pantalla que lo muestra.
    const queryClient = createQueryClient();
    void queryClient.prefetchQuery(publicFormQuery(slug));
    const { PublicFormApp } = await import('@/features/public-form/app');
    return <PublicFormApp slug={slug} queryClient={queryClient} />;
  },
};

function LoadError() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4 text-center">
      <p role="alert">No pudimos cargar la página. Revisa tu conexión.</p>
      <button type="button" className={buttonVariants()} onClick={() => window.location.reload()}>
        Recargar
      </button>
    </main>
  );
}

export async function boot(container: Element, pathname: string, loaders: Loaders = LOADERS) {
  const root = createRoot(container);
  const slug = publicSlug(pathname);
  root.render(
    <p role="status" className="p-4">
      Cargando…
    </p>,
  );
  try {
    const page = await (slug === null ? loaders.app(pathname) : loaders.publicForm(slug));
    root.render(<StrictMode>{page}</StrictMode>);
  } catch {
    root.render(<LoadError />);
  }
}
