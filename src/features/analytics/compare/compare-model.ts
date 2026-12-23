/** Convierte la comparación de la API en tablas. No calcula diferencias ni sumas sobre datos ocultos. */
import type { VersionComparison } from "@/api/stats";
import {
  formatNps,
  formatNumber,
  formatPercent,
} from "@/components/stats/format";
import type { FieldDef, FieldType } from "@/lib/form-schema";
import type { FieldStat } from "@/lib/stats";

export const MIN_VERSIONS = 2;
export const MAX_VERSIONS = 10;

/** Campos de una versión publicada elegida. */
export interface VersionFields {
  version: number;
  fields: readonly FieldDef[];
}

export type Cell =
  | { kind: "value"; text: string; detail?: string; share?: number }
  | { kind: "hidden" }
  | { kind: "note"; text: string };

export interface Row {
  key: string;
  label: string;
  cells: Cell[];
}

/** Una tabla por tipo de pregunta: tipos distintos no se comparan entre sí. */
export interface Group {
  type: FieldType;
  versions: number[];
  rows: Row[];
  warning?: string;
}

/** Preguntas no sensibles de las versiones, con la etiqueta de la más nueva. */
export function comparableFields(versions: readonly VersionFields[]) {
  const labels = new Map<string, string>();
  for (const { fields } of [...versions].sort(
    (a, b) => b.version - a.version,
  )) {
    for (const { fieldKey, label, sensitive } of fields) {
      if (!sensitive && !labels.has(fieldKey)) labels.set(fieldKey, label);
    }
  }
  return [...labels].map(([fieldKey, label]) => ({ fieldKey, label }));
}

interface Column {
  version: number;
  field: FieldDef | undefined;
  result: VersionComparison["versions"][number] | undefined;
}

const HIDDEN: Cell = { kind: "hidden" };
const note = (text: string): Cell => ({ kind: "note", text });
const value = (
  text: string,
  extra: { detail?: string; share?: number } = {},
): Cell => ({
  kind: "value",
  text,
  ...extra,
});

/** Sin respuestas no hay porcentaje: «0 %» diría que alguien pudo elegirlo y no lo hizo. */
const NO_ANSWERS = note("Sin respuestas");

function portion(count: number, whole: number): Cell {
  if (whole <= 0) return NO_ANSWERS;
  return value(formatPercent(count, whole), {
    detail: `${count} ${count === 1 ? "respuesta" : "respuestas"}`,
    share: Math.min(1, count / whole),
  });
}

/** Primero lo que se sabe por la versión; luego, lo que la privacidad permite publicar. */
function statCell(
  { field, result }: Column,
  anonymous: boolean,
  read: (stat: FieldStat, field: FieldDef, total: number) => Cell | undefined,
): Cell {
  if (!field) return note("No estaba en esta versión");
  if (field.sensitive) return note("Era un dato sensible: no se analiza");
  if (result?.suppressed) return HIDDEN;
  if (!result?.stat) {
    if (anonymous) return HIDDEN;
    return result?.total === 0 ? NO_ANSWERS : note("Sin datos");
  }
  return read(result.stat, field, result.total) ?? note("Sin datos");
}

function optionsOf(field: FieldDef): { key: string; label: string }[] {
  if (field.type === "yes_no") {
    return [
      { key: "true", label: "Sí" },
      { key: "false", label: "No" },
    ];
  }
  return field.type === "single_choice" || field.type === "multi_choice"
    ? field.options.map((option) => ({ key: option, label: option }))
    : [];
}

function rowsFor(
  type: FieldType,
  columns: Column[],
  anonymous: boolean,
): Row[] {
  const row = (
    key: string,
    label: string,
    read: (stat: FieldStat, field: FieldDef, total: number) => Cell | undefined,
  ): Row => ({
    key,
    label,
    cells: columns.map((column) => statCell(column, anonymous, read)),
  });

  switch (type) {
    case "single_choice":
    case "multi_choice":
    case "yes_no": {
      // Unión de opciones, en el orden de la versión más nueva. `Map`: hay nombres como «constructor».
      const union = new Map<string, string>();
      for (const { field } of [...columns].reverse()) {
        if (field?.type !== type || field.sensitive) continue;
        for (const { key, label } of optionsOf(field)) union.set(key, label);
      }
      return [...union].map(([key, label]) =>
        row(`opcion:${key}`, label, (stat, field, total) => {
          if (!optionsOf(field).some((option) => option.key === key)) {
            return note("No estaba en esta versión");
          }
          if (!("counts" in stat)) return undefined;
          if (Object.hasOwn(stat.counts, key))
            return portion(stat.counts[key] ?? 0, total);
          return anonymous ? HIDDEN : portion(0, total);
        }),
      );
    }
    case "number":
    case "scale":
      return [
        row("promedio", "Promedio", (stat) => {
          if (!("avg" in stat)) return undefined;
          return stat.avg === null
            ? note("Sin respuestas")
            : value(formatNumber(stat.avg));
        }),
      ];
    case "nps": {
      const group = (
        key: "detractors" | "passives" | "promoters",
        label: string,
      ) =>
        row(key, label, (stat) =>
          "nps" in stat
            ? portion(
                stat[key],
                stat.detractors + stat.passives + stat.promoters,
              )
            : undefined,
        );
      return [
        row("indice", "Índice NPS", (stat) => {
          if (!("nps" in stat)) return undefined;
          return stat.nps === null
            ? note("Sin respuestas")
            : value(formatNps(stat.nps));
        }),
        group("promoters", "Promotores (9 y 10)"),
        group("passives", "Pasivos (7 y 8)"),
        group("detractors", "Detractores (0 a 6)"),
      ];
    }
    default:
      return [
        row("tasa", "Tasa de respuesta", (stat, _field, total) => {
          if (!("answeredRate" in stat)) return undefined;
          return total === 0
            ? NO_ANSWERS
            : value(formatPercent(stat.answeredRate, 1), {
                share: stat.answeredRate,
              });
        }),
      ];
  }
}

function totalCell({ result }: Column): Cell {
  if (!result) return note("Sin datos");
  return result.suppressed ? HIDDEN : value(String(result.total));
}

/** Las versiones sin la pregunta acompañan a la tabla del tipo más reciente. */
export function compareGroups(
  fieldKey: string,
  versions: readonly VersionFields[],
  comparison: VersionComparison,
  anonymous: boolean,
): Group[] {
  const columns: Column[] = [...versions]
    .sort((a, b) => a.version - b.version)
    .map(({ version, fields }) => ({
      version,
      field: fields.find((field) => field.fieldKey === fieldKey),
      result: comparison.versions.find((item) => item.version === version),
    }));
  const typeOf = ({ field }: Column) =>
    field && !field.sensitive ? field.type : undefined;
  const types = [
    ...new Set(
      [...columns].reverse().flatMap((column) => typeOf(column) ?? []),
    ),
  ];

  return types.map((type, i) => {
    const own = columns.filter((column) => {
      const columnType = typeOf(column);
      return columnType === type || (i === 0 && columnType === undefined);
    });
    const ranges = new Set(
      own.flatMap(({ field }) =>
        field?.type === "scale" ? `${field.min}-${field.max}` : [],
      ),
    );
    return {
      type,
      versions: own.map((column) => column.version),
      rows: [
        ...rowsFor(type, own, anonymous),
        {
          key: "total",
          label: "Respuestas de la versión",
          cells: own.map(totalCell),
        },
      ],
      ...(ranges.size > 1 && {
        warning:
          "El rango de la escala cambió entre versiones: los promedios no son equivalentes.",
      }),
    };
  });
}
