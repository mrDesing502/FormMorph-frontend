import type { ScopeOption } from '@/components/api-keys/schema';

/** Permisos de organización, con las herramientas de `/mcp` que habilita cada uno. */
export const ORG_SCOPES = [
  {
    value: 'forms:read',
    label: 'Ver formularios',
    help: 'Puede ver la lista de tus formularios.',
    can: 'Ver la lista de formularios',
    tools: ['list_forms'],
  },
  {
    value: 'forms:write',
    label: 'Crear y publicar formularios',
    help: 'Puede crear formularios y publicarlos, y entonces la gente podrá responderlos.',
    can: 'Crear borradores y publicar versiones',
    tools: ['create_form', 'publish_version'],
  },
  {
    value: 'stats:read',
    label: 'Ver estadísticas',
    help: 'Puede consultar los totales y resultados de cada formulario.',
    can: 'Consultar las estadísticas de un formulario',
    tools: ['get_stats'],
  },
  {
    value: 'responses:read',
    label: 'Leer respuestas',
    help: 'Da acceso a lo que contestó la gente, menos los datos marcados como sensibles.',
    can: 'Leer las respuestas, sin campos sensibles',
    tools: ['list_responses'],
  },
] as const satisfies readonly (ScopeOption & { can: string; tools: readonly string[] })[];

export const ORG_SCOPE_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  ORG_SCOPES.map((scope) => [scope.value, scope.label]),
);
