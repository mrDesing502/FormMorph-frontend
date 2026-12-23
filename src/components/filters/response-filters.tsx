import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { isFilterDay, useResponseFilters } from '@/components/filters/use-response-filters';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';

// Radix no admite una opción con valor vacío.
const NO_VERSION = 'sin-elegir';

export interface ResponseFiltersProps {
  versions: readonly number[];
  /** Texto de la opción sin elegir: «Versión actual», «Todas las versiones»… */
  defaultVersionLabel: string;
  loadingVersions?: boolean;
  /** Controles propios de cada pantalla. */
  children?: ReactNode;
}

export function ResponseFilters({
  versions,
  defaultVersionLabel,
  loadingVersions,
  children,
}: ResponseFiltersProps) {
  const filters = useResponseFilters();
  const { version } = filters;
  // Volver a montar las fechas al quitar filtros borra también lo que quedó a medio escribir.
  const [clears, setClears] = useState(0);
  // Una versión de la URL que aún no está en la lista se sigue viendo.
  const shown =
    version === undefined || versions.includes(version) ? versions : [version, ...versions];

  return (
    <div
      role="group"
      aria-label="Filtros"
      className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <SelectField
        label="Versión"
        loading={loadingVersions}
        value={version?.toString() ?? NO_VERSION}
        onValueChange={(value) =>
          filters.setVersion(value === NO_VERSION ? undefined : Number(value))
        }
        options={[
          { value: NO_VERSION, label: defaultVersionLabel },
          ...shown.map((number) => ({ value: String(number), label: `Versión ${number}` })),
        ]}
      />
      <DateField
        key={`desde-${clears}`}
        label="Desde"
        value={filters.desde}
        onCommit={filters.setDesde}
      />
      <DateField
        key={`hasta-${clears}`}
        label="Hasta"
        error={filters.rangeError}
        value={filters.hasta}
        onCommit={filters.setHasta}
      />
      {children}
      {filters.hasFilters && (
        <Button
          variant="secondary"
          className="justify-self-start self-end"
          onClick={() => {
            setClears((count) => count + 1);
            filters.clear();
          }}
        >
          <X aria-hidden="true" className="size-4" />
          Quitar filtros
        </Button>
      )}
    </div>
  );
}

/**
 * El input guarda lo que se teclea; a la URL solo llegan fechas completas (o el borrado).
 * Cada navegación vuelve a mostrar lo que dice la URL: atrás, adelante o quitar filtros.
 */
function DateField({
  value,
  onCommit,
  error,
  ...props
}: {
  label: string;
  error?: string;
  value: string;
  onCommit: (value: string) => void;
}) {
  const { key } = useLocation();
  const [draft, setDraft] = useState({ key, text: value });
  // Solo al salir del campo: mientras se teclea, el año siempre está a medias.
  const [unapplied, setUnapplied] = useState(false);
  if (draft.key !== key) {
    setDraft({ key, text: value });
    setUnapplied(false);
  }

  return (
    <TextField
      {...props}
      error={unapplied ? 'Escribe una fecha completa, entre 2000 y 2100.' : error}
      type="date"
      min="2000-01-01"
      max="2100-12-31"
      value={draft.text}
      onChange={(event) => {
        const text = event.target.value;
        setDraft({ key, text });
        setUnapplied(false);
        if (text === '' || isFilterDay(text)) onCommit(text);
      }}
      onBlur={(event) => {
        const { value: text, validity } = event.target;
        setUnapplied(validity.badInput || (text !== '' && !isFilterDay(text)));
      }}
    />
  );
}
