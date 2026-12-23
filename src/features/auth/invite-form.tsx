import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState, type FocusEvent, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { invalidFields, submitErrorMessage } from '@/lib/form-errors';
import { sessions } from '@/lib/session';
import {
  inviteAcceptedSchema,
  inviteAcceptSchema,
  type InviteData,
  type InviteField,
  type InviteValues,
} from './invite-schema';
import { acceptedState, finalState, InviteEnd } from './invite-states';

const NAMES = ['name', 'email', 'password'] as const satisfies readonly InviteField[];
const LABELS: Record<InviteField, string> = {
  name: 'Tu nombre',
  email: 'Tu correo',
  password: 'Contraseña',
};
const fieldId = (name: InviteField) => `invite-${name}`;

export function InviteForm({
  token,
  orgName,
  header,
}: {
  token: string;
  orgName: string;
  header: ReactNode;
}) {
  const [rejections, setRejections] = useState(0);
  const {
    register,
    handleSubmit,
    setError,
    trigger,
    getValues,
    formState: { errors, submitCount },
  } = useForm<InviteValues, unknown, InviteData>({
    resolver: zodResolver(inviteAcceptSchema),
    shouldFocusError: false,
    defaultValues: { name: '', email: '', password: '' },
  });

  // Sin variables: así la contraseña no queda en la caché de mutaciones.
  const mutation = useMutation({
    mutationFn: () =>
      apiRequest(endpoints.acceptInvite, {
        params: { token },
        body: inviteAcceptSchema.parse(getValues()),
        schema: inviteAcceptedSchema,
      }),
    onError: (error) => {
      const invalid = invalidFields(error, NAMES);
      if (invalid.length === 0) return;
      // Nuestro texto: el del backend puede venir en inglés.
      for (const name of invalid) setError(name, { message: `Revisa el dato de «${LABELS[name]}».` });
      setRejections((count) => count + 1);
    },
  });

  const { error } = mutation;
  if (mutation.isSuccess) return <InviteEnd {...acceptedState(orgName)} />;
  const final = finalState(error);
  if (final) return <InviteEnd {...final} />;

  const code = error instanceof ApiError ? error.code : undefined;
  const marked = invalidFields(error, NAMES).length > 0;
  const summary = NAMES.flatMap((name) => {
    const message = errors[name]?.message;
    return message ? [{ fieldId: fieldId(name), message }] : [];
  });

  /** Valida al salir solo si hay algo escrito. */
  const field = (name: InviteField) => ({
    id: fieldId(name),
    label: LABELS[name],
    required: true,
    ...(errors[name]?.message && { error: errors[name].message }),
    ...register(name, {
      onBlur: (event: FocusEvent<HTMLInputElement>) => {
        if (event.target.value) void trigger(name);
      },
    }),
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      {header}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) =>
          void handleSubmit(() => {
            if (!mutation.isPending) mutation.mutate();
          })(event)
        }
      >
        <p className="text-muted-foreground">
          Si ya tienes cuenta, usa el mismo correo y contraseña. Si no, crea tu contraseña aquí.
        </p>
        <ErrorSummary errors={summary} submitCount={submitCount + rejections} />
        {error && !marked && (
          <Alert tone="error">
            {code === 'INVALID_CREDENTIALS'
              ? 'Ya hay una cuenta con ese correo y la contraseña no coincide. Escribe la contraseña que usas en esa cuenta.'
              : submitErrorMessage(error)}
            {code === 'ALREADY_MEMBER' && (
              <Link
                to="/login"
                // La sesión abierta puede ser de otra organización.
                onClick={() => sessions.clear('org')}
                className="flex min-h-11 items-center font-semibold underline underline-offset-4"
              >
                Entrar a tu cuenta
              </Link>
            )}
          </Alert>
        )}
        <TextField {...field('name')} autoComplete="name" />
        <TextField {...field('email')} type="email" autoComplete="email" />
        <PasswordField
          {...field('password')}
          autoComplete="new-password"
          help="Mínimo 12 caracteres."
        />
        <Button type="submit" variant="highlight" size="lg" loading={mutation.isPending}>
          Aceptar invitación
        </Button>
      </form>
    </div>
  );
}
