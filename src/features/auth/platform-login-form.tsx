import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { env } from '@/config/env';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { invalidFields, submitErrorMessage } from '@/lib/form-errors';
import { emailSchema, loginPlatform, passwordSchema } from './login-api';

const schema = z.object({
  email: emailSchema,
  password: passwordSchema,
  totp: z.string().regex(/^\d{6}$/, 'Escribe los 6 dígitos del código.'),
});
const schemaWithoutCode = schema.extend({ totp: z.string() });
const FIELDS = ['email', 'password', 'totp'] as const;
const SERVER_FIELD_MESSAGES = {
  email: 'Revisa tu correo.',
  password: 'Revisa tu contraseña.',
  totp: 'Revisa el código.',
} as const;

const INVALID_MESSAGE =
  'El correo, la contraseña o el código no son correctos. El código pudo haber vencido: escribe uno nuevo.';
const INVALID_WITHOUT_CODE = 'El correo o la contraseña no son correctos.';

/** Admite «123 456» o «123-456» al pegar. */
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

/** Sin título ni navegación, para poder usarlo también en un diálogo. */
export function PlatformLoginForm({
  onToken,
}: {
  /** Devuelve un texto si no pudo usar el token. */
  onToken: (token: string) => string | undefined;
}) {
  const id = useId();
  const withCode = env.VITE_PLATFORM_TOTP === 'on';
  const [failure, setFailure] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    resetField,
    setError,
    setFocus,
    formState: { errors, submitCount },
  } = useForm({
    resolver: zodResolver(withCode ? schema : schemaWithoutCode),
    defaultValues: { email: '', password: '', totp: '' },
    shouldFocusError: false,
  });
  // `gcTime: 0` y `reset()`: la contraseña no se queda en la caché de mutaciones.
  const mutation = useMutation({ mutationFn: loginPlatform, gcTime: 0 });
  const totp = register('totp');

  function send(values: z.infer<typeof schema>) {
    if (mutation.isPending) return;
    setFailure(undefined);
    const { totp: code, ...credentials } = values;
    mutation.mutate(withCode ? { ...credentials, totp: code } : credentials, {
      onSuccess: ({ token }) => {
        const message = onToken(token);
        if (message) setFailure(message);
        else reset();
      },
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
          if (!withCode) {
            setFocus('password');
            setFailure(INVALID_WITHOUT_CODE);
            return;
          }
          // El código caduca: se pide uno nuevo. Lo demás se conserva.
          resetField('totp');
          setFocus('totp');
          setFailure(INVALID_MESSAGE);
          return;
        }
        const invalid = invalidFields(error, FIELDS);
        for (const name of invalid) setError(name, { message: SERVER_FIELD_MESSAGES[name] });
        if (invalid.length === 0) setFailure(submitErrorMessage(error));
      },
      onSettled: () => mutation.reset(),
    });
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      <ErrorSummary
        submitCount={submitCount}
        errors={FIELDS.flatMap((name) => {
          const message = errors[name]?.message;
          return message ? [{ fieldId: `${id}-${name}`, message }] : [];
        })}
      />
      {failure && <Alert tone="error">{failure}</Alert>}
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
      {withCode && (
        <TextField
          {...totp}
          onChange={(event) => {
            event.target.value = digits(event.target.value);
            void totp.onChange(event);
          }}
          id={`${id}-totp`}
          label="Código de 6 dígitos"
          help="Lo encuentras en tu app de autenticación."
          inputMode="numeric"
          autoComplete="one-time-code"
          className="tabular-nums"
          error={errors.totp?.message}
        />
      )}
      <Button type="submit" size="lg" loading={mutation.isPending}>
        Entrar
      </Button>
    </form>
  );
}
