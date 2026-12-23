import { errorMessage } from '@/api/errors';
import { ConditionBuilder, type ConditionMemory } from '@/components/conditions';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { Condition } from '@/lib/form-schema';
import { PreviewCount } from './preview-count';
import { useCurrentVersion } from './use-current-version';

/** Constructor y conteo de un formulario. Se monta con `key={formId}`. */
export function SegmentRules({
  formId,
  condition,
  incomplete,
  onChange,
  onIncompleteChange,
  memory,
  onMemoryChange,
}: {
  formId: string;
  condition: Condition | undefined;
  incomplete: boolean;
  onChange: (condition: Condition | undefined) => void;
  onIncompleteChange: (incomplete: boolean) => void;
  /** Reglas a medias: se guardan fuera porque el constructor se desmonta al recargar preguntas. */
  memory: ConditionMemory | undefined;
  onMemoryChange: (memory: ConditionMemory | undefined) => void;
}) {
  const { form, current, fields: all, failed } = useCurrentVersion(formId);

  if (!all) {
    if (failed) {
      return (
        <ErrorState
          title="No pudimos cargar las preguntas"
          description={errorMessage(failed.error)}
          action={{ onClick: () => void failed.refetch(), loading: failed.isFetching }}
        />
      );
    }
    if (form && current === 0) {
      return <Alert tone="info">Publica el formulario para poder filtrar sus respuestas.</Alert>;
    }
    return (
      <SkeletonGroup label="Cargando preguntas…">
        <Skeleton className="h-24 rounded-card" />
      </SkeletonGroup>
    );
  }

  const fields = all.filter((field) => !field.sensitive);
  if (fields.length === 0) {
    return (
      <Alert tone="info">
        La versión publicada no tiene preguntas que se puedan filtrar: los datos sensibles no se usan
        en segmentos.
      </Alert>
    );
  }

  return (
    <>
      <ConditionBuilder
        legend="Qué respuestas entran"
        fields={fields}
        value={condition}
        onChange={onChange}
        onIncompleteChange={onIncompleteChange}
        memory={memory}
        onMemoryChange={onMemoryChange}
      />
      <PreviewCount
        formId={formId}
        version={current}
        fields={fields}
        condition={incomplete ? undefined : condition}
      />
    </>
  );
}
