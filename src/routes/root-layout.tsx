import { useEffect, useRef, type MouseEvent } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useRouteTitle } from '@/routes/use-route-title';

const focusContent = () => document.getElementById('contenido')?.focus({ preventScroll: true });

function skipToContent(event: MouseEvent) {
  // Sin tocar la URL: el enrutador no debe ver un cambio de hash.
  event.preventDefault();
  const content = document.getElementById('contenido');
  content?.focus();
  content?.scrollIntoView?.();
}

export function RootLayout() {
  const { pathname } = useLocation();
  const title = useRouteTitle();
  const previous = useRef(pathname);

  useEffect(() => {
    document.title = title ? `${title} · FormMorph` : 'FormMorph';
  }, [title]);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    focusContent();
  }, [pathname]);

  return (
    <>
      <a
        href="#contenido"
        onClick={skipToContent}
        className="sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded-control focus:bg-primary focus:px-4 focus:py-3 focus:font-semibold focus:text-on-primary"
      >
        Saltar al contenido
      </a>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
