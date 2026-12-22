import {
  Circle,
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'error' | 'data';

const TONES: Record<BadgeTone, { Icon: LucideIcon; className: string }> = {
  neutral: { Icon: Circle, className: 'bg-muted text-foreground' },
  success: { Icon: CircleCheck, className: 'bg-primary text-on-primary' },
  warning: { Icon: TriangleAlert, className: 'bg-warning text-on-warning' },
  error: { Icon: CircleAlert, className: 'bg-destructive text-on-destructive' },
  data: { Icon: Info, className: 'bg-data text-on-data' },
};

/** Etiqueta de estado: siempre icono y texto, no solo color. */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: {
  tone?: BadgeTone;
  icon?: LucideIcon;
  children: string;
  className?: string;
}) {
  const { Icon: DefaultIcon, className: toneClass } = TONES[tone];
  const Icon = icon ?? DefaultIcon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-control px-2 py-1 text-xs font-semibold',
        toneClass,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {children}
    </span>
  );
}
