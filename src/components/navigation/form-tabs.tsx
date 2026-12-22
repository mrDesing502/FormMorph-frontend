import { useEffect, useRef } from 'react';
import { NavLink, useLocation, useParams } from 'react-router';
import { useCan } from '@/components/use-can';
import type { Capability } from '@/lib/permissions';

const TABS: { path: string; label: string; capability: Capability }[] = [
  { path: 'editar', label: 'Editar', capability: 'forms.write' },
  { path: 'versiones', label: 'Versiones', capability: 'forms.read' },
  { path: 'analisis', label: 'Análisis', capability: 'analytics.read' },
  { path: 'respuestas', label: 'Respuestas', capability: 'responses.read' },
  { path: 'compartir', label: 'Compartir', capability: 'forms.read' },
  { path: 'ajustes', label: 'Ajustes', capability: 'forms.write' },
];

export function FormTabs() {
  const allowed = useCan();
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);

  // En móvil la pestaña actual puede quedar fuera de la vista.
  useEffect(() => {
    list.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);

  return (
    <nav aria-label="Secciones del formulario" className="mb-6 min-w-0">
      <ul ref={list} className="flex gap-1 overflow-x-auto rounded-card bg-muted p-1">
        {TABS.filter((tab) => allowed(tab.capability)).map((tab) => (
          <li key={tab.path} className="shrink-0">
            <NavLink
              to={`/app/formularios/${encodeURIComponent(id)}/${tab.path}`}
              className="flex min-h-11 items-center rounded-control px-4 text-sm font-semibold -outline-offset-2 hover:bg-card aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
