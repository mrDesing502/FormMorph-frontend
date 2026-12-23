import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { Alert } from '@/components/ui/alert';
import { CreateNotice } from './create-notice';
import { findCreated, isUnknownOutcome, useTemplateActions } from './data';
import type { TemplateBody } from './schema';
import { LIST_PATH, TemplateEditor } from './template-editor';

export function Component() {
  const navigate = useNavigate();
  const { create } = useTemplateActions();
  const check = useMutation({ mutationFn: findCreated });
  const [done, setDone] = useState(false);
  const [sent, setSent] = useState<TemplateBody>();
  const unknown = create.isError && isUnknownOutcome(create.error);

  // Se navega ya sin el aviso de salida: los efectos del editor corren antes que este.
  useEffect(() => {
    if (done) void navigate(LIST_PATH, { replace: true });
  }, [done, navigate]);

  async function save(body: TemplateBody) {
    check.reset();
    setSent(body);
    try {
      await create.mutateAsync(body);
    } catch {
      return false;
    }
    setDone(true);
    toast.success('Plantilla creada.');
    return true;
  }

  return (
    <TemplateEditor
      heading="Nueva plantilla"
      saveLabel="Crear plantilla"
      onSave={save}
      done={done}
      freezeWhileSaving
      // Tras un resultado desconocido, primero hay que revisar.
      blocked={unknown && check.data === undefined}
      notice={
        unknown && sent ? (
          <CreateNotice
            title={sent.title}
            checking={check.isPending}
            match={check.data}
            error={check.error}
            onCheck={() => check.mutate(sent)}
          />
        ) : (
          create.isError && <Alert tone="error">{errorMessage(create.error)}</Alert>
        )
      }
    />
  );
}
