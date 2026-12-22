import type { ReactNode } from 'react';
import { useCan } from '@/components/use-can';
import type { Capability } from '@/lib/permissions';

export function Can({
  capability,
  children,
  fallback = null,
}: {
  capability: Capability;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return useCan()(capability) ? children : fallback;
}
