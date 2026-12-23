import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { platformKeys } from '@/api/query-keys';
import type { Template } from '@/api/templates';
import { buttonVariants } from '@/components/ui/button-variants';
import { templateListOptions, useTemplateActions } from './data';
import { IndustryFilter } from './industry-filter';
import { LIST_PATH } from './template-editor';
import { TemplateList } from './template-list';

const PARAM = 'industria';
type Pages = InfiniteData<{ items: Template[] }>;

/** El backend rechaza industrias fuera de 2 a 80 caracteres: una URL así se ignora. */
function readIndustry(params: URLSearchParams): string | undefined {
  const value = params.get(PARAM)?.trim();
  return value && value.length >= 2 && value.length <= 80 ? value : undefined;
}

export function Component() {
  const [params, setParams] = useSearchParams();
  const industry = readIndustry(params);
  // Sin endpoint de industrias: las opciones salen de la lista sin filtro.
  const all = useInfiniteQuery(templateListOptions());
  const query = useInfiniteQuery(templateListOptions(industry));
  const client = useQueryClient();
  const { remove } = useTemplateActions();
  const heading = useRef<HTMLHeadingElement>(null);
  const [deleted, setDeleted] = useState<string>();

  // La tarjeta borrada ya no está: el foco va al título, después de que el diálogo suelte el suyo.
  useEffect(() => {
    if (deleted === undefined) return;
    const timer = setTimeout(() => heading.current?.focus());
    return () => clearTimeout(timer);
  }, [deleted]);

  const loaded = all.data?.pages.flatMap((page) => page.items) ?? [];
  const industries = [
    ...new Set([...loaded.map((item) => item.industry), ...(industry ? [industry] : [])]),
  ].sort((a, b) => a.localeCompare(b, 'es'));

  function setIndustry(next: string | undefined) {
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next) updated.set(PARAM, next);
      else updated.delete(PARAM);
      return updated;
    });
  }

  async function deleteTemplate({ id, title }: Template) {
    await remove.mutateAsync(id);
    // Se quita ya, sin esperar a que la lista se vuelva a leer.
    client.setQueriesData<Pages>({ queryKey: platformKeys.templates() }, (data) =>
      data?.pages
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== id),
            })),
          }
        : data,
    );
    setDeleted(id);
    toast.success(`Borraste «${title}».`);
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="text-2xl">
          Plantillas
        </h1>
        <Link to={`${LIST_PATH}/nueva`} className={buttonVariants()}>
          <Plus aria-hidden="true" className="mr-2 size-4" />
          Nueva plantilla
        </Link>
      </div>
      {industries.length > 0 && (
        <IndustryFilter
          value={industry}
          industries={industries}
          partial={all.hasNextPage}
          onChange={setIndustry}
        />
      )}
      <TemplateList
        query={query}
        industry={industry}
        onClearFilter={() => setIndustry(undefined)}
        onDelete={deleteTemplate}
      />
    </div>
  );
}
