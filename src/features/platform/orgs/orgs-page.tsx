import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert, type AlertTone } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useWide } from '@/components/use-wide';
import { applyOrg, errorCode, orgsListOptions, refreshOrgs, type Org } from './api';
import { LimitsDialog } from './limits-dialog';
import { OrgDetail, type DialogKind } from './org-detail';
import { OrgList, rowId } from './org-list';
import { OwnerLinkDialog, type LinkFailure } from './owner-link-dialog';
import { RejectDialog } from './reject-dialog';
import { EMPTY, FILTERS, parseStatus } from './status';

type Notice = { tone: AlertTone; text: string };

const STALE: Notice = {
  tone: 'error',
  text: 'Alguien cambió el estado de esta organización antes que tú. Actualizamos la lista.',
};
const GONE: Notice = { tone: 'error', text: 'Esa organización ya no existe. Actualizamos la lista.' };

const FAILURES: Record<LinkFailure, Notice> = {
  stale: STALE,
  gone: GONE,
  owner: {
    tone: 'info',
    text: 'Esta organización ya tiene una persona propietaria: su link ya se usó y no se puede crear otro. Desde su panel, ella invita a las demás personas.',
  },
  'unknown-approval': {
    tone: 'warning',
    text: 'No sabemos si se aprobó. Actualizamos la lista: si ya aparece en «Activas», abre su ficha y usa «Crear link nuevo».',
  },
};

export function Component() {
  const [params] = useSearchParams();
  const status = parseStatus(params.get('estado'));
  // Cada filtro empieza sin ficha, avisos ni diálogos.
  return <Organizations key={status ?? 'all'} status={status} />;
}

