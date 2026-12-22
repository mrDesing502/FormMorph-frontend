import { Archive, CircleCheck, PencilLine } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { FormStatus } from './api';

const STATUS = {
  draft: { label: 'Borrador', tone: 'neutral', icon: PencilLine },
  published: { label: 'Publicado', tone: 'success', icon: CircleCheck },
  archived: { label: 'Archivado', tone: 'neutral', icon: Archive },
} as const;

export function FormStatusBadge({ status }: { status: FormStatus }) {
  const { label, tone, icon } = STATUS[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}
