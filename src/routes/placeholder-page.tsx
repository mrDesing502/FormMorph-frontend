import { Hammer } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { useRouteTitle } from '@/routes/use-route-title';

export function PlaceholderPage() {
  const title = useRouteTitle();
  return (
    <>
      <h1 className="text-2xl">{title}</h1>
      <EmptyState
        icon={Hammer}
        title="Esta pantalla todavía no está lista"
        description="La estamos construyendo."
      />
    </>
  );
}
