import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button-variants';
import { formatDateTime } from '@/lib/dates';
import type { VersionSummary } from '../api';
import { compareSearch, viewSearch } from './selection';

const FOCUS_PANEL = { focusPanel: true };
const ACTION = buttonVariants({ variant: 'secondary', size: 'sm' });

export function Timeline({
  versions,
  latest,
  viewing,
}: {
  versions: readonly VersionSummary[];
  latest: number;
  viewing: number | undefined;
}) {
  return (
    <ol className="ml-2 flex flex-col border-l-2 border-primary">
      {versions.map(({ id, version, publishedAt }) => (
        <li key={id} className="relative flex flex-col gap-2 pb-6 pl-5 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute top-1.5 -left-[7px] size-3 rounded-full bg-primary"
          />
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base">Versión {version}</h3>
            {version === latest && <Badge tone="success">Actual</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            Publicada el <time dateTime={publishedAt}>{formatDateTime(publishedAt)}</time>
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              to={{ search: viewSearch(version) }}
              aria-label={`Ver preguntas de la versión ${version}`}
              state={FOCUS_PANEL}
              aria-current={viewing === version ? 'true' : undefined}
              className={ACTION}
            >
              Ver preguntas
            </Link>
            {version > 1 && (
              <Link
                to={{ search: compareSearch(version - 1, version) }}
                aria-label={`Ver cambios de la versión ${version}`}
                state={FOCUS_PANEL}
                className={ACTION}
              >
                Ver cambios
              </Link>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
