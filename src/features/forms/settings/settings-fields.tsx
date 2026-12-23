import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { TextareaField, TextField } from "@/components/ui/text-field";
import { guatemalaInputToIso } from "@/lib/guatemala-time";
import type { SettingsValues } from "./settings-model";

export const fieldId = (name: keyof SettingsValues) => `ajustes-${name}`;

export function GeneralFields({ hasSensitive }: { hasSensitive: boolean }) {
  const { register, formState } = useFormContext<SettingsValues>();
  const { title, anonymous } = formState.errors;

  return (
    <>
      <TextField
        id={fieldId("title")}
        label="Título"
        {...(title?.message && { error: title.message })}
        {...register("title")}
      />
      <CheckboxField
        id={fieldId("anonymous")}
        label="Respuestas anónimas"
        help={`No admite preguntas con datos sensibles. No se puede activar si el borrador o alguna versión publicada los tiene.${
          hasSensitive ? " Tu borrador tiene datos sensibles." : ""
        }`}
        {...(anonymous?.message && { error: anonymous.message })}
        {...register("anonymous")}
      />
    </>
  );
}

export function LimitFields() {
  const { register, control, formState } = useFormContext<SettingsValues>();
  const [hasClose, closesAt, hasLimit] = useWatch({
    control,
    name: ["hasClose", "closesAt", "hasLimit"],
  });
  const [now] = useState(() => Date.now());
  const iso = hasClose ? guatemalaInputToIso(closesAt) : null;
  const { errors } = formState;

  return (
    <>
      <div className="flex flex-col gap-2">
        <CheckboxField label="Cerrar en una fecha" {...register("hasClose")} />
        {hasClose && (
          <TextField
            id={fieldId("closesAt")}
            type="datetime-local"
            label="Fecha y hora de cierre"
            help="Hora de Guatemala."
            {...(errors.closesAt?.message && {
              error: errors.closesAt.message,
            })}
            {...register("closesAt")}
          />
        )}
        {iso !== null && Date.parse(iso) <= now && (
          <Alert tone="warning">
            Esa fecha ya pasó: el formulario no recibirá respuestas.
          </Alert>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <CheckboxField
          label="Limitar la cantidad de respuestas"
          {...register("hasLimit")}
        />
        {hasLimit && (
          <TextField
            id={fieldId("maxResponses")}
            inputMode="numeric"
            label="Máximo de respuestas"
            {...(errors.maxResponses?.message && {
              error: errors.maxResponses.message,
            })}
            {...register("maxResponses")}
          />
        )}
      </div>
    </>
  );
}

export function ConsentField() {
  const { register, formState } = useFormContext<SettingsValues>();
  const { consentText } = formState.errors;

  return (
    <TextareaField
      id={fieldId("consentText")}
      label="Texto de consentimiento (opcional)"
      help="Se aplica cuando publiques de nuevo. Déjalo vacío para quitarlo."
      {...(consentText?.message && { error: consentText.message })}
      {...register("consentText")}
    />
  );
}
