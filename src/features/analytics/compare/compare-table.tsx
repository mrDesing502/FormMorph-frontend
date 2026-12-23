import type { Group } from "@/features/analytics/compare/compare-model";
import type { Cell } from "@/features/analytics/compare/compare-model";
import { HiddenValue } from "@/components/stats/hidden-value";
import { Alert } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FIELD_TYPES } from "@/lib/field-types";

const STICKY = "sticky left-0 bg-card";

/** Barra de un solo color: la versión la dice la columna, no el color. */
function CellContent({ cell }: { cell: Cell }) {
  if (cell.kind === "hidden") return <HiddenValue />;
  if (cell.kind === "note")
    return <span className="text-muted-foreground">{cell.text}</span>;
  return (
    <span className="flex flex-col gap-1">
      <span className="font-semibold tabular-nums">{cell.text}</span>
      {cell.share !== undefined && (
        <span
          aria-hidden="true"
          className="block h-2 overflow-hidden rounded-control bg-muted"
        >
          <span
            className="block h-full bg-chart-1"
            style={{ width: `${cell.share * 100}%` }}
          />
        </span>
      )}
      {cell.detail && (
        <span className="text-xs text-muted-foreground">{cell.detail}</span>
      )}
    </span>
  );
}

export function CompareTable({
  group,
  label,
  showType,
}: {
  group: Group;
  label: string;
  /** Cuando la pregunta cambió de tipo hay varias tablas y cada una dice el suyo. */
  showType: boolean;
}) {
  const caption = showType
    ? `${label} · ${FIELD_TYPES[group.type].name}`
    : label;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {group.warning && <Alert tone="warning">{group.warning}</Alert>}
      <Table caption={caption}>
        <TableHeader>
          <TableRow>
            <TableHead className={STICKY}>Dato</TableHead>
            {group.versions.map((version) => (
              <TableHead key={version} className="min-w-28 whitespace-nowrap">
                Versión {version}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {group.rows.map((row) => (
            <TableRow key={row.key}>
              <TableHead
                scope="row"
                className={`${STICKY} max-w-36 min-w-28 text-foreground wrap-anywhere`}
              >
                {row.label}
              </TableHead>
              {row.cells.map((cell, i) => (
                <TableCell key={group.versions[i]} className="align-top">
                  <CellContent cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