function Organizations({ status }: { status: ReturnType<typeof parseStatus> }) {
  const client = useQueryClient();
  const wide = useWide();
  const query = useInfiniteQuery(orgsListOptions(status));
  const orgs = query.data?.pages.flatMap((page) => page.items);
  // La copia sostiene la ficha cuando la organización sale del filtro.
  const [selected, setSelected] = useState<Org>();
  const current = selected && (orgs?.find((org) => org.id === selected.id) ?? selected);
  const [dialog, setDialog] = useState<{ kind: DialogKind; org: Org }>();
  const [notice, setNotice] = useState<Notice>();

  const heading = useRef<HTMLHeadingElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const opener = useRef<Element>(null);
  const returnTo = useRef<string>(undefined);

  function restoreFocus() {
    const previous = opener.current;
    const target =
      noticeRef.current ??
      (previous instanceof HTMLElement && previous.isConnected ? previous : heading.current);
    target?.focus();
  }

  function onCloseFocus(event: Event) {
    event.preventDefault();
    restoreFocus();
  }

  // Sin diálogo propio abierto, un aviso nuevo toma el foco: el botón usado pudo desaparecer.
  const hasDialog = dialog !== undefined;
  useEffect(() => {
    if (!notice || hasDialog) return;
    const timer = setTimeout(() => noticeRef.current?.focus());
    return () => clearTimeout(timer);
  }, [notice, hasDialog]);

  // En móvil, al volver de la ficha se regresa a su fila.
  useEffect(() => {
    if (selected || !returnTo.current) return;
    (document.getElementById(rowId(returnTo.current)) ?? heading.current)?.focus();
    returnTo.current = undefined;
  }, [selected]);

  function select(org: Org) {
    setNotice(undefined);
    setSelected(org);
  }

  function back() {
    returnTo.current = selected?.id;
    setNotice(undefined);
    setSelected(undefined);
  }

  function openDialog(kind: DialogKind, org: Org) {
    opener.current = document.activeElement;
    setNotice(undefined);
    setDialog({ kind, org });
  }

  /** Una respuesta tardía de otra organización no cierra lo abierto: podría haber un link a la vista. */
  function closeOwn(id: string, next?: Org) {
    setSelected((open) => (open?.id === id ? next : open));
    setDialog((open) => (open && open.org.id !== id ? open : undefined));
  }

  function changed(org: Org, text: string) {
    applyOrg(client, org);
    closeOwn(org.id, org);
    setNotice({ tone: 'success', text });
  }

  /** Lo que se veía ya no vale: se descarta la copia. */
  function discard(id: string, next: Notice) {
    refreshOrgs(client);
    closeOwn(id);
    setNotice(next);
  }

  const stale = (id: string) => (error: unknown) =>
    discard(id, errorCode(error) === 'NOT_FOUND' ? GONE : STALE);

  function approved(org: Org) {
    const next: Org = { ...org, status: 'active' };
    applyOrg(client, next);
    setSelected(next);
    setNotice({ tone: 'success', text: `Aprobaste a ${org.orgName}.` });
  }

  const empty = EMPTY[status ?? 'all'];
  const showList = wide || !current;

  function renderList() {
    if (!orgs) {
      return query.isError ? (
        <ErrorState
          title="No pudimos cargar las organizaciones"
          description={errorMessage(query.error)}
          action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando organizaciones…">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 rounded-card" />
          ))}
        </SkeletonGroup>
      );
    }
    return (
      <div className="flex min-w-0 flex-col gap-3">
        {query.isRefetchError && !query.isFetchNextPageError && (
          <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
        )}
        {orgs.length === 0 && !query.hasNextPage ? (
          <EmptyState icon={Building2} title={empty.title} description={empty.description} />
        ) : (
          <OrgList orgs={orgs} selectedId={current?.id} onSelect={select} />
        )}
        <p role="status" className="sr-only">
          {orgs.length === 1 ? '1 organización cargada' : `${orgs.length} organizaciones cargadas`}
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
      </div>
    );
  }

  const closeDialog = () => setDialog(undefined);

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <h1 ref={heading} tabIndex={-1} className="text-2xl">
        Organizaciones
      </h1>
      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.label}
            to={{ search: filter.status ? `?estado=${filter.status}` : '' }}
            aria-current={filter.status === status ? 'page' : undefined}
            className={buttonVariants({
              variant: filter.status === status ? 'primary' : 'secondary',
              size: 'sm',
            })}
          >
            {filter.label}
          </Link>
        ))}
      </nav>
      {notice && (
        <div ref={noticeRef} tabIndex={-1} className="rounded-control">
          <Alert tone={notice.tone} className="wrap-anywhere">
            {notice.text}
          </Alert>
        </div>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-5 lg:items-start">
        {showList && <div className="min-w-0 lg:col-span-2">{renderList()}</div>}
        {current ? (
          <div className="flex min-w-0 flex-col gap-3 lg:col-span-3">
            {!wide && (
              <Button variant="ghost" className="self-start" onClick={back}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                Volver a la lista
              </Button>
            )}
            <OrgDetail
              key={current.id}
              org={current}
              onDialog={(kind) => openDialog(kind, current)}
              onChanged={changed}
              onStale={stale(current.id)}
              onUnknown={() => refreshOrgs(client)}
            />
          </div>
        ) : (
          wide &&
          orgs &&
          orgs.length > 0 && (
            <p className="rounded-card bg-muted p-4 text-muted-foreground lg:col-span-3">
              Elige una organización para ver sus datos y decidir.
            </p>
          )
        )}
      </div>
      {(dialog?.kind === 'approve' || dialog?.kind === 'invite') && (
        <OwnerLinkDialog
          org={dialog.org}
          onClose={closeDialog}
          onCloseFocus={onCloseFocus}
          kind={dialog.kind}
          onCreated={() => (dialog.kind === 'approve' ? approved(dialog.org) : refreshOrgs(client))}
          onFailed={(failure) => discard(dialog.org.id, FAILURES[failure])}
        />
      )}
      {dialog?.kind === 'reject' && (
        <RejectDialog
          org={dialog.org}
          onClose={closeDialog}
          onCloseFocus={onCloseFocus}
          onChanged={(org) => changed(org, `Rechazaste la solicitud de ${org.orgName}.`)}
          onStale={stale(dialog.org.id)}
          onUnknown={() => refreshOrgs(client)}
        />
      )}
      {dialog?.kind === 'limits' && (
        <LimitsDialog
          org={dialog.org}
          onClose={closeDialog}
          onCloseFocus={onCloseFocus}
          onChanged={(org) => changed(org, `Guardaste los límites de ${org.orgName}.`)}
          onStale={stale(dialog.org.id)}
          onUnknown={() => refreshOrgs(client)}
        />
      )}
    </div>
  );
}
