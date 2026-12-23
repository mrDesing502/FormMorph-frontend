import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/api/errors";
import { ErrorSummary } from "@/components/error-summary";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useUpdateForm, type FormDetail } from "@/features/forms/api";
import { invalidFields, submitErrorMessage } from "@/lib/form-errors";
import { ArchiveSection } from "./archive-section";
import { LeaveGuard } from '@/components/leave-guard';
import {
  ConsentField,
  fieldId,
  GeneralFields,
  LimitFields,
} from "./settings-fields";
import {
  changesBetween,
  hasUnsavedChanges,
  settingsFormSchema,
  toValues,
  type SettingsValues,
} from "./settings-model";
import { useSaveConsent } from "./use-save-consent";

const LABELS = {
  title: "título",
  anonymous: "respuestas anónimas",
  closesAt: "fecha de cierre",
  maxResponses: "máximo de respuestas",
} as const;
type PatchKey = keyof typeof LABELS;
const PATCH_KEYS = Object.keys(LABELS) as PatchKey[];

type Result =
  | { kind: "saved"; consent: boolean }
  | { kind: "unchanged" }
  | { kind: "failed"; saved: string[]; failed: string[]; message: string };

export function SettingsForm({ form }: { form: FormDetail }) {
  const saved = useMemo(() => toValues(form), [form]);
  const archived = form.status === "archived";
  const methods = useForm<SettingsValues>({
    resolver: zodResolver(settingsFormSchema),
    // Una recarga en segundo plano actualiza solo lo que no se ha tocado.
    values: saved,
    resetOptions: { keepDirtyValues: !archived },
    shouldFocusError: false,
  });
  const { control, handleSubmit, getValues, reset, setError, formState } =
    methods;
  // Leerlo aquí suscribe el formulario: `keepDirtyValues` lo necesita.
  const { errors, submitCount, dirtyFields } = formState;
  void dirtyFields;
  const values = useWatch({ control }) as SettingsValues;
  const update = useUpdateForm(form.id);
  const saveConsent = useSaveConsent(form.id);
  const [result, setResult] = useState<Result>();
  const [saving, setSaving] = useState(false);
  const unsaved = !archived && hasUnsavedChanges(values, saved);

  async function save(submitted: SettingsValues) {
    const { patch, consentText } = changesBetween(submitted, saved);
    const patched = PATCH_KEYS.filter((key) => patch[key] !== undefined);
    if (patched.length === 0 && consentText === undefined) {
      setResult({ kind: "unchanged" });
      return;
    }
    setSaving(true);
    setResult(undefined);
    const typed = JSON.stringify(getValues());
    const done: string[] = [];
    const failed: string[] = [];
    let failure: unknown;
    let latest: FormDetail | undefined;

    // Son dos guardados independientes: el fallo de uno no detiene al otro.
    if (patched.length > 0) {
      try {
        latest = await update.mutateAsync(patch);
        done.push(...patched.map((key) => LABELS[key]));
      } catch (error) {
        failure = error;
        failed.push(...patched.map((key) => LABELS[key]));
        markFields(error);
      }
    }
    if (consentText !== undefined) {
      try {
        latest = await saveConsent.mutateAsync(consentText);
        done.push("texto de consentimiento");
      } catch (error) {
        failure ??= error;
        failed.push("texto de consentimiento");
      }
    }

    if (failed.length === 0 && latest) {
      // Si se siguió escribiendo mientras guardaba, lo escrito se queda.
      reset(toValues(latest), {
        keepValues: JSON.stringify(getValues()) !== typed,
      });
      setResult({ kind: "saved", consent: consentText !== undefined });
    } else {
      setResult({
        kind: "failed",
        saved: done,
        failed,
        message: submitErrorMessage(failure),
      });
    }
    setSaving(false);
  }

  function markFields(error: unknown) {
    if (
      error instanceof ApiError &&
      error.code === "ANONYMOUS_SENSITIVE_FIELD"
    ) {
      setError("anonymous", {
        message:
          "No se puede activar: el borrador o una versión publicada tiene datos sensibles. Desmárcalo para guardar lo demás.",
      });
      return;
    }
    for (const name of invalidFields(error, PATCH_KEYS)) {
      setError(name, { message: `Revisa el dato de «${LABELS[name]}».` });
    }
  }

  const summary = Object.entries(errors).flatMap(([name, error]) =>
    error?.message
      ? [
          {
            fieldId: fieldId(name as keyof SettingsValues),
            message: error.message,
          },
        ]
      : [],
  );

  return (
    <div className="flex flex-col gap-8">
      <FormProvider {...methods}>
        <form
          noValidate
          aria-label="Ajustes del formulario"
          onSubmit={(event) =>
            void handleSubmit((data) =>
              saving || archived ? undefined : save(data),
            )(event)
          }
        >
          <fieldset disabled={archived} className="flex min-w-0 flex-col gap-6">
            <ErrorSummary errors={summary} submitCount={submitCount} />
            <GeneralFields
              hasSensitive={form.draft.fields.some((field) => field.sensitive)}
            />
            <LimitFields />
            <ConsentField />
            {!archived && <SaveResult result={result} unsaved={unsaved} />}
            {!archived && (
              <Button type="submit" loading={saving} className="self-start">
                Guardar cambios
              </Button>
            )}
          </fieldset>
        </form>
      </FormProvider>
      {!archived && <ArchiveSection formId={form.id} title={form.title} />}
      <LeaveGuard when={unsaved} />
    </div>
  );
}

function SaveResult({
  result,
  unsaved,
}: {
  result: Result | undefined;
  unsaved: boolean;
}) {
  if (result?.kind === "failed") {
    return (
      <Alert tone="error">
        <p>
          {result.saved.length > 0
            ? `Se guardó: ${result.saved.join(", ")}. No se guardó: ${result.failed.join(", ")}.`
            : `No se guardó: ${result.failed.join(", ")}.`}
        </p>
        <p>{result.message} Lo que escribiste sigue aquí.</p>
      </Alert>
    );
  }
  // Un aviso de éxito deja de valer en cuanto hay cambios nuevos.
  if (!result || unsaved) return null;
  if (result.kind === "unchanged")
    return <Alert>No hay cambios que guardar.</Alert>;
  return (
    <Alert tone="success">
      Cambios guardados.
      {result.consent &&
        " El texto de consentimiento se aplica cuando publiques de nuevo."}
    </Alert>
  );
}
