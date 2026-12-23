/**
 * Qué puede hacer cada rol. Replica los `requireRole` de `modules/*\/routes.ts` del backend
 * (y la regla de `reveal` de responses). Solo sirve para mostrar u ocultar: autoriza el backend.
 */
import type { Role } from '@/lib/session';

const ALL = ['owner', 'editor', 'viewer'] as const satisfies readonly Role[];
const EDITORS = ['owner', 'editor'] as const satisfies readonly Role[];
const OWNER = ['owner'] as const satisfies readonly Role[];

export const CAPABILITIES = {
  'forms.read': ALL,
  'forms.write': EDITORS, // crear, editar, publicar y archivar
  'templates.read': ALL,
  'templates.clone': EDITORS,
  'responses.read': ALL,
  'responses.reveal': EDITORS,
  'responses.erase': OWNER,
  'analytics.read': ALL,
  'segments.read': ALL, // incluye la vista previa
  'segments.create': EDITORS,
  'contacts.export': EDITORS,
  'members.read': ALL,
  'members.manage': OWNER,
  'apikeys.manage': OWNER, // también listarlas
  'org.read': ALL, // nombre, límites y retención
  'org.settings': OWNER, // cambiarlos
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: Role | undefined, capability: Capability): boolean {
  return role !== undefined && (CAPABILITIES[capability] as readonly Role[]).includes(role);
}
