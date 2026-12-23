import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiRequestFile } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { errorMessage, InvalidResponseError } from '@/api/errors';
import { versionOptions, versionsOptions } from '@/api/forms';
import { segmentsListOptions } from '@/api/segments';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogFooter } from '@/components/ui/dialog';
import { SelectField } from '@/components/ui/select-field';
import { describeCondition } from '@/lib/describe-condition';
import { downloadCsv, fileName, hasDataRows } from './csv';
import { exportErrorMessage } from './export-error';

const NO_FILTER = 'none';
const optionValue = (id: string) => `s:${id}`;

type Result =
  | { kind: 'idle' | 'loading' | 'empty' }
  | { kind: 'done'; name: string }
  | { kind: 'error'; message: string };

export function ExportPanel({
  formId,
  currentVersion,
  requested,
  filteredVersion,
  datesFiltered,
}: {
  formId: string;
  currentVersion: number;
  requested: string | null;
  /** La versión elegida en los filtros de la pantalla; puede venir de una URL escrita a mano. */
  filteredVersion: number | undefined;
  datesFiltered: boolean;
}) {
  const initialVersion =
    filteredVersion !== undefined && filteredVersion <= currentVersion
      ? filteredVersion
      : currentVersion;
  const [version, setVersion] = useState(initialVersion);
  const [choice, setChoice] = useState(requested === null ? NO_FILTER : optionValue(requested));
  // Solo estado de la pantalla: el CSV nunca entra aquí ni en la caché de TanStack Query.
  const [result, setResult] = useState<Result>({ kind: 'idle' });
  const running = useRef<AbortController | null>(null);

  const versions = useInfiniteQuery(versionsOptions(formId));
  const segments = useInfiniteQuery(segmentsListOptions(formId));
  const detail = useQuery(versionOptions(formId, version));

  const segmentList = segments.data?.pages.flatMap((page) => page.items) ?? [];
  const segment = segmentList.find((item) => optionValue(item.id) === choice);
  const unresolved = choice !== NO_FILTER && !segment;
  const searching = unresolved && !segments.isError && (segments.isPending || segments.hasNextPage);
  const missing = unresolved && !segments.isError && !searching;

  // El filtro pedido puede estar en una página que todavía no se cargó.
  const { hasNextPage, isFetching, isError, fetchNextPage } = segments;
  useEffect(() => {
    if (unresolved && hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [unresolved, hasNextPage, isFetching, isError, fetchNextPage]);

  // Cerrar el diálogo desmonta el panel y cancela la petición.
  useEffect(() => () => running.current?.abort(), []);

  const numbers = new Set([
    currentVersion,
    version,
    ...(versions.data?.pages.flatMap((page) => page.items.map((item) => item.version)) ?? []),
  ]);
  const versionChoices = [...numbers]
    .sort((a, b) => b - a)
    .map((number) => ({
      value: String(number),
      label: number === currentVersion ? `Versión ${number} (actual)` : `Versión ${number}`,
    }));

  const loading = result.kind === 'loading';

  async function exportFile() {
    // Cada exportación queda registrada: un doble clic no puede mandar dos.
    if (running.current || unresolved) return;
    const controller = new AbortController();
    running.current = controller;
    setResult({ kind: 'loading' });
    try {
      const { text, disposition } = await apiRequestFile(endpoints.exportContacts, {
        params: { id: formId },
        body: { version, segment: segment?.segment },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!text.trim()) throw new InvalidResponseError(200);
      if (!hasDataRows(text)) {
        setResult({ kind: 'empty' });
        return;
      }
      const name = fileName(disposition, `contactos-${formId}-v${version}.csv`);
      downloadCsv(text, name);
      setResult({ kind: 'done', name });
    } catch (error) {
      if (!controller.signal.aborted) {
        setResult({ kind: 'error', message: exportErrorMessage(error) });
      }
    } finally {
      running.current = null;
    }
  }

  return (
    <>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Solo salen las personas que aceptaron recibir información de marketing.</li>
        <li>
          El archivo incluye datos personales y sensibles <strong>sin protección</strong>. Guárdalo
          en un lugar seguro y compártelo solo con quien deba verlo.
        </li>
        <li>La exportación queda registrada con tu nombre.</li>
      </ul>

      {datesFiltered && (
        <Alert tone="info">
          Las fechas no se aplican al exportar: el archivo incluye respuestas de cualquier fecha.
        </Alert>
      )}

      <SelectField
        label="Versión"
        value={String(version)}
        options={versionChoices}
        disabled={loading}
        onValueChange={(value) => {
          setVersion(Number(value));
          setResult({ kind: 'idle' });
        }}
      />
      {versions.isError && (
        <Retry
          message={`No pudimos cargar las versiones. ${errorMessage(versions.error)}`}
          onClick={() => void versions.refetch()}
        />
      )}
      {versions.hasNextPage && (
        <Button
          variant="ghost"
          loading={versions.isFetchingNextPage}
          onClick={() => void versions.fetchNextPage()}
        >
          Ver versiones anteriores
        </Button>
      )}

      <SelectField
        label="Filtro guardado (opcional)"
        value={choice}
        options={[
          { value: NO_FILTER, label: 'Sin filtro' },
          ...segmentList.map((item) => ({ value: optionValue(item.id), label: item.name })),
        ]}
        loading={searching}
        disabled={loading}
        onValueChange={(value) => {
          setChoice(value);
          setResult({ kind: 'idle' });
        }}
      />
      {segments.isError && (
        <Retry
          message={`No pudimos cargar los filtros. ${errorMessage(segments.error)}`}
          onClick={() => void (segments.data ? segments.fetchNextPage() : segments.refetch())}
        />
      )}
      {missing && (
        <Alert tone="warning">
          No encontramos el filtro que pediste; puede que ya no exista. Elige otro o «Sin filtro»
          para continuar.
        </Alert>
      )}
      {!unresolved && segments.hasNextPage && (
        <Button
          variant="ghost"
          loading={segments.isFetchingNextPage}
          onClick={() => void segments.fetchNextPage()}
        >
          Ver más filtros
        </Button>
      )}
      {segment && (
        <p className="text-sm break-words text-muted-foreground">
          {detail.data
            ? describeCondition(segment.segment, detail.data.fields)
            : detail.isError
              ? 'No pudimos cargar las preguntas para describir este filtro.'
              : 'Cargando la condición…'}
        </p>
      )}

      {result.kind === 'error' && <Alert tone="error">{result.message}</Alert>}
      {result.kind === 'empty' && (
        <Alert tone="info">
          {segment
            ? 'Nadie que cumpla este filtro aceptó marketing, así que no hay archivo para descargar.'
            : 'Nadie en esta versión aceptó marketing, así que no hay archivo para descargar.'}
        </Alert>
      )}
      {result.kind === 'done' && <Alert tone="success">Descargamos {result.name}.</Alert>}

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="secondary">{result.kind === 'done' ? 'Listo' : 'Cancelar'}</Button>
        </DialogClose>
        <Button
          loading={loading}
          disabled={unresolved}
          // El segundo clic de un doble clic no exporta, aunque la primera ya haya terminado.
          onClick={(event) => {
            if (event.detail <= 1) void exportFile();
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          Descargar CSV
        </Button>
      </DialogFooter>
    </>
  );
}

function Retry({ message, onClick }: { message: string; onClick: () => void }) {
  return (
    <Alert tone="error">
      <p>{message}</p>
      <Button variant="secondary" onClick={onClick}>
        Reintentar
      </Button>
    </Alert>
  );
}
