import { ShieldCheck } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router';
import { GENERIC_MESSAGE } from '@/api/errors';
import { useSession } from '@/components/use-session';
import { sessions } from '@/lib/session';
import { DESTINATION_PARAM, HOME_PATH, safeDestination } from '@/routes/destination';
import { PlatformLoginForm } from './platform-login-form';

export function Component() {
  const session = useSession('platform');
  const [params] = useSearchParams();

  // Cubre tanto a quien ya tenía sesión como a quien acaba de entrar.
  if (session.status === 'active') {
    const destination =
      safeDestination(params.get(DESTINATION_PARAM), 'platform') ?? HOME_PATH.platform;
    return <Navigate to={destination} replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl">Entrar a la plataforma</h1>
      <p className="flex items-center gap-2 text-sm font-semibold text-data">
        <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
        Acceso solo para superadministración
      </p>
      <div className="rounded-card border border-t-4 border-t-data bg-card p-4 md:p-6">
        <PlatformLoginForm
          onToken={(token) => (sessions.start('platform', token) ? undefined : GENERIC_MESSAGE)}
        />
      </div>
    </div>
  );
}
