import { Link, Outlet, useMatch } from 'react-router';
import { ThemeButton } from '@/components/navigation/theme-button';
import { cn } from '@/lib/cn';

const LINK_CLASS =
  'inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold hover:bg-muted';

export function Component() {
  // Quien responde un formulario no necesita los enlaces del equipo.
  const answering = useMatch('/f/:slug');
  // La portada usa dos columnas: necesita más ancho que los formularios.
  const home = useMatch('/');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-4 py-2">
        {answering ? (
          <span className="font-display text-lg font-semibold">FormMorph</span>
        ) : (
          <Link to="/" className="inline-flex min-h-11 items-center font-display text-lg font-semibold">
            FormMorph
          </Link>
        )}
        <div className="ml-auto flex items-center gap-1">
          {!answering && (
            <nav aria-label="Acceso" className="flex">
              <Link to="/solicitar" className={LINK_CLASS}>
                Solicitar acceso
              </Link>
              <Link to="/login" className={LINK_CLASS}>
                Entrar
              </Link>
            </nav>
          )}
          <ThemeButton />
        </div>
      </header>
      <main
        id="contenido"
        tabIndex={-1}
        className={cn(
          'mx-auto w-full min-w-0 flex-1 p-4 outline-none md:p-8',
          home ? 'max-w-6xl' : 'max-w-4xl',
        )}
      >
        <Outlet />
      </main>
    </div>
  );
}
