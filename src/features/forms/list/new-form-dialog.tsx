import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { TextField } from '@/components/ui/text-field';
import { invalidFields } from '@/lib/form-errors';
import { MAX_TITLE } from '@/lib/form-schema';
import { useCreateForm } from '../api';
import { createErrorMessage } from './create-error';

const newFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe un título.')
    .max(MAX_TITLE, `Usa ${MAX_TITLE} caracteres o menos.`),
  anonymous: z.boolean(),
});

type NewForm = z.infer<typeof newFormSchema>;

export function NewFormDialog() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const create = useCreateForm();
  // Vive fuera del contenido: cerrar el diálogo no borra lo escrito.
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewForm>({
    resolver: zodResolver(newFormSchema),
    defaultValues: { title: '', anonymous: false },
  });

  const submit = (values: NewForm) => {
    if (create.isPending) return;
    create.mutate(values, {
      onSuccess: (form) => void navigate(`/app/formularios/${encodeURIComponent(form.id)}/editar`),
      onError: (error) => {
        if (invalidFields(error, ['title']).length === 0) return;
        setError('title', { message: 'Revisa el título.' }, { shouldFocus: true });
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          Nuevo formulario
        </Button>
      </DialogTrigger>
      <DialogContent title="Nuevo formulario">
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => void handleSubmit(submit)(event)}
        >
          {create.error && <Alert tone="error">{createErrorMessage(create.error)}</Alert>}
          <TextField
            label="Título"
            required
            autoComplete="off"
            {...(errors.title?.message && { error: errors.title.message })}
            {...register('title')}
          />
          <CheckboxField
            label="Respuestas anónimas"
            help="No sabrás quién responde y el formulario no podrá pedir datos sensibles."
            {...register('anonymous')}
          />
          <p className="text-sm text-muted-foreground">
            ¿Prefieres partir de un ejemplo?{' '}
            <Link
              to="/app/plantillas"
              className="inline-flex min-h-11 items-center font-semibold text-primary underline"
            >
              Ver plantillas
            </Link>
          </p>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={create.isPending}>
              Crear formulario
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
