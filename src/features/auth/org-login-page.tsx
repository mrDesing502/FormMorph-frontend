import { Link, Navigate, useSearchParams } from 'react-router';
import { GENERIC_MESSAGE } from '@/api/errors';
import { useSession } from '@/components/use-session';
import { sessions } from '@/lib/session';
import { DESTINATION_PARAM, HOME_PATH, safeDestination } from '@/routes/destination';
import { OrgLoginForm } from './org-login-form';

export function Component() {
  const session = useSession('org');
  const [params] = useSearchParams();

  // Cubre tanto a quien ya tenía sesión como a quien acaba de entrar.
  if (session.status === 'active') {
    const destination = safeDestination(params.get(DESTINATION_PARAM), 'org') ?? HOME_PATH.org;
    return <Navigate to={destination} replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl">Entrar</h1>
      <div className="rounded-card border bg-card p-4 md:p-6">
        <OrgLoginForm
          onToken={(token) => (sessions.start('org', token) ? undefined : GENERIC_MESSAGE)}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        ¿No tienes cuenta?{' '}
        <Link
          to="/solicitar"
          className="inline-flex min-h-11 items-center rounded-control font-semibold text-primary underline underline-offset-4"
        >
          Solicita acceso
        </Link>
      </p>
    </div>
  );
}
