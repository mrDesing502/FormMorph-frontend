import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ApiError } from '@/api/errors';
import { useSession } from '@/components/use-session';
import type { Draft } from '@/lib/form-schema';
import { sessions } from '@/lib/session';

export const AUTOSAVE_DELAY_MS = 800;

export type SaveState =
  | 'saved'
  | 'dirty'
  | 'saving'
  | 'invalid'
  | 'error'
  | 'expired'
  | 'locked';

// Solo las preguntas: los ajustes no se editan aquí y viajan con los más recientes.
const serialize = (value: Draft) => JSON.stringify(value.fields);

/** Sin una respuesta clara, el servidor pudo haber guardado. */
const outcomeUnknown = (failure: unknown) =>
  !(failure instanceof ApiError) || failure.status >= 500;

/**
 * Guarda el borrador tras una pausa: un solo envío en vuelo y siempre termina con lo último.
 * La respuesta nunca vuelve al estado del editor.
 */
export function useAutosave({
  draft,
  body,
  initial,
  readOnly,
  save,
}: {
  draft: Draft;
  /** Lo que se puede enviar; `null` si hay algo por corregir. */
  body: Draft | null;
  initial: Draft;
  readOnly: boolean;
  save: (draft: Draft) => Promise<unknown>;
}) {
  const session = useSession('org').status;
  const key = serialize(body ?? draft);
  /** `null`: no se sabe qué tiene el servidor. */
  const [savedKey, setSavedKey] = useState<string | null>(() => serialize(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [archived, setArchived] = useState(false);
  const locked = readOnly || archived;

  const saved = useRef(savedKey);
  const latest = useRef({ key, body, locked });
  const send = useRef(save);
  const running = useRef<Promise<boolean> | null>(null);
  useLayoutEffect(() => {
    latest.current = { key, body, locked: locked || latest.current.locked };
    send.current = save;
  });

  const run = useCallback(async () => {
    for (;;) {
      const next = latest.current;
      // Algo por corregir no está guardado, aunque el texto coincida con lo último enviado.
      if (!next.body && !next.locked) return false;
      if (next.key === saved.current) {
        setError(null);
        return true;
      }
      if (next.locked || !next.body || sessions.get('org').status !== 'active') return false;
      setSaving(true);
      setError(null);
      try {
        await send.current(next.body);
      } catch (failure) {
        setError(failure);
        if (outcomeUnknown(failure)) {
          saved.current = null;
          setSavedKey(null);
        }
        if (failure instanceof ApiError && failure.code === 'FORM_ARCHIVED') {
          latest.current.locked = true;
          setArchived(true);
        }
        return false;
      }
      saved.current = next.key;
      setSavedKey(next.key);
    }
  }, []);

  /** `true` solo si todo lo último quedó guardado. */
  const flush = useCallback(() => {
    running.current ??= run().finally(() => {
      running.current = null;
      setSaving(false);
    });
    return running.current;
  }, [run]);

  /** Hay algo que se perdería al salir. */
  const isPending = useCallback(
    () => {
      const { locked, key, body } = latest.current;
      return !locked && (running.current !== null || key !== saved.current || body === null);
    },
    [],
  );

  const valid = body !== null;
  // `session` en las dependencias: tras reingresar se vuelve a guardar.
  useEffect(() => {
    if (locked || !valid || session !== 'active' || key === saved.current) return;
    const timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key, valid, locked, session, flush]);

  const dirty = key !== savedKey;
  const unauthorized = error instanceof ApiError && error.status === 401;
  let status: SaveState;
  if (locked) status = 'locked';
  else if (session === 'expired' && (dirty || saving || !valid)) status = 'expired';
  else if (saving) status = 'saving';
  else if (!valid) status = 'invalid';
  else if (!dirty) status = 'saved';
  else if (error && !unauthorized) status = 'error';
  else status = 'dirty';

  /** El formulario se archivó por otro lado: solo lectura. */
  const lock = useCallback(() => {
    latest.current.locked = true;
    setArchived(true);
  }, []);

  return { status, error, archived, flush, isPending, lock };
}

export type Autosave = ReturnType<typeof useAutosave>;
