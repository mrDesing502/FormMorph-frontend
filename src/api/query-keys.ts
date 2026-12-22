/** Claves compartidas entre features (p. ej. clonar una plantilla invalida la lista de formularios). */
export const formKeys = {
  all: ['forms'] as const,
  list: () => ['forms', 'list'] as const,
  detail: (id: string) => ['forms', 'detail', id] as const,
  // Ramas aparte: invalidar el detalle no vuelve a pedir versiones, que no cambian.
  versions: (id: string) => ['forms', 'versions', id] as const,
  version: (id: string, version: number) => ['forms', 'version', id, version] as const,
};

export const templateKeys = {
  all: ['templates'] as const,
  list: (industry?: string) => ['templates', 'list', industry ?? null] as const,
};
