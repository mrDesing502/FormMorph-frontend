import { useSession } from '@/components/use-session';
import { can, type Capability } from '@/lib/permissions';

/** Según el rol de la sesión de organización (también si venció: la pantalla sigue). */
export function useCan(): (capability: Capability) => boolean {
  const session = useSession('org');
  const role = session.status === 'none' ? undefined : session.claims.role;
  return (capability) => can(role, capability);
}
