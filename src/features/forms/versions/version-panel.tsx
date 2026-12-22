import { Link2Off } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button-variants';
import { ComparePanel } from './compare-panel';
import type { Selection } from './selection';
import { VersionContent } from './version-content';

export function VersionPanel({
  formId,
  selection,
  latest,
}: {
  formId: string;
  selection: Selection;
  latest: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const { key, state } = useLocation();

  // En móvil el panel queda debajo del historial: desde ahí, se lleva el foco hasta él.
  useEffect(() => {
    if ((state as { focusPanel?: boolean } | null)?.focusPanel) ref.current?.focus();
  }, [key, state]);

  function content() {
    if (selection.kind === 'invalid') {
      return (
        <EmptyState
          icon={Link2Off}
          title="Esa dirección no es válida"
          description="Para comparar se necesitan dos números de versión distintos."
          action={
            <Link to={{ search: '' }} className={buttonVariants({ variant: 'secondary' })}>
              Ir a lo más reciente
            </Link>
          }
        />
      );
    }
    if (selection.kind === 'view') {
      return <VersionContent formId={formId} version={selection.version} />;
    }
    if (selection.kind === 'compare') {
      return <ComparePanel formId={formId} a={selection.a} b={selection.b} latest={latest} />;
    }
    return latest > 1 ? (
      <ComparePanel formId={formId} a={latest - 1} b={latest} latest={latest} />
    ) : (
      <VersionContent formId={formId} version={latest} />
    );
  }

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Detalle de la versión"
      className="flex min-w-0 scroll-mt-4 flex-col gap-4"
    >
      {content()}
    </section>
  );
}
