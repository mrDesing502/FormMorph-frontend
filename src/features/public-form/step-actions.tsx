import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Barra al alcance del pulgar; `children` es la acción principal. */
export function StepActions({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 mt-auto flex gap-3 bg-background pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-between">
      {onBack && (
        <Button variant="secondary" size="lg" onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-5" />
          Atrás
        </Button>
      )}
      <div className="flex flex-1 flex-col sm:ml-auto sm:flex-none sm:min-w-48">{children}</div>
    </div>
  );
}
