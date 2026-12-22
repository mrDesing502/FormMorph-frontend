import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import type { SessionScope } from '@/api/endpoints';
import { AppShell } from '@/components/navigation/app-shell';
import type { NavItem } from '@/components/navigation/nav-items';
import { Alert } from '@/components/ui/alert';
import { useSession } from '@/components/use-session';
import { sessions } from '@/lib/session';
import { HOME_PATH, loginUrl } from '@/routes/destination';

/** Guarda de un ámbito más su estructura. Solo la sesión de ese ámbito la abre. */
export function SessionShell({
  scope,
  subtitle,
  items,
}: {
  scope: SessionScope;
  subtitle: string;
  items: NavItem[];
}) {
  const session = useSession(scope);
  const { pathname, search, hash } = useLocation();
  // Si había sesión y desaparece, fue un cierre voluntario: no se guarda el destino.
  const [hadSession] = useState(() => session.status !== 'none');
  const here = `${pathname}${search}${hash}`;

  if (session.status === 'none') {
    return <Navigate to={loginUrl(scope, hadSession ? undefined : here)} replace />;
  }

  const { claims } = session;
  return (
    <AppShell
      tone={scope}
      home={HOME_PATH[scope]}
      subtitle={subtitle}
      items={items}
      onLogout={() => sessions.clear(scope)}
      notice={
        <div aria-live="polite">
          {session.status === 'expired' && (
            <Alert tone="warning" title="Tu sesión venció" className="mb-4">
              <Link
                to={loginUrl(scope, here)}
                className="inline-flex min-h-11 items-center font-semibold underline"
              >
                Volver a entrar
              </Link>
            </Alert>
          )}
        </div>
      }
    >
      {/* Otra persona u organización: las pantallas empiezan de cero. */}
      <Outlet key={`${claims.sub}:${'orgId' in claims ? claims.orgId : ''}`} />
    </AppShell>
  );
}
