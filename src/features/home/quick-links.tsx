import { FileText, Filter, LayoutTemplate, Plus, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { useCan } from '@/components/use-can';
import { cn } from '@/lib/cn';
import type { Capability } from '@/lib/permissions';

const LINKS: { to: string; label: string; Icon: LucideIcon; capability: Capability }[] = [
  // El diálogo de «Nuevo formulario» vive en la lista.
  { to: '/app/formularios', label: 'Crear formulario', Icon: Plus, capability: 'forms.write' },
  { to: '/app/formularios', label: 'Ver formularios', Icon: FileText, capability: 'forms.read' },
  { to: '/app/plantillas', label: 'Plantillas', Icon: LayoutTemplate, capability: 'templates.read' },
  { to: '/app/segmentos', label: 'Segmentos', Icon: Filter, capability: 'segments.read' },
];

/** `highlight`: «Crear» es la acción coral, salvo que la pantalla ya tenga otra. */
export function QuickLinks({ highlight }: { highlight: boolean }) {
  const can = useCan();

  return (
    <nav
      aria-labelledby="home-links"
      className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4"
    >
      <h2 id="home-links" className="text-lg">
        Accesos rápidos
      </h2>
      <ul className="flex flex-col gap-2">
        {LINKS.filter((link) => can(link.capability)).map(({ to, label, Icon, capability }) => (
          <li key={label}>
            <Link
              to={to}
              className={cn(
                buttonVariants({
                  variant: highlight && capability === 'forms.write' ? 'highlight' : 'secondary',
                }),
                'w-full justify-start gap-2',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
