import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, GENERIC_MESSAGE } from '@/api/errors';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { invalidFields, submitErrorMessage } from '@/lib/form-errors';
import {
  emailSchema,
  loginOrg,
  orgChoices,
  passwordSchema,
  type Credentials,
  type OrgChoice,
} from './login-api';

const schema = z.object({ email: emailSchema, password: passwordSchema });
const FIELDS = ['email', 'password'] as const;
const SERVER_FIELD_MESSAGES = {
  email: 'Revisa tu correo.',
  password: 'Revisa tu contraseña.',
} as const;

const orgLabel = (org: OrgChoice, index: number) =>
  org.name.trim() || `Organización sin nombre ${index + 1}`;

function failureMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
    return 'El correo o la contraseña no son correctos.';
  }
  // Un `ORG_REQUIRED` que llega hasta aquí no trae organizaciones que elegir.
  if (error instanceof ApiError && error.code === 'ORG_REQUIRED') return GENERIC_MESSAGE;
  return submitErrorMessage(error);
}

/**
 * Sin título ni navegación, para poder usarlo también en un diálogo. Las credenciales viven
 * solo en memoria mientras hace falta elegir organización.
 */
export function OrgLoginForm({
  onToken,
  orgId,
}: {
  /** Devuelve un texto si no pudo usar el token. */
  onToken: (token: string) => string | undefined;
  /** Si llega, se envía siempre y no hay que elegir. */
  orgId?: string | undefined;
}) {
  const id = useId();
  const [choice, setChoice] = useState<{ credentials: Credentials; orgs: OrgChoice[] }>();
  const [failure, setFailure] = useState<{ title?: string; message: string }>();
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const leftStep = useRef(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, submitCount },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
    shouldFocusError: false,
  });
  // `gcTime: 0` y `reset()`: la contraseña no se queda en la caché de mutaciones.
  const mutation = useMutation({ mutationFn: loginOrg, gcTime: 0 });
  const pendingOrgId = mutation.isPending ? mutation.variables.orgId : undefined;
  const choosing = choice !== undefined;

  useEffect(() => {
    if (choosing) stepHeading.current?.focus();
    else if (leftStep.current) setFocus('email');
    leftStep.current = choosing;
  }, [choosing, setFocus]);

  function send(credentials: Credentials, org?: { id: string; label: string }) {
    if (mutation.isPending) return;
    setFailure(undefined);
    mutation.mutate(
      { ...credentials, orgId: orgId ?? org?.id },
      {
        onSuccess: ({ token }) => {
          const message = onToken(token);
          if (message) {
            setFailure({ message });
            return;
          }
          reset();
          setChoice(undefined);
        },
        onError: (error) => {
          const orgs = orgId || org ? undefined : orgChoices(error);
          if (orgs) {
            setChoice({ credentials, orgs });
            return;
          }
          const invalid = choosing ? [] : invalidFields(error, FIELDS);
          for (const name of invalid) setError(name, { message: SERVER_FIELD_MESSAGES[name] });
          if (invalid.length === 0) {
            setFailure({ ...(org && { title: org.label }), message: failureMessage(error) });
          }
        },
        onSettled: () => mutation.reset(),
      },
    );
  }

  const alert = failure && (
    <Alert tone="error" {...(failure.title && { title: failure.title })}>
      {failure.message}
    </Alert>
  );

  if (choice) {
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={stepHeading} tabIndex={-1} className="text-xl">
          Elige tu organización
        </h2>
        {alert}
        <ul className="flex flex-col gap-2">
          {choice.orgs.map((org, index) => {
            const label = orgLabel(org, index);
            return (
              <li key={org.id}>
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full min-w-0 py-2 wrap-anywhere"
                  loading={pendingOrgId === org.id}
                  onClick={() => send(choice.credentials, { id: org.id, label })}
                >
                  {label}
                </Button>
              </li>
            );
          })}
        </ul>
        <Button
          variant="ghost"
          onClick={() => {
            mutation.reset();
            reset();
            setFailure(undefined);
            setChoice(undefined);
          }}
        >
          Usar otra cuenta
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => void handleSubmit((values) => send(values))(event)}
    >
      <ErrorSummary
        submitCount={submitCount}
        errors={FIELDS.flatMap((name) => {
          const message = errors[name]?.message;
          return message ? [{ fieldId: `${id}-${name}`, message }] : [];
        })}
      />
      {alert}
      <TextField
        {...register('email')}
        id={`${id}-email`}
        label="Correo"
        type="email"
        autoComplete="username"
        error={errors.email?.message}
      />
      <PasswordField
        {...register('password')}
        id={`${id}-password`}
        label="Contraseña"
        autoComplete="current-password"
        error={errors.password?.message}
      />
      <Button type="submit" size="lg" loading={mutation.isPending}>
        Entrar
      </Button>
    </form>
  );
}
