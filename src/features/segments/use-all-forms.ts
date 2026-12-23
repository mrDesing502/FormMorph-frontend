import { useInfiniteQuery } from '@tanstack/react-query';
import { formsListOptions } from '@/api/forms';

/** Los formularios cargados hasta ahora; el resto se pide por cursor. */
export function useAllForms() {
  const query = useInfiniteQuery(formsListOptions());
  return { query, forms: query.data?.pages.flatMap((page) => page.items) };
}

export type AllForms = ReturnType<typeof useAllForms>;
