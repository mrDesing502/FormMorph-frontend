import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ErrorState } from '@/components/error-state';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { submitErrorMessage } from '@/lib/form-errors';
import type { Role } from '@/lib/session';
import { InviteForm } from './invite-form';
import { inviteSchema, type Invite } from './invite-schema';
import { finalState, InviteEnd } from './invite-states';

/** Resume `lib/permissions.ts` en una frase. */
const ROLES: Record<Role, { name: string; can: string }> = {
  owner: {
    name: 'Propietario',
    can: 'Puedes hacer todo, incluso administrar miembros, API keys y ajustes.',
  },
  editor: {
    name: 'Editor',
    can: 'Puedes crear y publicar formularios, revisar respuestas y exportar contactos.',
  },
  viewer: {
    name: 'Solo lectura',
    can: 'Puedes ver formularios, respuestas y análisis, sin cambiar nada.',
  },
};

const DATE = new Intl.DateTimeFormat('es-GT', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Guatemala',
});

function InviteHeader({ orgName, role, expiresAt }: Invite) {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl break-words">Únete a {orgName}</h1>
      <dl className="flex flex-col gap-3 rounded-card border bg-card p-4">
        <div>
          <dt className="text-sm text-muted-foreground">Tu rol</dt>
          <dd>
            <p className="font-semibold">{ROLES[role].name}</p>
            <p className="text-sm">{ROLES[role].can}</p>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">La invitación vence</dt>
          <dd>{DATE.format(new Date(expiresAt))} (hora de Guatemala)</dd>
        </div>
      </dl>
    </div>
  );
}

function InviteScreen({ token }: { token: string }) {
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['invite', token],
    queryFn: ({ signal }) =>
      apiRequest(endpoints.getInvite, { params: { token }, signal, schema: inviteSchema }),
    // El token no se conserva en caché al salir de la pantalla.
    gcTime: 0,
    // Volver a pedirla tras aceptarla daría «no es válida» sobre la pantalla de éxito.
    staleTime: Infinity,
  });

  const final = finalState(error);
  if (final) return <InviteEnd {...final} />;

  if (data) {
    return <InviteForm token={token} orgName={data.orgName} header={<InviteHeader {...data} />} />;
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="sr-only">Invitación</h1>
      {error ? (
        <ErrorState
          title="No pudimos abrir la invitación"
          description={submitErrorMessage(error)}
          action={{ onClick: () => void refetch(), loading: isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando invitación…">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-32 rounded-card" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </SkeletonGroup>
      )}
    </div>
  );
}

export function Component() {
  const { token = '' } = useParams();
  return <InviteScreen key={token} token={token} />;
}
