import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { errorMessage } from '@/api/errors';
import { formOptions } from '@/api/forms';
import { ErrorState } from '@/components/error-state';
import { useResponseFilters } from '@/components/filters';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useCan } from '@/components/use-can';
import { ExportPanel } from './export-panel';

const PARAM = 'segmento';

/** Exportar contactos. `?segmento=<id>` abre el diálogo con ese filtro; nada se exporta solo. */
export function ExportButton({ formId }: { formId: string }) {
  const can = useCan();
  return can('contacts.export') ? <ExportDialog key={formId} formId={formId} /> : null;
}

function ExportDialog({ formId }: { formId: string }) {
  const form = useQuery(formOptions(formId));
  const [params, setParams] = useSearchParams();
  const [opened, setOpened] = useState(false);
  const requested = params.get(PARAM);
  const filters = useResponseFilters();

  // Sin versión publicada no hay respuestas que exportar.
  if (form.data ? form.data.currentVersion === 0 : !form.isError) return null;

  function handleOpenChange(open: boolean) {
    setOpened(open);
    if (open || requested === null) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(PARAM);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <Dialog open={opened || requested !== null} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Download aria-hidden="true" className="size-4" />
          Exportar contactos
        </Button>
      </DialogTrigger>
      <DialogContent title="Exportar contactos">
        {!form.data ? (
          <ErrorState
            description={errorMessage(form.error)}
            action={{ onClick: () => void form.refetch(), loading: form.isFetching }}
          />
        ) : form.data.anonymous ? (
          <p>
            Este formulario es anónimo: no guarda quién respondió, así que no hay contactos para
            exportar.
          </p>
        ) : (
          <ExportPanel
            key={requested}
            formId={formId}
            currentVersion={form.data.currentVersion}
            requested={requested}
            filteredVersion={filters.version}
            datesFiltered={Boolean(filters.desde || filters.hasta)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
