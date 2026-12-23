import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/empty-state';
import { MIN_GROUP } from '@/lib/stats';

/** Formulario anónimo con menos de `MIN_GROUP` respuestas (`suppressed`): no hay cifra que mostrar. */
export function SuppressedState({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      icon={Lock}
      title="Resultados protegidos"
      description={`Este formulario es anónimo. Los resultados aparecerán al llegar a ${MIN_GROUP} respuestas. Si usas filtros, prueba con un periodo más amplio.`}
      action={action}
    />
  );
}
