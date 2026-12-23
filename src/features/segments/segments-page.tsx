import { Filter, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCan } from '@/components/use-can';
import { SegmentEditor } from './segment-editor';
import { SegmentList } from './segment-list';

const PARAM = 'formulario';

export function Component() {
  const canCreate = useCan()('segments.create');
  const [params, setParams] = useSearchParams();
  const formId = params.get(PARAM) || undefined;
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<string>();

  // Al cerrar el editor, el foco vuelve al botón que lo abrió.
  const trigger = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (!editing && wasEditing.current) trigger.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  function filter(next: string | undefined) {
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next) updated.set(PARAM, next);
      else updated.delete(PARAM);
      return updated;
    });
  }

  const Icon = canCreate ? Plus : Filter;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Segmentos</h1>
        {!editing && (
          <Button
            ref={trigger}
            onClick={() => {
              setSaved(undefined);
              setEditing(true);
            }}
          >
            <Icon aria-hidden="true" className="size-4" />
            {canCreate ? 'Nuevo segmento' : 'Probar un filtro'}
          </Button>
        )}
      </div>
      {saved !== undefined && <Alert tone="success">Segmento «{saved}» guardado.</Alert>}
      {editing && (
        <SegmentEditor
          initialFormId={formId}
          onClose={() => setEditing(false)}
          onSaved={(segment) => {
            setEditing(false);
            setSaved(segment.name);
            if (formId && formId !== segment.formId) filter(segment.formId);
          }}
        />
      )}
      <SegmentList formId={formId} onFilter={filter} />
    </div>
  );
}
