import { SearchX } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button-variants';

export function NotFound() {
  return (
    <EmptyState
      titleAs="h1"
      icon={SearchX}
      title="Página no encontrada"
      description="El enlace está mal escrito o la página ya no existe."
      action={
        <Link to="/" className={buttonVariants({ variant: 'secondary' })}>
          Ir al inicio
        </Link>
      }
    />
  );
}
