import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { buttonVariants } from '@/components/ui/button-variants';
import { publicSlug } from '@/lib/public-path';

export type Loaders = {
  app: () => Promise<ReactNode>;
  publicForm: (slug: string) => Promise<ReactNode>;
};

// `import()` separados: el formulario público no descarga el panel ni el enrutador.
const LOADERS: Loaders = {
  app: async () => {
    const { App } = await import('@/App');
    return <App />;
  },
  publicForm: async (slug) => {
    const { PublicFormApp } = await import('@/features/public-form/app');
    return <PublicFormApp slug={slug} />;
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
    const page = await (slug === null ? loaders.app() : loaders.publicForm(slug));
    root.render(<StrictMode>{page}</StrictMode>);
  } catch {
    root.render(<LoadError />);
  }
}
