import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Can } from '@/components/can';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button-variants';
import type { Capability } from '@/lib/permissions';

export function RequireCapability({
  capability,
  children,
}: {
  capability: Capability;
  children: ReactNode;
}) {
  return (
    <Can
      capability={capability}
      fallback={
        <EmptyState
          titleAs="h1"
          icon={Lock}
          title="No tienes permiso"
          description="Tu rol no incluye esta sección. Pídele acceso a quien administra tu organización."
          action={
            <Link to="/app" className={buttonVariants({ variant: 'secondary' })}>
              Ir al inicio
            </Link>
          }
        />
      }
    >
      {children}
    </Can>
  );
}
