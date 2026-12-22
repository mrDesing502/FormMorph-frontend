import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { TextField } from '@/components/ui/text-field';
import { invalidFields, submitErrorMessage } from '@/lib/form-errors';
import {
  orgRequestResponseSchema,
  orgRequestSchema,
  type OrgRequestData,
  type OrgRequestField,
  type OrgRequestValues,
} from './org-request-schema';

const FIELDS = [
  { name: 'orgName', label: 'Nombre de la organización', autoComplete: 'organization' },
  { name: 'industry', label: 'Rubro', help: 'Por ejemplo: salud, educación o comercio.' },
  { name: 'contactName', label: 'Tu nombre', autoComplete: 'name' },
  { name: 'contactEmail', label: 'Tu correo', type: 'email', autoComplete: 'email' },
  { name: 'contactPhone', label: 'Tu teléfono', type: 'tel', autoComplete: 'tel' },
] as const satisfies readonly {
  name: OrgRequestField;
  label: string;
  help?: string;
  type?: string;
  autoComplete?: string;
}[];

const NAMES = FIELDS.map((field) => field.name);
const fieldId = (name: OrgRequestField) => `org-request-${name}`;

function Sent() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      <EmptyState
        titleAs="h1"
        icon={CircleCheck}
        title="Solicitud enviada"
        description="Quedó pendiente de aprobación. Vamos a revisarla y te contactaremos con los datos que nos diste."
        action={
          <Link to="/" className={buttonVariants()}>
            Volver al inicio
          </Link>
        }
      />
    </div>
  );
}

export function Component() {
  const [rejections, setRejections] = useState(0);
  const {
    register,
    handleSubmit,
    setError,
    trigger,
    getValues,
    formState: { errors, submitCount },
  } = useForm<OrgRequestValues, unknown, OrgRequestData>({
    resolver: zodResolver(orgRequestSchema),
    shouldFocusError: false,
    defaultValues: {
      orgName: '',
      industry: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
    },
  });

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest(endpoints.createOrgRequest, {
        body: orgRequestSchema.parse(getValues()),
        schema: orgRequestResponseSchema,
      }),
    onError: (error) => {
      const invalid = invalidFields(error, NAMES);
      if (invalid.length === 0) return;
      // Nuestro texto: el del backend puede venir en inglés.
      for (const name of invalid) {
        const label = FIELDS.find((field) => field.name === name)?.label ?? '';
        setError(name, { message: `Revisa el dato de «${label}».` });
      }
      setRejections((count) => count + 1);
    },
  });

  if (mutation.isSuccess) return <Sent />;

  const { error } = mutation;
  const pending = error instanceof ApiError && error.code === 'ORG_REQUEST_PENDING';
  const marked = invalidFields(error, NAMES).length > 0;
  const summary = NAMES.flatMap((name) => {
    const message = errors[name]?.message;
    return message ? [{ fieldId: fieldId(name), message }] : [];
  });

  /** Valida al salir solo si hay algo escrito. */
  const validateOnLeave = (name: OrgRequestField) => (event: FocusEvent<HTMLInputElement>) => {
    if (event.target.value) void trigger(name);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl">Solicita tu organización</h1>
        <p className="text-muted-foreground">
          Completa los datos. Revisamos cada solicitud antes de activar la organización, y usamos tu
          nombre, correo y teléfono para contactarte sobre ella.
        </p>
      </div>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) =>
          void handleSubmit(() => {
            if (!mutation.isPending) mutation.mutate();
          })(event)
        }
      >
        <ErrorSummary errors={summary} submitCount={submitCount + rejections} />
        {error && !marked && (
          <Alert tone="error" {...(pending && { title: 'Ya hay una solicitud pendiente' })}>
            {pending
              ? 'Ya recibimos una solicitud con ese correo y está pendiente de aprobación. No necesitas enviarla de nuevo.'
              : submitErrorMessage(error)}
          </Alert>
        )}
        {FIELDS.map(({ name, ...props }) => (
          <TextField
            key={name}
            {...props}
            id={fieldId(name)}
            required
            {...(errors[name]?.message && { error: errors[name].message })}
            {...register(name, { onBlur: validateOnLeave(name) })}
          />
        ))}
        <Button type="submit" variant="highlight" size="lg" loading={mutation.isPending}>
          Enviar solicitud
        </Button>
      </form>
    </div>
  );
}
