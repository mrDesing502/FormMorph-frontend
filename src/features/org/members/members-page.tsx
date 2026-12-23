import { useInfiniteQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { useSession } from '@/components/use-session';
import { membersListOptions } from './api';
import { InviteDialog } from './invite-dialog';
import { MemberList } from './member-list';
import type { Removed } from './remove-member';
import { ROLES } from './roles';

function RoleGuide() {
  return (
    <section aria-label="Qué puede hacer cada rol" className="rounded-card bg-muted p-4">
      <dl className="flex flex-col gap-2 text-sm">
        {Object.entries(ROLES).map(([role, { label, description }]) => (
          <div key={role}>
            <dt className="font-semibold">{label}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Component() {
  const canManage = useCan()('members.manage');
  const session = useSession('org');
  const selfId = session.status === 'none' ? undefined : session.claims.sub;
  const query = useInfiniteQuery(membersListOptions());
  const members = query.data?.pages.flatMap((page) => page.items);
  const [removed, setRemoved] = useState<Removed>();

  // El foco pasa al aviso cuando la fila (y su botón) ya no están.
  const notice = useRef<HTMLDivElement>(null);
  const announced = useRef<Removed>(undefined);
  useEffect(() => {
    if (!removed || announced.current === removed) return;
    if (members?.some((member) => member.userId === removed.userId)) return;
    announced.current = removed;
    notice.current?.focus();
  }, [removed, members]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Miembros</h1>
        {canManage && <InviteDialog />}
      </div>
      {!canManage && (
        <p className="text-muted-foreground">
          Solo una persona propietaria puede invitar o quitar personas.
        </p>
      )}
      <RoleGuide />
      {removed && (
        <div ref={notice} tabIndex={-1}>
          <Alert tone="success">{removed.message}</Alert>
        </div>
      )}
      {!members ? (
        query.isError ? (
          <ErrorState
            title="No pudimos cargar los miembros"
            description={errorMessage(query.error)}
            action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
          />
        ) : (
          <SkeletonGroup label="Cargando miembros…">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-28 rounded-card" />
            ))}
          </SkeletonGroup>
        )
      ) : members.length === 0 && !query.hasNextPage ? (
        <EmptyState
          icon={Users}
          title="Todavía no hay miembros"
          description="Aquí verás a las personas de tu organización."
        />
      ) : (
        <>
          {query.isRefetchError && !query.isFetchNextPageError && (
            <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
          )}
          <MemberList
            members={members}
            selfId={selfId}
            canManage={canManage}
            onRemoved={setRemoved}
          />
          <p role="status" className="sr-only">
            {members.length === 1 ? '1 persona cargada' : `${members.length} personas cargadas`}
          </p>
          {query.isFetchNextPageError && (
            <Alert tone="error">No pudimos cargar más. {errorMessage(query.error)}</Alert>
          )}
          {query.hasNextPage && (
            <Button
              variant="secondary"
              className="self-center"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Cargar más
            </Button>
          )}
        </>
      )}
    </div>
  );
}
