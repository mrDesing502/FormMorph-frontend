import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { z } from 'zod';
import { ApiError, ERROR_MESSAGES, GENERIC_MESSAGE, NetworkError } from '@/api/errors';
import { submitErrorMessage } from '@/lib/form-errors';
import { submitResponse, type PublicForm, type ResponseBody } from './api';
import { finalKind, type FinalKind } from './final-screen';
import type { useFlow } from './use-flow';

const fieldErrorsSchema = z.array(
  z.object({ fieldKey: z.string(), code: z.enum(['REQUIRED', 'INVALID']) }),
);

export type Notice = { text: string; reload?: boolean };

function noticeFor(error: unknown): Notice {
  // Sin respuesta no se sabe si llegó: no se afirma ni una cosa ni la otra.
  if (error instanceof NetworkError) {
    return {
      text: 'No pudimos confirmar el envío. Revisa tu internet e intenta de nuevo. Tus respuestas siguen aquí.',
    };
  }
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === 'VERSION_NOT_FOUND') {
    return {
      text: 'El formulario cambió mientras respondías. Recarga para ver la versión nueva; tendrás que responder otra vez.',
      reload: true,
    };
  }
  if (code === 'PAYLOAD_TOO_LARGE') {
    return { text: 'Tus respuestas son demasiado largas. Acorta algún texto e intenta de nuevo.' };
  }
  if (code === 'VALIDATION_ERROR') {
    return { text: 'Hay una respuesta que no pudimos aceptar. Revísalas e intenta de nuevo.' };
  }
  if (error instanceof ApiError && error.status >= 500) {
    return { text: ERROR_MESSAGES.INTERNAL_ERROR ?? GENERIC_MESSAGE };
  }
  return { text: submitErrorMessage(error) };
}

/** Consentimiento y envío. Vive en `Flow` para no perderse al volver a una pregunta. */
export function useSubmit(slug: string, form: PublicForm, flow: ReturnType<typeof useFlow>) {
  const [given, setGiven] = useState(false);
  const [marketing, setMarketing] = useState(false);
  /** Objeto nuevo en cada fallo, para volver a enfocar la casilla. */
  const [consentError, setConsentError] = useState<object | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [end, setEnd] = useState<'sent' | FinalKind | null>(null);
  const busy = useRef(false);
  const mutation = useMutation({
    mutationFn: (body: ResponseBody) => submitResponse(slug, body),
    // En pausa se enviaría sola al volver la conexión.
    networkMode: 'always',
    retry: false,
    gcTime: 0,
  });

  const needsConsent = form.consentText !== undefined;
  const { result } = flow;
  // Solo tiene sentido si dejó un correo o un teléfono.
  const askMarketing =
    result.ok &&
    flow.questions.some(
      ({ field }) =>
        (field.type === 'email' || field.type === 'phone') &&
        Object.hasOwn(result.answers, field.fieldKey),
    );

  function finish(kind: 'sent' | FinalKind) {
    flow.finish();
    setEnd(kind);
  }

  function reject(error: unknown) {
    const kind = finalKind(error);
    if (kind) return finish(kind);
    if (error instanceof ApiError) {
      if (error.code === 'CONSENT_REQUIRED' && needsConsent) return setConsentError({});
      if (error.code === 'VALIDATION_ERROR') {
        const details = fieldErrorsSchema.safeParse(error.details);
        if (details.success && flow.flag(details.data)) return;
      }
    }
    setNotice(noticeFor(error));
  }

  async function send(website: string) {
    if (busy.current) return;
    setNotice(null);
    if (!flow.result.ok) return void flow.flag(flow.result.errors);
    if (needsConsent && !given) return setConsentError({});

    const body: ResponseBody = { version: form.version, answers: flow.result.answers };
    if (needsConsent || askMarketing) {
      body.consent = { given: needsConsent && given, marketing: askMarketing && marketing };
    }
    if (website) body.website = website;

    busy.current = true;
    try {
      await mutation.mutateAsync(body);
      finish('sent');
    } catch (error) {
      reject(error);
    } finally {
      busy.current = false;
      // Las respuestas no se quedan en la caché de mutaciones.
      mutation.reset();
    }
  }

  return {
    needsConsent,
    askMarketing,
    given,
    marketing,
    consentError,
    notice,
    end,
    sending: mutation.isPending,
    send,
    setMarketing,
    setGiven(value: boolean) {
      setGiven(value);
      setConsentError(null);
    },
  };
}
