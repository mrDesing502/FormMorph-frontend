import { PLATFORM_NAV } from '@/components/navigation/nav-items';
import { SessionShell } from '@/routes/session-shell';

export function Component() {
  return <SessionShell scope="platform" subtitle="Plataforma" items={PLATFORM_NAV} />;
}
