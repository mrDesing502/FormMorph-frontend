import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { AnalysisResults } from './analysis-results';
import { AnalysisSkeleton, FormNotFound, Unpublished, VersionNotFound } from './analysis-states';
import { CompareSection } from './compare/compare-section';
import { useAnalysisStats, useGranularity } from './use-analysis-stats';
import { ApiError, errorMessage } from '@/api/errors';
import { formOptions, versionOptions, versionsOptions, type FormDetail } from '@/api/forms';
import { ErrorState } from '@/components/error-state';
import { ResponseFilters, useResponseFilters } from '@/components/filters';
import { PrivacyNote } from '@/components/stats/hidden-value';
import { SelectField } from '@/components/ui/select-field';
import { cn } from '@/lib/cn';

const hasCode = (error: unknown, code: string) => error instanceof ApiError && error.code === code;

function Analysis({ form }: { form: FormDetail }) {
  const filters = useResponseFilters();
  const { granularity, setGranularity } = useGranularity();
  const current = form.currentVersion;
  const number = filters.version ?? current;
  const versions = useInfiniteQuery(versionsOptions(form.id));
  const version = useQuery(versionOptions(form.id, number));
  const { query, stats, shown, blocked } = useAnalysisStats(form.id, number);
  const updating = query.isPlaceholderData;

  function results() {
    const error = version.error ?? query.error;
    if (hasCode(error, 'VERSION_NOT_FOUND')) {
      return <VersionNotFound onReset={() => filters.setVersion(undefined)} />;
    }
    if (hasCode(error, 'NOT_FOUND')) return <FormNotFound />;
    if (blocked) {
      return (
        <p className="text-muted-foreground">Corrige las fechas para ver los resultados.</p>
      );
    }
    if (version.data && stats && shown) {
      return (
        <AnalysisResults
          formId={form.id}
          stats={stats}
          fields={version.data.fields}
          anonymous={form.anonymous}
          shown={shown}
          oldVersion={shown.version !== current}
          onClear={filters.clear}
        />
      );
    }
    if (error) {
      return (
        <ErrorState
          title="No pudimos cargar el análisis"
          description={errorMessage(error)}
          action={{
            onClick: () => {
              if (version.isError) void version.refetch();
              if (query.isError) void query.refetch();
            },
            loading: version.isFetching || query.isFetching,
          }}
        />
      );
    }
    return <AnalysisSkeleton />;
  }

  return (
    <>
      {form.anonymous && <PrivacyNote />}
      <div className="flex min-w-0 flex-col gap-2">
        <ResponseFilters
          versions={versions.data?.pages.flatMap((page) => page.items.map((v) => v.version)) ?? []}
          defaultVersionLabel={`Versión actual (${current})`}
          loadingVersions={versions.isLoading}
        >
          <SelectField
            label="Agrupar por"
            value={granularity}
            onValueChange={(value) => setGranularity(value === 'week' ? 'week' : 'day')}
            options={[
              { value: 'day', label: 'Día' },
              { value: 'week', label: 'Semana' },
            ]}
          />
        </ResponseFilters>
        <p className="text-sm text-muted-foreground">
          Estás viendo la versión {number}
          {number === current ? ' (actual)' : ''}. Cada versión se analiza por separado: nunca se
          mezclan.
        </p>
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:sr-only">
        {updating ? 'Actualizando resultados…' : ''}
      </p>
      <div
        aria-busy={updating || undefined}
        className={cn('min-w-0 transition-opacity duration-fast', updating && 'opacity-60')}
      >
        {results()}
      </div>
      <CompareSection formId={form.id} />
    </>
  );
}

function Screen({ id }: { id: string }) {
  const form = useQuery(formOptions(id));

  function content() {
    if (form.data) {
      return form.data.currentVersion === 0 ? (
        <Unpublished formId={id} />
      ) : (
        <Analysis form={form.data} />
      );
    }
    if (!form.isError) return <AnalysisSkeleton />;
    if (hasCode(form.error, 'NOT_FOUND')) return <FormNotFound />;
    return (
      <ErrorState
        title="No pudimos cargar el análisis"
        description={errorMessage(form.error)}
        action={{ onClick: () => void form.refetch(), loading: form.isFetching }}
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-2xl font-bold">Análisis</h1>
      {content()}
    </div>
  );
}

export function Component() {
  const { id = '' } = useParams();
  // La `key` impide que las cifras de un formulario se vean en otro.
  return <Screen key={id} id={id} />;
}
