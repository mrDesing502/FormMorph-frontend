import { useSearchParams } from "react-router";
import {
  MAX_VERSIONS,
  MIN_VERSIONS,
} from "@/features/analytics/compare/compare-model";

const NUMBER = /^[1-9]\d{0,8}$/;

/**
 * `pregunta` y `comparar=1,2,3` en la URL, sin tocar los filtros de la página.
 * Sin `comparar` (o si nada sirve) se proponen las dos versiones más recientes.
 */
export function useCompareParams(published: readonly number[]) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("comparar");

  const asked = raw ? raw.split(",") : [];
  const exists = new Set(published);
  const valid = [
    ...new Set(
      asked
        .filter((item) => NUMBER.test(item))
        .map(Number)
        .filter((n) => exists.has(n)),
    ),
  ].slice(0, MAX_VERSIONS);
  const useDefault = raw === null || (asked.length > 0 && valid.length === 0);
  const selected = (
    useDefault ? published.slice(0, MIN_VERSIONS) : valid
  ).toSorted((a, b) => a - b);

  function set(key: "pregunta" | "comparar", value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set(key, value);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  return {
    selected,
    /** Algo de la URL no servía y se descartó. */
    ignored: asked.length !== valid.length,
    question: params.get("pregunta"),
    setQuestion: (fieldKey: string) => set("pregunta", fieldKey),
    setSelected: (versions: readonly number[]) =>
      set("comparar", versions.toSorted((a, b) => a - b).join(",")),
  };
}
