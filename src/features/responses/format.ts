import { formatDay } from "@/lib/dates";
import type { FieldDef } from "@/lib/form-schema";

export function isAnswered(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  return !Array.isArray(value) || value.length > 0;
}

/** Siempre texto plano: es contenido de usuarios. Sin `field`, se muestra tal cual llegó. */
export function formatAnswer(
  field: FieldDef | undefined,
  value: unknown,
): string {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (Array.isArray(value))
    return value.map((item) => formatAnswer(undefined, item)).join(", ");
  if (typeof value === "string")
    return field?.type === "date" ? formatDay(value) : value;
  if (typeof value === "number") return String(value);
  return JSON.stringify(value) ?? "";
}

export interface SummaryItem {
  key: string;
  label: string;
  text: string;
}

const SUMMARY_SIZE = 3;

/** Primeras respuestas, en el orden de su versión; sin ella, con el identificador como etiqueta. */
export function summarize(
  answers: Record<string, unknown>,
  fields: readonly FieldDef[] | undefined,
): SummaryItem[] {
  const entries: [string, FieldDef | undefined][] = fields
    ? fields
        .filter((field) => !field.sensitive)
        .map((field) => [field.fieldKey, field])
    : Object.keys(answers).map((key) => [key, undefined]);
  return entries
    .filter(([key]) => Object.hasOwn(answers, key) && isAnswered(answers[key]))
    .slice(0, SUMMARY_SIZE)
    .map(([key, field]) => ({
      key,
      label: field?.label ?? key.replaceAll("_", " "),
      text: formatAnswer(field, answers[key]),
    }));
}
