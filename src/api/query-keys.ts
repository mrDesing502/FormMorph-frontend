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

export const statsKeys = {
  all: ['stats'] as const,
  form: (formId: string) => ['stats', formId] as const,
  summary: (formId: string, params: object) => ['stats', formId, 'summary', params] as const,
  compare: (formId: string, fieldKey: string, versions: readonly number[]) =>
    ['stats', formId, 'compare', fieldKey, versions] as const,
};

export const segmentKeys = {
  all: ['segments'] as const,
  lists: () => ['segments', 'list'] as const,
  list: (formId?: string) => ['segments', 'list', formId ?? null] as const,
  preview: (formId: string, condition: object, version?: number) =>
    ['segments', 'preview', formId, version ?? null, condition] as const,
};

/** Los datos revelados no se guardan bajo estas claves: no van a la caché. */
export const responseKeys = {
  all: ['responses'] as const,
  list: (formId: string, filters: object = {}) => ['responses', 'list', formId, filters] as const,
  detail: (id: string) => ['responses', 'detail', id] as const,
};

export const memberKeys = {
  all: ['members'] as const,
  list: () => ['members', 'list'] as const,
};

export const orgKeys = {
  all: ['org'] as const,
  detail: () => ['org', 'detail'] as const,
};

export const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: () => ['api-keys', 'list'] as const,
};

/** Todo lo del superadmin. Aparte de las claves de organización: son sesiones distintas. */
export const platformKeys = {
  all: ['platform'] as const,
  stats: () => ['platform', 'stats'] as const,
  orgs: () => ['platform', 'orgs'] as const,
  orgList: (status?: string) => ['platform', 'orgs', status ?? null] as const,
  templates: () => ['platform', 'templates'] as const,
  templateList: (industry?: string) => ['platform', 'templates', industry ?? null] as const,
  apiKeys: () => ['platform', 'api-keys'] as const,
};
