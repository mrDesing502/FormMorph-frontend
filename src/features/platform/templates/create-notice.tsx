import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { errorMessage } from '@/api/errors';
import type { Template } from '@/api/templates';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LIST_PATH } from './template-editor';

type Props = {
  title: string;
  checking: boolean;
  /** `undefined` si aún no se ha revisado. */
  match: Template | null | undefined;
  error: unknown;
  onCheck: () => void;
};

/** No llegó respuesta al crear: repetir a ciegas podría duplicar la plantilla. */
export function CreateNotice({ title, checking, match, error, onCheck }: Props) {
  return (
    <Alert tone="warning" title="No sabemos si la plantilla se creó">
      <div className="flex min-w-0 flex-col items-start gap-2 wrap-anywhere">
        {match === undefined && (
          <p>Revisa la lista antes de crearla otra vez. Lo que escribiste sigue aquí.</p>
        )}
        {match === null && <p>No aparece «{title}» en la lista. Puedes intentar crearla de nuevo.</p>}
        {match && (
          <>
            <p>«{match.title}» ya está en la lista. Si la creas otra vez, quedará duplicada.</p>
            <Link
              to={`${LIST_PATH}/${encodeURIComponent(match.id)}`}
              className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
              Abrir esa plantilla
            </Link>
          </>
        )}
        {Boolean(error) && <p>No pudimos revisar la lista. {errorMessage(error)}</p>}
        <Button variant="secondary" loading={checking} onClick={onCheck}>
          <Search aria-hidden="true" className="size-4" />
          Revisar la lista
        </Button>
      </div>
    </Alert>
  );
}
