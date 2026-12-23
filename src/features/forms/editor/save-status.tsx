import {
  Check,
  CircleAlert,
  CloudAlert,
  LoaderCircle,
  Lock,
  PencilLine,
  RotateCw,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { ApiError, errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import type { SaveState } from './use-autosave';

const ICONS: Record<SaveState, LucideIcon> = {
  saved: Check,
  dirty: PencilLine,
  saving: LoaderCircle,
  invalid: CircleAlert,
  error: CloudAlert,
  expired: Lock,
  locked: Lock,
};

const HELP: Record<string, string> = {
  ANONYMOUS_SENSITIVE_FIELD: 'Quita la marca de dato sensible o desactiva el anonimato en Ajustes.',
  INVALID_CONDITION: 'Busca las preguntas con condición y revisa a cuál miran.',
};

function text(status: SaveState, invalidCount: number, error: unknown): string {
  switch (status) {
    case 'saved':
      return 'Guardado';
    case 'dirty':
      return 'Cambios sin guardar';
    case 'saving':
      return 'Guardando…';
    case 'invalid':
      if (invalidCount === 0) return 'Hay datos por corregir';
      return `Falta corregir ${invalidCount === 1 ? '1 pregunta' : `${invalidCount} preguntas`}`;
    case 'expired':
      return 'Sesión vencida: se guardará al volver a entrar';
    case 'locked':
      return 'Solo lectura';
    case 'error': {
      const help = error instanceof ApiError ? HELP[error.code] : undefined;
      return ['No se guardó.', errorMessage(error), help].filter(Boolean).join(' ');
    }
  }
}

export function SaveStatus({
  status,
  invalidCount,
  error,
  onRetry,
}: {
  status: SaveState;
  invalidCount: number;
  error: unknown;
  onRetry: () => void;
}) {
  const message = text(status, invalidCount, error);
  const problem = status === 'invalid' || status === 'error' || status === 'expired';
  // Solo se anuncian los problemas y su solución, no cada guardado.
  const [announced, setAnnounced] = useState('');
  let next = announced;
  if (problem || status === 'locked') next = message;
  else if (status === 'saved' && announced) next = 'Cambios guardados';
  if (next !== announced) setAnnounced(next);
  const Icon = ICONS[status];

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <p
        data-testid="estado-guardado"
        className={cn(
          'flex min-w-0 items-center gap-2 text-sm font-semibold',
          problem ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        <Icon
          aria-hidden="true"
          className={cn('size-4 shrink-0', status === 'saving' && 'animate-spin')}
        />
        {message}
      </p>
      {status === 'error' && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" className="size-4" />
          Reintentar
        </Button>
      )}
      <p aria-live="polite" className="sr-only">
        {announced}
      </p>
    </div>
  );
}
