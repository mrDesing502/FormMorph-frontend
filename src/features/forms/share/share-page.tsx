import { useQuery } from '@tanstack/react-query';
import { SearchX, Send } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ApiError, errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { formOptions, type FormDetail } from '../api';
import { LinkSection } from './link-section';
import { QrSection } from './qr-section';
import { hasClosed, publicLink } from './share-utils';
import { WhatsappSection } from './whatsapp-section';

function ShareContent({ form }: { form: FormDetail }) {
  const canWrite = useCan()('forms.write');
  const archived = form.status === 'archived';

  if (form.currentVersion === 0) {
    return (
      <EmptyState
        icon={Send}
        title={archived ? 'Formulario archivado' : 'Primero publica el formulario'}
        description={
          archived
            ? 'Se archivó sin publicarse, así que no tiene link para compartir.'
            : 'El link y el código QR aparecen aquí cuando el formulario esté publicado.'
        }
        action={
          canWrite &&
          !archived && (
            <Link
              to={`/app/formularios/${encodeURIComponent(form.id)}/editar`}
              className={buttonVariants()}
            >
              Ir al editor
            </Link>
          )
        }
      />
    );
  }

  const link = publicLink(form.slug);
  return (
    <>
      {archived ? (
        <Alert tone="warning" title="Formulario archivado">
          Ya no recibe respuestas, aunque alguien abra el link.
        </Alert>
      ) : (
        hasClosed(form.closesAt) && (
          <Alert tone="warning" title="Formulario cerrado">
            La fecha de cierre ya pasó: ya no recibe respuestas.
          </Alert>
        )
      )}
      <LinkSection link={link} />
      <QrSection link={link} title={form.title} />
      <WhatsappSection key={form.id} link={link} title={form.title} />
    </>
  );
}

export function Component() {
  const { id = '' } = useParams();
  const { data: form, error, refetch, isFetching } = useQuery(formOptions(id));

  return (
    <div className="mx-auto flex w-full max-w-xl min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl">Compartir</h1>
        {form && <p className="wrap-anywhere text-muted-foreground">{form.title}</p>}
      </div>
      {form ? (
        <ShareContent form={form} />
      ) : error instanceof ApiError && error.code === 'NOT_FOUND' ? (
        <EmptyState
          icon={SearchX}
          title="No encontramos este formulario"
          description="Puede que el enlace esté mal o que no pertenezca a tu organización."
          action={
            <Link to="/app/formularios" className={buttonVariants({ variant: 'secondary' })}>
              Ver formularios
            </Link>
          }
        />
      ) : error ? (
        <ErrorState
          description={errorMessage(error)}
          action={{ onClick: () => void refetch(), loading: isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando opciones para compartir…">
          <Skeleton className="h-11" />
          <Skeleton className="h-64" />
          <Skeleton className="h-32" />
        </SkeletonGroup>
      )}
    </div>
  );
}
