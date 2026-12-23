import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ReactNode } from 'react';
import { useController, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { DialogFooter } from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { TextField } from '@/components/ui/text-field';
import type { NewKey, ScopeOption } from './schema';

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Ponle un nombre a la clave.')
    .max(80, 'El nombre puede tener hasta 80 caracteres.'),
  scopes: z.array(z.string()).min(1, 'Elige al menos un permiso.'),
});

export function CreateKeyForm({
  scopes,
  notice,
  error,
  pending,
  onSubmit,
}: {
  scopes: readonly ScopeOption[];
  notice: ReactNode;
  error: string | undefined;
  pending: boolean;
  onSubmit: (input: NewKey) => void;
}) {
  const id = useId();
  const nameId = `${id}-nombre`;
  const scopesId = `${id}-permiso`;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, submitCount },
  } = useForm<NewKey>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', scopes: [] },
    shouldFocusError: false,
  });
  // A mano: con un solo permiso, `register` no entregaría una lista.
  const { field } = useController({ control, name: 'scopes' });

  const summary = [
    ...(errors.name?.message ? [{ fieldId: nameId, message: errors.name.message }] : []),
    ...(errors.scopes?.message
      ? [{ fieldId: `${scopesId}-0`, message: errors.scopes.message }]
      : []),
  ];

  function toggle(value: string, checked: boolean) {
    field.onChange(
      checked ? [...field.value, value] : field.value.filter((item) => item !== value),
    );
  }

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      <ErrorSummary errors={summary} submitCount={submitCount} />
      <TextField
        id={nameId}
        label="Nombre"
        help="Para reconocerla después, por ejemplo «Asistente de reportes»."
        error={errors.name?.message}
        autoComplete="off"
        {...register('name')}
      />
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Permisos</legend>
        {scopes.map((scope, index) => (
          <CheckboxField
            key={scope.value}
            id={`${scopesId}-${index}`}
            label={scope.label}
            help={scope.help}
            checked={field.value.includes(scope.value)}
            onChange={(event) => toggle(scope.value, event.target.checked)}
          />
        ))}
        {errors.scopes?.message && (
          <FieldError id={`${scopesId}-error`}>{errors.scopes.message}</FieldError>
        )}
      </fieldset>
      {notice}
      {error && <Alert tone="error">{error}</Alert>}
      <DialogFooter>
        <Button type="submit" loading={pending}>
          Crear clave
        </Button>
      </DialogFooter>
    </form>
  );
}
