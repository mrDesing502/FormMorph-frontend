import { Ban, CircleCheck, CircleX, Clock, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import type { PlatformStats } from './stats-api';

type Status = keyof PlatformStats['orgsByStatus'];

// Las pendientes van primero: son las que piden una decisión.
const CARDS: { status: Status; label: string; Icon: LucideIcon }[] = [
  { status: 'pending', label: 'Pendientes', Icon: Clock },
  { status: 'active', label: 'Activas', Icon: CircleCheck },
  { status: 'suspended', label: 'Suspendidas', Icon: Ban },
  { status: 'rejected', label: 'Rechazadas', Icon: CircleX },
];

export function StatusCards({ counts }: { counts: PlatformStats['orgsByStatus'] }) {
  return (
    <section aria-labelledby="platform-statuses" className="flex flex-col gap-2">
      <h2 id="platform-statuses" className="text-lg">
        Organizaciones
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CARDS.map(({ status, label, Icon }) => {
          const urgent = status === 'pending' && counts.pending > 0;
          return (
            <li key={status} className="min-w-0">
              <Link
                to={`/plataforma/organizaciones?estado=${status}`}
                className={cn(
                  'elevation-rest flex h-full min-h-11 flex-col gap-1 rounded-card border p-4',
                  urgent ? 'border-warning bg-warning text-on-warning' : 'bg-card hover:bg-muted',
                )}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </span>
                <span className="font-display text-3xl font-bold tabular-nums">
                  {counts[status]}
                </span>
                {urgent && <span className="text-sm font-semibold">Por revisar</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
