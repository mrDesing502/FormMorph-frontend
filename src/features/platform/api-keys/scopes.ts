import type { ScopeOption } from "@/components/api-keys/schema";

/** El único permiso de plataforma, con lo que habilita por `/mcp`. */
export const PLATFORM_SCOPES: readonly ScopeOption[] = [
  {
    value: "platform:admin",
    label: "Administrar la plataforma",
    help: "Puede ver las solicitudes pendientes, aprobar organizaciones y recibir el enlace de activación de su propietario, suspender organizaciones activas y ver las estadísticas de la plataforma.",
  },
];

export const PLATFORM_SCOPE_LABELS: Readonly<Record<string, string>> =
  Object.fromEntries(
    PLATFORM_SCOPES.map((scope) => [scope.value, scope.label]),
  );
