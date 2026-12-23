import { EyeOff, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

/** Un dato que existe pero no se publica. Nunca se sustituye por 0. */
export function HiddenValue() {
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <EyeOff aria-hidden="true" className="size-4 shrink-0" />
      Oculto por privacidad
    </span>
  );
}

/** Explica por qué falta un dato. */
export function PrivacyNote({
  children = 'En formularios anónimos no se muestran grupos de menos de 5 respuestas.',
}: {
  children?: ReactNode;
}) {
  return (
    <p className="flex gap-2 text-sm text-muted-foreground">
      <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
