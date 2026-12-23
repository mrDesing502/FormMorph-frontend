import { Ellipsis } from 'lucide-react';
import { useRef, useState } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router';
import type { NavItem } from '@/components/navigation/nav-items';
import { SIDE_LINK_CLASS } from '@/components/navigation/sidebar';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';

const ITEM_CLASS =
  'flex min-h-14 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-control text-xs font-semibold -outline-offset-2 transition-colors hover:bg-muted aria-[current]:bg-primary aria-[current]:text-on-primary';

/** Móvil y tablet: hasta 4 destinos y, si hay más, el panel «Más». */
export function BottomNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const navigated = useRef(false);
  const { pathname } = useLocation();
  const primary = items.filter((item) => !item.secondary).slice(0, 4);
  const rest = items.filter((item) => !primary.includes(item));
  const inRest = rest.some(({ to, end = false }) => matchPath({ path: to, end }, pathname));

  return (
    <nav
      aria-label="Principal"
      className="elevation-raised fixed inset-x-0 bottom-0 z-40 border-t px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {/* Con texto grande, los destinos pasan a otra fila en vez de cortarse. */}
      <ul className="mx-auto flex max-w-xl flex-wrap gap-1">
        {primary.map(({ to, label, Icon, end }) => (
          <li key={to} className="max-w-full flex-auto">
            <NavLink to={to} end={end ?? false} className={ITEM_CLASS}>
              <Icon aria-hidden="true" className="size-5" />
              <span className="max-w-full wrap-anywhere">{label}</span>
            </NavLink>
          </li>
        ))}
        {rest.length > 0 && (
          <li className="max-w-full flex-auto">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <button type="button" aria-current={inRest || undefined} className={cn(ITEM_CLASS)}>
                  <Ellipsis aria-hidden="true" className="size-5" />
                  Más
                </button>
              </SheetTrigger>
              <SheetContent
                title="Más"
                // Al navegar, el foco va al contenido y no vuelve al botón.
                onCloseAutoFocus={(event) => {
                  if (navigated.current) event.preventDefault();
                  navigated.current = false;
                }}
              >
                <ul className="flex flex-col gap-1">
                  {rest.map(({ to, label, Icon, end }) => (
                    <li key={to}>
                      <NavLink
                        to={to}
                        end={end ?? false}
                        className={SIDE_LINK_CLASS}
                        onClick={() => {
                          navigated.current = to !== pathname;
                          setOpen(false);
                        }}
                      >
                        <Icon aria-hidden="true" className="size-5 shrink-0" />
                        {label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </SheetContent>
            </Sheet>
          </li>
        )}
      </ul>
    </nav>
  );
}
