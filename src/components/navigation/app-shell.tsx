import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BottomNav } from '@/components/navigation/bottom-nav';
import { HealthIndicator } from '@/components/navigation/health-indicator';
import type { NavItem } from '@/components/navigation/nav-items';
import { Sidebar } from '@/components/navigation/sidebar';
import { ThemeButton } from '@/components/navigation/theme-button';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** Sobre índigo: texto, hover y foco cambian para conservar el contraste. */
const DATA_BUTTON = 'text-on-data hover:not-disabled:bg-on-data/15 focus-visible:outline-on-data';

export function AppShell({
  tone,
  home,
  subtitle,
  items,
  onLogout,
  notice,
  children,
}: {
  tone: 'org' | 'platform';
  home: string;
  subtitle: string;
  items: NavItem[];
  onLogout: () => void;
  notice?: ReactNode;
  children: ReactNode;
}) {
  const platform = tone === 'platform';

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2',
          platform ? 'bg-data text-on-data' : 'border-b bg-card',
        )}
      >
        <Link
          to={home}
          className={cn(
            'flex min-h-11 flex-col justify-center rounded-control leading-tight',
            platform && 'focus-visible:outline-on-data',
          )}
        >
          <span className="font-display text-lg font-semibold">FormMorph</span>
          <span className={cn('text-xs', !platform && 'text-muted-foreground')}>{subtitle}</span>
        </Link>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-2">
          <HealthIndicator />
          <div className="flex items-center gap-1">
            <ThemeButton {...(platform ? { className: DATA_BUTTON } : {})} />
            <Button
              variant="ghost"
              size="sm"
              aria-label="Cerrar sesión"
              className={cn('min-w-11', platform && DATA_BUTTON)}
              onClick={onLogout}
            >
              <LogOut aria-hidden="true" className="size-5" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </Button>
          </div>
        </div>
      </header>
      <div className="flex min-w-0 flex-1">
        <Sidebar items={items} />
        {/* El margen inferior evita que la barra tape contenido o el foco. */}
        <main
          id="contenido"
          tabIndex={-1}
          className="min-w-0 flex-1 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:p-8 md:pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8 [&_*]:scroll-mb-24 lg:[&_*]:scroll-mb-0"
        >
          {notice}
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
