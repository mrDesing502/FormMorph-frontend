import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorSummary } from '@/components/error-summary';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { SelectField } from '@/components/ui/select-field';
import { PasswordField, TextareaField, TextField } from '@/components/ui/text-field';
import { Section } from '@/routes/dev/section';

const INDUSTRIES = [
  { value: 'clinic', label: 'Clínica' },
  { value: 'agency', label: 'Agencia' },
  { value: 'hr', label: 'Recursos humanos' },
  { value: 'other', label: 'Otra (pronto)', disabled: true },
];

const schema = z.object({
  name: z.string().min(1, 'Escribe tu nombre.'),
  password: z.string().min(8, 'La contraseña necesita 8 caracteres o más.'),
  industry: z.string().min(1, 'Elige una industria.'),
  notes: z.string(),
  consent: z.boolean().refine(Boolean, 'Necesitamos tu permiso para usar tus datos.'),
});

export function FieldsDemo() {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: { name: '', password: '', industry: '', notes: '', consent: false },
  });

  const summary = (['name', 'password', 'industry', 'notes', 'consent'] as const).flatMap((key) => {
    const message = errors[key]?.message;
    return message ? [{ fieldId: `demo-${key}`, message }] : [];
  });

  return (
    <Section title="Campos">
      <form
        noValidate
        className="flex max-w-md flex-col gap-4"
        onSubmit={(event) =>
          void handleSubmit(async () => {
            await new Promise((resolve) => window.setTimeout(resolve, 1000));
            toast.success('Enviado');
          })(event)
        }
      >
        <ErrorSummary errors={summary} submitCount={submitCount} />
        <TextField
          id="demo-name"
          label="Nombre"
          autoComplete="name"
          help="Como quieres que te llamemos."
          error={errors.name?.message}
          {...register('name')}
        />
        <PasswordField
          id="demo-password"
          label="Contraseña"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Controller
          control={control}
          name="industry"
          render={({ field }) => (
            <SelectField
              id="demo-industry"
              label="Industria"
              options={INDUSTRIES}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              error={errors.industry?.message}
            />
          )}
        />
        <TextareaField id="demo-notes" label="Comentarios" {...register('notes')} />
        <CheckboxField
          id="demo-consent"
          label="Acepto el uso de mis datos."
          error={errors.consent?.message}
          {...register('consent')}
        />
        <Button type="submit" loading={isSubmitting}>
          Enviar
        </Button>
      </form>

      <div className="flex max-w-md flex-col gap-4">
        <TextField label="Campo deshabilitado" disabled defaultValue="No editable" />
        <TextField label="Campo con error" error="Revisa este dato." defaultValue="abc" />
        <SelectField label="Selector cargando" options={[]} loading />
        <SelectField label="Selector deshabilitado" options={INDUSTRIES} disabled />
        <CheckboxField label="Casilla deshabilitada" disabled />
      </div>
    </Section>
  );
}
