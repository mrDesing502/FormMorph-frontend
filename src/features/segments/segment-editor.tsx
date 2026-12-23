import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { formKeys } from '@/api/query-keys';
import { useCreateSegment, type Segment } from '@/api/segments';
import type { ConditionMemory } from '@/components/conditions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { useCan } from '@/components/use-can';
import type { Condition } from '@/lib/form-schema';
import { ConfirmDiscard } from './confirm-discard';
import { segmentErrorMessage } from './errors';
import { LeaveGuard } from './leave-guard';
import { MoreForms } from './more-forms';
import { SegmentRules } from './segment-rules';
import { useAllForms } from './use-all-forms';
import { useCurrentVersion } from './use-current-version';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Escribe un nombre.')
  .max(120, 'Usa 120 caracteres o menos.');

export function SegmentEditor({
  initialFormId,
  onClose,
  onSaved,
}: {
  initialFormId: string | undefined;
  onClose: () => void;
  onSaved: (segment: Segment) => void;
}) {
  const canCreate = useCan()('segments.create');
  const client = useQueryClient();
  const create = useCreateSegment();
  const { query, forms } = useAllForms();
  const [name, setName] = useState('');
  const [formId, setFormId] = useState(initialFormId);
  const [condition, setCondition] = useState<Condition>();
  const [reported, setIncomplete] = useState(false);
  const [memory, setMemory] = useState<ConditionMemory>();
  const [errors, setErrors] = useState<{ name?: string; rules?: string }>({});
  const [pending, setPending] = useState<{ kind: 'close' } | { kind: 'form'; id: string }>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const chosen = useCurrentVersion(formId);
  const published = forms?.filter((form) => form.currentVersion > 0) ?? [];
  // El elegido puede venir de la URL y estar en una página aún sin cargar.
  if (chosen.form && chosen.current > 0 && !published.some((form) => form.id === formId)) {
    published.push(chosen.form);
  }
  // El constructor deja de avisar al desmontarse; lo guardado sigue contando.
  const incomplete = reported || memory !== undefined;
  // Sin las preguntas a la vista no se puede saber si la condición sigue valiendo.
  const loadingFields = formId !== undefined && !chosen.fields;
  const hasRules = incomplete || condition !== undefined;
  const dirty = name.trim() !== '' || hasRules;
  function changeForm(id: string) {
    setFormId(id);
    setCondition(undefined);
    setIncomplete(false);
    setMemory(undefined);
    setErrors({});
    create.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!canCreate || create.isPending || loadingFields) return;
    const parsed = nameSchema.safeParse(name);
    const rules = !formId
      ? 'Elige un formulario.'
      : incomplete || !condition
        ? 'Completa la condición antes de guardar: añade al menos una regla.'
        : undefined;
    setErrors({
      ...(!parsed.success && { name: parsed.error.issues[0]?.message ?? 'Revisa el nombre.' }),
      ...(rules && { rules }),
    });
    if (!parsed.success || rules || !formId || !condition) return;
    create.mutate(
      { formId, name: parsed.data, segment: condition },
      {
        onSuccess: onSaved,
        // Puede haber cambiado la versión publicada: se vuelven a leer sus preguntas.
        onError: () => void client.invalidateQueries({ queryKey: formKeys.detail(formId) }),
      },
    );
  }

  return (
    <section
      aria-labelledby="segmento-nuevo"
      className="elevation-rest flex min-w-0 flex-col gap-4 rounded-card border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="segmento-nuevo" ref={heading} tabIndex={-1} className="text-lg">
          {canCreate ? 'Nuevo segmento' : 'Probar un filtro'}
        </h2>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Cerrar"
          onClick={() => (dirty ? setPending({ kind: 'close' }) : onClose())}
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {!canCreate && (
        <p className="text-sm text-muted-foreground">
          Puedes ver cuántas respuestas entran en un filtro. Tu rol no permite guardarlo.
        </p>
      )}
      <form noValidate className="flex min-w-0 flex-col gap-4" onSubmit={submit}>
        {canCreate && (
          <TextField
            label="Nombre del segmento"
            autoComplete="off"
            value={name}
            {...(errors.name && { error: errors.name })}
            onChange={(event) => {
              setName(event.target.value);
              setErrors(({ rules }) => (rules ? { rules } : {}));
            }}
          />
        )}
        {!forms && !query.isError ? (
          <SkeletonGroup label="Cargando formularios…">
            <Skeleton className="h-11" />
          </SkeletonGroup>
        ) : (
          <div className="flex min-w-0 flex-col gap-2">
            {published.length === 0 && !query.hasNextPage && !query.isError && (
              <Alert tone="info">
                Todavía no hay formularios publicados. Publica uno para poder filtrar respuestas.
              </Alert>
            )}
            <SelectField
              label="Formulario"
              help="Solo aparecen los publicados."
              value={published.some((form) => form.id === formId) ? (formId ?? '') : ''}
              options={published.map((form) => ({ value: form.id, label: form.title }))}
              onValueChange={(id) => {
                if (!id || id === formId) return;
                if (hasRules) setPending({ kind: 'form', id });
                else changeForm(id);
              }}
            />
            <MoreForms query={query} />
          </div>
        )}
        {formId && (
          <SegmentRules
            key={formId}
            formId={formId}
            condition={condition}
            incomplete={incomplete}
            onChange={(next) => {
              setCondition(next);
              setErrors(({ name: nameError }) => (nameError ? { name: nameError } : {}));
            }}
            onIncompleteChange={setIncomplete}
            memory={memory}
            onMemoryChange={setMemory}
          />
        )}
        {errors.rules && <Alert tone="error">{errors.rules}</Alert>}
        {create.error && (
          <Alert tone="error">
            No pudimos guardar el segmento. {segmentErrorMessage(create.error, chosen.fields ?? [])}
          </Alert>
        )}
        {canCreate && (
          <Button type="submit" className="self-start" loading={create.isPending} disabled={loadingFields}>
            Guardar segmento
          </Button>
        )}
      </form>
      <ConfirmDiscard
        open={pending !== undefined}
        description={
          pending?.kind === 'form'
            ? 'Al cambiar de formulario se pierde la condición que armaste.'
            : 'Si cierras ahora, se pierde lo que no has guardado.'
        }
        actionLabel={pending?.kind === 'form' ? 'Cambiar de formulario' : 'Cerrar sin guardar'}
        onCancel={() => setPending(undefined)}
        onConfirm={() => {
          setPending(undefined);
          if (pending?.kind === 'form') changeForm(pending.id);
          else onClose();
        }}
      />
      <LeaveGuard when={dirty && canCreate} />
    </section>
  );
}
