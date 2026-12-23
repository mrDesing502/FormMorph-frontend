import { NavLink } from 'react-router';
import type { NavItem } from '@/components/navigation/nav-items';

export const SIDE_LINK_CLASS =
  'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-on-primary';

/** Desde 1024 px. */
export function Sidebar({ items }: { items: NavItem[] }) {
  return (
    <div className="hidden w-60 shrink-0 border-r lg:block">
      <nav aria-label="Principal" className="sticky top-0 p-3">
        <ul className="flex flex-col gap-1">
          {items.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end ?? false} className={SIDE_LINK_CLASS}>
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
