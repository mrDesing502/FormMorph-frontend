import { useInfiniteQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { templatesListOptions } from './api';
import { cloneErrorMessage, isGone } from './clone-error';
import { IndustryFilter } from './industry-filter';
import { TemplateList } from './template-list';
import { useClone } from './use-clone';

const PARAM = 'industria';

/** El backend rechaza industrias fuera de 2 a 80 caracteres: una URL así se ignora. */
function readIndustry(params: URLSearchParams): string | undefined {
  const value = params.get(PARAM)?.trim();
  return value && value.length >= 2 && value.length <= 80 ? value : undefined;
}

export function Component() {
  const [params, setParams] = useSearchParams();
  const industry = readIndustry(params);
  // Sin endpoint de industrias: las opciones salen de la lista sin filtro, que queda en caché.
  const all = useInfiniteQuery(templatesListOptions());
  const query = useInfiniteQuery(templatesListOptions(industry));
  const clone = useClone();

  const loaded = all.data?.pages.flatMap((page) => page.items) ?? [];
  const industries = [
    ...new Set([...loaded.map((template) => template.industry), ...(industry ? [industry] : [])]),
  ].sort((a, b) => a.localeCompare(b, 'es'));

  function setIndustry(next: string | undefined) {
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next) updated.set(PARAM, next);
      else updated.delete(PARAM);
      return updated;
    });
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <h1 className="text-2xl">Plantillas</h1>
      {industries.length > 0 && (
        <IndustryFilter
          value={industry}
          industries={industries}
          complete={all.data !== undefined && !all.hasNextPage}
          loading={all.isPending}
          onChange={setIndustry}
        />
      )}
      {isGone(clone.error) && <Alert tone="error">{cloneErrorMessage(clone.error)}</Alert>}
      <TemplateList
        query={query}
        industry={industry}
        clone={clone}
        onClearFilter={() => setIndustry(undefined)}
      />
    </div>
  );
}
