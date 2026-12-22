import { z } from "zod";
import type { FormDetail, UpdateFormInput } from "@/features/forms/api";
import { MAX_CONSENT, MAX_TITLE } from "@/lib/form-schema";
import { guatemalaInputToIso, isoToGuatemalaInput } from "@/lib/guatemala-time";

export const settingsFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Escribe un título.")
      .max(MAX_TITLE, `El título admite hasta ${MAX_TITLE} caracteres.`),
    anonymous: z.boolean(),
    hasClose: z.boolean(),
    closesAt: z.string(),
    hasLimit: z.boolean(),
    maxResponses: z.string(),
    consentText: z
      .string()
      .trim()
      .max(MAX_CONSENT, `El texto admite hasta ${MAX_CONSENT} caracteres.`),
  })
  .superRefine(({ hasClose, closesAt, hasLimit, maxResponses }, context) => {
    if (hasClose && guatemalaInputToIso(closesAt) === null) {
      context.addIssue({
        code: "custom",
        path: ["closesAt"],
        message: "Escribe la fecha y la hora de cierre.",
      });
    }
    if (hasLimit && parseLimit(maxResponses) === null) {
      context.addIssue({
        code: "custom",
        path: ["maxResponses"],
        message: "Escribe un número entero mayor que 0.",
      });
    }
  });

export type SettingsValues = z.infer<typeof settingsFormSchema>;

function parseLimit(text: string): number | null {
  const value = Number(text.trim());
  return /^\d+$/.test(text.trim()) && Number.isSafeInteger(value) && value > 0
    ? value
    : null;
}

export function toValues(form: FormDetail): SettingsValues {
  return {
    title: form.title,
    anonymous: form.anonymous,
    hasClose: form.closesAt !== null,
    closesAt: form.closesAt === null ? "" : isoToGuatemalaInput(form.closesAt),
    hasLimit: form.maxResponses !== null,
    maxResponses: form.maxResponses === null ? "" : String(form.maxResponses),
    consentText: form.draft.settings.consentText ?? "",
  };
}

export function hasUnsavedChanges(
  values: SettingsValues,
  saved: SettingsValues,
): boolean {
  // Lo escrito en un campo desactivado no cuenta.
  const clean = (v: SettingsValues) => ({
    ...v,
    closesAt: v.hasClose ? v.closesAt : "",
    maxResponses: v.hasLimit ? v.maxResponses : "",
  });
  const [a, b] = [clean(values), clean(saved)];
  return (Object.keys(a) as (keyof SettingsValues)[]).some(
    (key) => a[key] !== b[key],
  );
}

const toPatch = (v: SettingsValues): Required<UpdateFormInput> => ({
  title: v.title.trim(),
  anonymous: v.anonymous,
  closesAt: v.hasClose ? guatemalaInputToIso(v.closesAt) : null,
  maxResponses: v.hasLimit ? parseLimit(v.maxResponses) : null,
});

/** Solo lo que cambió. El consentimiento va aparte porque vive en el borrador. */
export function changesBetween(values: SettingsValues, saved: SettingsValues) {
  const next = toPatch(values);
  const previous = toPatch(saved);
  const patch: UpdateFormInput = Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) => value !== previous[key as keyof typeof previous],
    ),
  );
  const text = values.consentText.trim();
  return {
    patch,
    consentText: text === saved.consentText.trim() ? undefined : text,
  };
}
