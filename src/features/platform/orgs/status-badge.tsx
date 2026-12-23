import { Badge } from '@/components/ui/badge';
import type { OrgStatus } from './api';
import { STATUS } from './status';

export function StatusBadge({ status }: { status: OrgStatus }) {
  const { label, tone, icon } = STATUS[status];
  return (
    <Badge tone={tone} icon={icon} className="shrink-0">
      {label}
    </Badge>
  );
}
