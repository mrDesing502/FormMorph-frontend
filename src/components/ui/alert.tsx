import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

const TONES: Record<AlertTone, { Icon: LucideIcon; box: string; icon: string }> = {
  info: { Icon: Info, box: 'border-data bg-card', icon: 'text-data' },
  success: { Icon: CircleCheck, box: 'border-primary bg-card', icon: 'text-primary' },
  warning: { Icon: TriangleAlert, box: 'border-warning bg-warning text-on-warning', icon: '' },
  error: { Icon: CircleAlert, box: 'border-destructive bg-card', icon: 'text-destructive' },
};

/** Aviso en línea. El de error se anuncia de inmediato. */
export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const { Icon, box, icon } = TONES[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-control border p-3 text-sm', box, className)}
    >
      <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', icon)} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
