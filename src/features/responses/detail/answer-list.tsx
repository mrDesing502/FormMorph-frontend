import { Lock } from "lucide-react";
import type { FieldDef } from "@/lib/form-schema";
import { formatAnswer, isAnswered } from "../format";

const TEXT = "whitespace-pre-line wrap-anywhere";
const unanswered = <span className="text-muted-foreground">Sin responder</span>;

function Value({
  field,
  answers,
  revealed,
}: {
  field: FieldDef;
  answers: Record<string, unknown>;
  revealed: Record<string, unknown> | null;
}) {
  // Sin revelar, la API no dice si un dato sensible se respondió.
  if (field.sensitive && !revealed) {
    return (
      <span className="inline-flex items-center gap-2 text-muted-foreground">
        <Lock aria-hidden="true" className="size-4 shrink-0" />
        Dato protegido
      </span>
    );
  }
  const source = field.sensitive && revealed ? revealed : answers;
  const value = Object.hasOwn(source, field.fieldKey)
    ? source[field.fieldKey]
    : undefined;
  return isAnswered(value) ? (
    <span className={TEXT}>{formatAnswer(field, value)}</span>
  ) : (
    unanswered
  );
}

export function AnswerList({
  fields,
  answers,
  revealed,
}: {
  fields: readonly FieldDef[];
  answers: Record<string, unknown>;
  revealed: Record<string, unknown> | null;
}) {
  return (
    <dl className="elevation-rest flex flex-col divide-y divide-foreground/10 rounded-card border border-foreground/10 bg-card">
      {fields.map((field) => (
        <div key={field.fieldKey} className="flex min-w-0 flex-col gap-1 p-4">
          <dt className="text-sm font-semibold wrap-anywhere text-muted-foreground">
            {field.label}
          </dt>
          <dd>
            <Value field={field} answers={answers} revealed={revealed} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Sin la versión no hay preguntas: se muestra lo que llegó, con su identificador. */
export function RawAnswerList({
  answers,
}: {
  answers: Record<string, unknown>;
}) {
  return (
    <dl className="flex flex-col gap-3">
      {Object.entries(answers).map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="text-sm wrap-anywhere text-muted-foreground">
            {key.replaceAll("_", " ")}
          </dt>
          <dd className={TEXT}>{formatAnswer(undefined, value)}</dd>
        </div>
      ))}
    </dl>
  );
}
