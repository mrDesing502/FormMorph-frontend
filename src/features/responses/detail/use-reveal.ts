import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { sessions } from "@/lib/session";
import { revealedSchema } from "../api";

/**
 * Los datos revelados viven solo en este estado local: ni caché de consultas ni de mutaciones,
 * URL, almacenamiento o logs. Cada petición queda auditada, así que no hay reintentos ni refetch.
 */
export function useReveal(id: string) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const token = useRef<string | undefined>(undefined);

  const hide = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setData(null);
    setPending(false);
    setError(undefined);
  }, []);

  // El JWT puede vencer sin ninguna petición que lo avise: lo revelado no lo sobrevive.
  useEffect(() => {
    if (data === null) return;
    const session = sessions.get("org");
    if (session.status === "none") return;
    const left = session.claims.exp * 1000 - Date.now();
    // Más de 2^31 ms desborda el temporizador y dispararía al instante.
    const timer = setTimeout(hide, Math.min(left, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [data, hide]);

  useEffect(() => {
    const unsubscribe = sessions.subscribe(() => {
      const current = sessions.get("org");
      if (
        current.status !== "active" ||
        sessions.getToken("org") !== token.current
      )
        hide();
    });
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hide();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      // Una respuesta que llegue tarde se descarta.
      request.current?.abort();
      request.current = null;
    };
  }, [hide]);

  async function reveal() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    token.current = sessions.getToken("org");
    setPending(true);
    setError(undefined);
    try {
      const result = await apiRequest(endpoints.getResponse, {
        params: { id },
        query: { reveal: true },
        signal: controller.signal,
        schema: revealedSchema,
      });
      if (!controller.signal.aborted && result.id === id)
        setData(result.sensitive);
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return { data, pending, error, reveal, hide };
}
