import { useMatches } from 'react-router';
import { z } from 'zod';

const handleSchema = z.object({ title: z.string() });

/** `handle.title` de la ruta más profunda que lo declare. */
export function useRouteTitle(): string | undefined {
  const titles = useMatches().flatMap((match) => {
    const parsed = handleSchema.safeParse(match.handle);
    return parsed.success ? [parsed.data.title] : [];
  });
  return titles.at(-1);
}
