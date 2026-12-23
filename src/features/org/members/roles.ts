import { Eye, PenLine, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { Role } from '@/lib/session';
import type { Member } from './api';

export const ROLES: Record<Role, { label: string; description: string; icon: LucideIcon }> = {
  owner: {
    label: 'Propietario',
    description:
      'Puede hacer todo, incluso invitar y quitar personas, manejar API keys y cambiar los ajustes.',
    icon: ShieldCheck,
  },
  editor: {
    label: 'Editor',
    description:
      'Crea y publica formularios, ve respuestas y datos sensibles, guarda segmentos y exporta contactos.',
    icon: PenLine,
  },
  viewer: {
    label: 'Lector',
    description: 'Solo mira formularios, respuestas, análisis y segmentos.',
    icon: Eye,
  },
};

/** El backend puede mandar nombre y correo vacíos. */
export const memberLabel = ({ name, email }: Member) => name || email || 'Persona sin nombre';
