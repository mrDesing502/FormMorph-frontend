import { Link } from 'react-router';
import { ThemeToggle } from '@/components/theme-toggle';
import { ActionsDemo } from '@/routes/dev/actions-demo';
import { ChartsDemo } from '@/routes/dev/charts-demo';
import { DataDemo } from '@/routes/dev/data-demo';
import { FieldsDemo } from '@/routes/dev/fields-demo';
import { OverlaysDemo } from '@/routes/dev/overlays-demo';

export default function Gallery() {
  return (
    <main id="contenido" tabIndex={-1} className="mx-auto flex max-w-4xl min-w-0 flex-col gap-12 p-4 md:p-8">
      <header className="flex flex-col items-start gap-4">
        <h1 className="text-2xl">Componentes</h1>
        <Link to="/dev/sesion" className="inline-flex min-h-11 items-center font-semibold underline">
          Sesión de prueba
        </Link>
        <ThemeToggle />
      </header>
      <ActionsDemo />
      <FieldsDemo />
      <OverlaysDemo />
      <DataDemo />
      <ChartsDemo />
    </main>
  );
}
