import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { describeCondition } from '@/lib/describe-condition';
import { FIELD_FAMILIES, FIELD_TYPES } from '@/lib/field-types';
import type { FieldDef } from '@/lib/form-schema';
import { versionOptions } from '../api';
import { VersionLoadError } from './version-load-error';

function Limits({ field }: { field: FieldDef }) {
  if (field.type !== 'number' && field.type !== 'scale') return null;
  const parts = [
    field.min !== undefined && `Mínimo: ${field.min}`,
    field.max !== undefined && `Máximo: ${field.max}`,
  ].filter(Boolean);
  return parts.length ? <p>{parts.join(' · ')}</p> : null;
}

function Question({ field, fields }: { field: FieldDef; fields: readonly FieldDef[] }) {
  const { name, family, icon: Icon } = FIELD_TYPES[field.type];
  return (
    <li className="flex overflow-hidden rounded-card border border-foreground/10 bg-card">
      <span
        aria-hidden="true"
        className={cn('w-1.5 shrink-0', FIELD_FAMILIES[family].stripeClass)}
      />
      <div className="flex min-w-0 flex-col gap-2 p-4 text-sm wrap-anywhere">
        <p className="flex items-center gap-2 text-muted-foreground">
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {name}
        </p>
        <h3 className="text-base">{field.label}</h3>
        <div className="flex flex-wrap gap-2">
          <Badge>{field.required ? 'Obligatoria' : 'Opcional'}</Badge>
          {field.sensitive && (
            <Badge tone="warning" icon={Lock}>
              Dato sensible
            </Badge>
          )}
        </div>
        {'options' in field && (
          <ul aria-label="Opciones" className="list-disc pl-5">
            {field.options.map((option) => (
              <li key={option}>{option}</li>
            ))}
          </ul>
        )}
        <Limits field={field} />
        {field.visibleIf && <p>Se muestra: {describeCondition(field.visibleIf, fields)}</p>}
        {field.requiredIf && (
          <p>Es obligatoria: {describeCondition(field.requiredIf, fields)}</p>
        )}
      </div>
    </li>
  );
}

export function VersionContent({ formId, version }: { formId: string; version: number }) {
  const query = useQuery(versionOptions(formId, version));
  const { data } = query;

  return (
    <>
      <h2 className="text-xl">Preguntas de la versión {version}</h2>
      {data ? (
        <>
          <ol className="flex flex-col gap-3">
            {data.fields.map((field) => (
              <Question key={field.fieldKey} field={field} fields={data.fields} />
            ))}
          </ol>
          <h3 className="text-base">Texto de consentimiento</h3>
          <p className="text-sm wrap-anywhere whitespace-pre-line">
            {data.settings.consentText ?? 'Esta versión no tiene un texto propio.'}
          </p>
        </>
      ) : query.isError ? (
        <VersionLoadError
          version={version}
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SkeletonGroup label="Cargando la versión…">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-28 rounded-card" />
          ))}
        </SkeletonGroup>
      )}
    </>
  );
}
