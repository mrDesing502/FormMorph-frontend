import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import type { SessionScope } from '@/api/endpoints';
import { AppShell } from '@/components/navigation/app-shell';
import type { NavItem } from '@/components/navigation/nav-items';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSession } from '@/components/use-session';
import { ReauthDialog } from '@/features/auth/reauth-dialog';
import { sessions } from '@/lib/session';
import { hasUnsavedChanges } from '@/lib/unsaved-changes';
import { HOME_PATH, loginUrl } from '@/routes/destination';
import { LogoutConfirm } from '@/routes/logout-confirm';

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
  // Tras cerrar el diálogo el aviso se queda, para que el foco pueda volver a su botón.
  const [dialog, setDialog] = useState<'first' | 'closed' | 'reopened'>('first');
  // Vale solo para este vencimiento.
  if (dialog !== 'first' && session.status !== 'expired') setDialog('first');
  const [leaving, setLeaving] = useState(false);
  // Si había sesión y desaparece, fue un cierre voluntario: no se guarda el destino.
  const [hadSession] = useState(() => session.status !== 'none');

  if (session.status === 'none') {
    return <Navigate to={loginUrl(scope, hadSession ? undefined : `${pathname}${search}${hash}`)} replace />;
  }

  const { claims } = session;
  const expired = session.status === 'expired';
  return (
    <>
      <AppShell
        tone={scope}
        home={HOME_PATH[scope]}
        subtitle={subtitle}
        items={items}
        onLogout={() => {
          if (hasUnsavedChanges()) setLeaving(true);
          else sessions.clear(scope);
        }}
        notice={
          <div aria-live="polite">
            {expired && dialog !== 'first' && (
              <Alert tone="warning" title="Tu sesión venció" className="mb-4">
                <Button variant="secondary" size="sm" onClick={() => setDialog('reopened')}>
                  Volver a entrar
                </Button>
              </Alert>
            )}
          </div>
        }
      >
        {/* Otra persona u organización: las pantallas empiezan de cero. */}
        <Outlet key={`${claims.sub}:${'orgId' in claims ? claims.orgId : ''}`} />
      </AppShell>
      <LogoutConfirm
        open={leaving}
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          sessions.clear(scope);
        }}
      />
      {/* Fuera de las pantallas: su envío no sube a ningún formulario de ellas. */}
      <ReauthDialog
        scope={scope}
        claims={claims}
        open={expired && dialog !== 'closed'}
        onDismiss={() => setDialog('closed')}
      />
    </>
  );
}
