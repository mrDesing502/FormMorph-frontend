import { useQuery } from '@tanstack/react-query';
import { LayoutTemplate } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import type { Template } from '@/api/templates';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { isGone, isUnknownOutcome, templateOptions, useTemplateActions } from './data';
import type { TemplateBody } from './schema';
import { BackLink, TemplateEditor } from './template-editor';

function EditTemplate({ template }: { template: Template }) {
  const { update } = useTemplateActions();
  const [title, setTitle] = useState(template.title);
  const gone = update.isError && isGone(update.error);

  async function save(body: TemplateBody) {
    try {
      await update.mutateAsync({ id: template.id, body });
    } catch {
      return false;
    }
    setTitle(body.title);
    toast.success('Cambios guardados.');
    return true;
  }

  return (
    <TemplateEditor
      heading={`Editar «${title}»`}
      template={template}
      saveLabel="Guardar cambios"
      onSave={save}
      blocked={gone}
      notice={
        gone ? (
          <Alert tone="error" title="Esta plantilla ya no existe">
            Alguien la borró mientras la editabas, así que no se puede guardar. Lo que escribiste
            sigue aquí: cópialo antes de salir.
          </Alert>
        ) : (
          update.isError && (
            <Alert tone="error">
              {isUnknownOutcome(update.error)
                ? 'No pudimos confirmar que se guardó. Lo que escribiste sigue aquí; guarda de nuevo.'
                : errorMessage(update.error)}
            </Alert>
          )
        )
      }
    />
  );
}

function OpenTemplate({ id }: { id: string }) {
  const query = useQuery(templateOptions(id));
  // Se toma lo recién leído una sola vez: una relectura no pisa ni quita lo escrito.
  const [opened, setOpened] = useState<Template>();
  if (!opened && query.data && query.isFetchedAfterMount) setOpened(query.data);

  if (opened) return <EditTemplate template={opened} />;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <BackLink />
      {query.data === null ? (
        <EmptyState
          icon={LayoutTemplate}
          titleAs="h1"
          title="No encontramos la plantilla"
          description="Puede que alguien la haya borrado. Revisa la lista de plantillas."
        />
      ) : (
        <>
          <h1 className="text-2xl">Editar plantilla</h1>
          {query.isError ? (
            <ErrorState
              title="No pudimos cargar la plantilla"
              description={errorMessage(query.error)}
              action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
            />
          ) : (
            <SkeletonGroup label="Cargando la plantilla…" className="flex flex-col gap-4">
              <Skeleton className="h-64 rounded-card" />
              <Skeleton className="h-40 rounded-card" />
            </SkeletonGroup>
          )}
        </>
      )}
    </div>
  );
}

export function Component() {
  const { id = '' } = useParams();
  return <OpenTemplate key={id} id={id} />;
}
