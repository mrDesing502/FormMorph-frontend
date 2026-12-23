import { Ban } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime } from '@/lib/dates';
import { RevokeKey } from './revoke-key';
import type { ApiKey } from './schema';

export function KeyCard({
  apiKey,
  scopeLabels,
  onRevoke,
}: {
  apiKey: ApiKey;
  scopeLabels: Readonly<Record<string, string>>;
  onRevoke: (id: string) => Promise<unknown>;
}) {
  const { id, name, prefix, scopes, createdAt, lastUsedAt, revokedAt } = apiKey;
  const revoked = revokedAt !== null;

  // Al revocar desaparece su botón: el foco pasa al nombre de la clave.
  const heading = useRef<HTMLHeadingElement>(null);
  const wasRevoked = useRef(revoked);
  useEffect(() => {
    if (revoked && !wasRevoked.current) heading.current?.focus();
    wasRevoked.current = revoked;
  }, [revoked]);

  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-card border border-foreground/10 p-4',
        revoked ? 'bg-muted' : 'elevation-rest bg-card',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 ref={heading} tabIndex={-1} className="min-w-0 rounded-control text-lg break-words">
          {name}
        </h2>
        {revoked ? (
          <Badge icon={Ban} className="border border-control-border">
            Revocada
          </Badge>
        ) : (
          <Badge tone="success">Activa</Badge>
        )}
      </div>
      <p className="text-sm break-all">
        Empieza con <code>{prefix}…</code>
      </p>
      <ul aria-label={`Permisos de ${name}`} className="flex flex-wrap gap-2 text-sm">
        {scopes.map((scope) => (
          <li key={scope} className="rounded-control border px-2 py-1">
            {scopeLabels[scope] ?? scope}
          </li>
        ))}
      </ul>
      <p className="text-sm tabular-nums">
        Creada: {formatDate(createdAt)} ·{' '}
        {lastUsedAt === null ? 'Nunca usada' : `Último uso: ${formatDateTime(lastUsedAt)}`}
        {revokedAt !== null && ` · Revocada: ${formatDate(revokedAt)}`}
      </p>
      {!revoked && <RevokeKey name={name} onRevoke={() => onRevoke(id)} />}
    </li>
  );
}
