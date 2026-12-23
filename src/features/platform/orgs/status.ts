import { CircleCheck, CirclePause, CircleX, Clock, type LucideIcon } from 'lucide-react';
import type { BadgeTone } from '@/components/ui/badge';
import { ORG_STATUSES, type OrgStatus } from './api';

export const STATUS: Record<OrgStatus, { label: string; tone: BadgeTone; icon: LucideIcon }> = {
  pending: { label: 'Pendiente', tone: 'warning', icon: Clock },
  active: { label: 'Activa', tone: 'success', icon: CircleCheck },
  rejected: { label: 'Rechazada', tone: 'error', icon: CircleX },
  suspended: { label: 'Suspendida', tone: 'neutral', icon: CirclePause },
};

export const FILTERS: readonly { status: OrgStatus | undefined; label: string }[] = [
  { status: undefined, label: 'Todas' },
  { status: 'pending', label: 'Pendientes' },
  { status: 'active', label: 'Activas' },
  { status: 'suspended', label: 'Suspendidas' },
  { status: 'rejected', label: 'Rechazadas' },
];

export const parseStatus = (value: string | null): OrgStatus | undefined =>
  ORG_STATUSES.find((status) => status === value);

export const EMPTY: Record<OrgStatus | 'all', { title: string; description: string }> = {
  all: {
    title: 'Todavía no hay organizaciones',
    description: 'Cuando alguien pida una cuenta, la solicitud aparecerá aquí.',
  },
  pending: {
    title: 'No hay solicitudes pendientes',
    description: 'Ya revisaste todas. Las nuevas aparecerán aquí.',
  },
  active: {
    title: 'No hay organizaciones activas',
    description: 'Aparecen aquí al aprobar su solicitud.',
  },
  suspended: {
    title: 'No hay organizaciones suspendidas',
    description: 'Si suspendes una, la verás aquí para reactivarla.',
  },
  rejected: {
    title: 'No hay solicitudes rechazadas',
    description: 'Las que rechaces quedarán aquí con su motivo.',
  },
};
