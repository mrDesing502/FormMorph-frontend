import { Link, useLocation } from "react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import type { FieldDef } from "@/lib/form-schema";
import type { FormResponse } from "../api";
import { DuplicateBadge } from "../duplicate-badge";
import { summarize } from "../format";
import { useWide } from '@/components/use-wide';

function ResponseLink({ response }: { response: FormResponse }) {
  const { search } = useLocation();
  return (
    <Link
      to={`/app/respuestas/${encodeURIComponent(response.id)}`}
      // El detalle vuelve a la lista con estos filtros.
      state={{ search }}
      className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
    >
      {formatDateTime(response.submittedAt)}
    </Link>
  );
}

function Summary({
  response,
  fields,
}: {
  response: FormResponse;
  fields: readonly FieldDef[] | undefined;
}) {
  const items = summarize(response.answers, fields);
  if (items.length === 0) {
    return (
      <p className="text-muted-foreground">Sin respuestas para resumir.</p>
    );
  }
  return (
    <dl className="flex min-w-0 flex-col gap-1 text-sm">
      {items.map((item) => (
        <div key={item.key} className="min-w-0">
          <dt className="line-clamp-1 wrap-anywhere text-muted-foreground">
            {item.label}
          </dt>
          <dd className="line-clamp-2 wrap-anywhere">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ResponseList({
  responses,
  fields,
}: {
  responses: FormResponse[];
  fields: ReadonlyMap<number, readonly FieldDef[]>;
}) {
  const wide = useWide();

  if (wide) {
    return (
      <Table caption="Respuestas" captionHidden className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-56">Fecha y hora</TableHead>
            <TableHead className="w-28">Versión</TableHead>
            <TableHead>Resumen</TableHead>
            <TableHead className="w-48">Aviso</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {responses.map((response) => (
            <TableRow key={response.id}>
              <TableCell>
                <ResponseLink response={response} />
              </TableCell>
              <TableCell className="tabular-nums">
                Versión {response.version}
              </TableCell>
              <TableCell>
                <Summary
                  response={response}
                  fields={fields.get(response.version)}
                />
              </TableCell>
              <TableCell>
                {response.possibleDuplicate && <DuplicateBadge />}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {responses.map((response) => (
        <li
          key={response.id}
          className="elevation-rest flex min-w-0 flex-col gap-2 rounded-card border border-foreground/10 bg-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ResponseLink response={response} />
            <span className="text-sm text-muted-foreground">
              Versión {response.version}
            </span>
          </div>
          {response.possibleDuplicate && (
            <div>
              <DuplicateBadge />
            </div>
          )}
          <Summary response={response} fields={fields.get(response.version)} />
        </li>
      ))}
    </ul>
  );
}
