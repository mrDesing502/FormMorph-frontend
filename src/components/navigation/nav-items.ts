import {
  Building2,
  FileText,
  Filter,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Capability } from '@/lib/permissions';

export interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  /** Activo solo en la ruta exacta. */
  end?: boolean;
  capability?: Capability;
  /** En móvil va dentro del panel «Más». */
  secondary?: boolean;
}

export const ORG_NAV: NavItem[] = [
  { to: '/app', label: 'Inicio', Icon: LayoutDashboard, end: true },
  { to: '/app/formularios', label: 'Formularios', Icon: FileText, capability: 'forms.read' },
  { to: '/app/plantillas', label: 'Plantillas', Icon: LayoutTemplate, capability: 'templates.read' },
  { to: '/app/segmentos', label: 'Segmentos', Icon: Filter, capability: 'segments.read' },
  { to: '/app/miembros', label: 'Miembros', Icon: Users, capability: 'members.read', secondary: true },
  { to: '/app/api-keys', label: 'API keys', Icon: KeyRound, capability: 'apikeys.manage', secondary: true },
  { to: '/app/ajustes', label: 'Ajustes', Icon: Settings, capability: 'org.settings', secondary: true },
];

export const PLATFORM_NAV: NavItem[] = [
  { to: '/plataforma', label: 'Panel', Icon: LayoutDashboard, end: true },
  { to: '/plataforma/organizaciones', label: 'Organizaciones', Icon: Building2 },
  { to: '/plataforma/plantillas', label: 'Plantillas', Icon: LayoutTemplate },
  { to: '/plataforma/api-keys', label: 'API keys', Icon: KeyRound },
];
