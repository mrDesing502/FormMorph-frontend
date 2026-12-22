import { ORG_NAV } from '@/components/navigation/nav-items';
import { useCan } from '@/components/use-can';
import { useSession } from '@/components/use-session';
import { SessionShell } from '@/routes/session-shell';

const ROLE_LABEL = { owner: 'Propietario', editor: 'Editor', viewer: 'Solo lectura' };

export function Component() {
  const session = useSession('org');
  const allowed = useCan();
  const items = ORG_NAV.filter((item) => !item.capability || allowed(item.capability));
  const subtitle = session.status === 'none' ? '' : ROLE_LABEL[session.claims.role];

  return <SessionShell scope="org" subtitle={subtitle} items={items} />;
}
