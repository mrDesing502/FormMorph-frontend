import { useQuery } from '@tanstack/react-query';
import { FileQuestion } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError, errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { PreviewButton } from '@/components/form-editor';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { PublishButton } from '@/features/forms/publish/publish-button';
import { formOptions, type FormDetail } from '../api';
import { Editor } from './editor';

export function Component() {
  const { id = '' } = useParams();
  return <EditorLoader key={id} id={id} />;
}

function EditorLoader({ id }: { id: string }) {
  // Se abre con datos recién leídos: editar sobre una copia vieja pisaría cambios.
  const query = useQuery({ ...formOptions(id), refetchOnMount: 'always' });
  const [initial, setInitial] = useState<FormDetail | null>(null);
  if (!initial && query.data && query.isFetchedAfterMount && !query.isError) {
    setInitial(query.data);
  }

  if (initial) {
    const form = query.data ?? initial;
    return (
      <Editor
        initial={initial}
        form={form}
        actions={({ draft, flush, markPublished, readOnly, lock }) => (
          <>
            <PreviewButton title={form.title} draft={draft} />
            <PublishButton
              formId={form.id}
              currentVersion={form.currentVersion}
              disabled={readOnly}
              questionCount={draft.fields.length}
              beforePublish={flush}
              // Antes de enviar: aunque falle la respuesta, la versión pudo crearse.
              onSending={markPublished}
              onError={(code) => {
                if (code === 'FORM_ARCHIVED') lock();
              }}
            />
          </>
        )}
      />
    );
  }

  if (query.isError && !query.isFetching) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <EmptyState
          titleAs="h1"
          icon={FileQuestion}
          title="No encontramos el formulario"
          description="Puede que el enlace esté mal o que no pertenezca a tu organización."
          action={
            <Link to="/app/formularios" className={buttonVariants({ variant: 'secondary' })}>
              Ver formularios
            </Link>
          }
        />
      );
    }
    return (
      <ErrorState
        title="No pudimos abrir el editor"
        description={errorMessage(query.error)}
        action={{ onClick: () => void query.refetch() }}
      />
    );
  }

  return (
    <SkeletonGroup label="Cargando el editor…">
      <Skeleton className="h-8 w-60" />
      <Skeleton className="h-28 rounded-card" />
      <Skeleton className="h-28 rounded-card" />
    </SkeletonGroup>
  );
}
