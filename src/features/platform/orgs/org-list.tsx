import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/cn';
import type { Org } from './api';
import { StatusBadge } from './status-badge';

export const rowId = (id: string) => `org-${id}`;

export function OrgList({
  orgs,
  selectedId,
  onSelect,
}: {
  orgs: Org[];
  selectedId: string | undefined;
  onSelect: (org: Org) => void;
}) {
  return (
    <ul aria-label="Organizaciones" className="flex min-w-0 flex-col gap-2">
      {orgs.map((org) => (
        <li key={org.id}>
          <button
            type="button"
            id={rowId(org.id)}
            aria-current={org.id === selectedId || undefined}
            onClick={() => onSelect(org)}
            className={cn(
              'flex min-h-11 w-full min-w-0 cursor-pointer flex-col items-start gap-1 rounded-card border border-foreground/10 bg-card p-4 text-left hover:bg-muted',
              org.id === selectedId && 'border-primary bg-muted',
            )}
          >
            <span className="w-full font-semibold wrap-anywhere">{org.orgName}</span>
            <span className="w-full text-sm text-muted-foreground wrap-anywhere">
              {org.industry} · {formatDate(org.createdAt)}
            </span>
            <StatusBadge status={org.status} />
          </button>
        </li>
      ))}
    </ul>
  );
}
