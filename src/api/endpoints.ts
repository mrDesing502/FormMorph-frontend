/**
 * Registro de los 50 endpoints de `/v1`. Las pantallas los usan como `endpoints.<nombre>`
 * (el test de uso busca ese texto). `pendingBackend`: aún no existe en el backend (fase B).
 */
export type SessionScope = 'org' | 'platform';
export type EndpointScope = 'public' | SessionScope;
export type Phase = 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Endpoint<Path extends string = string> {
  readonly method: HttpMethod;
  readonly path: Path;
  readonly scope: EndpointScope;
  readonly phase: Phase;
  readonly pendingBackend?: true;
}

export type PathParam<Path extends string> = Path extends `${string}:${infer Rest}`
  ? Rest extends `${infer Name}/${infer Tail}`
    ? Name | PathParam<`/${Tail}`>
    : Rest
  : never;

function define<const Path extends string>(
  method: HttpMethod,
  path: Path,
  scope: EndpointScope,
  phase: Phase,
  pending?: 'pending',
): Endpoint<Path> {
  return { method, path, scope, phase, ...(pending ? { pendingBackend: true } : {}) };
}

export const endpoints = {
  // F2 · Accesos
  createOrgRequest: define('POST', '/org-requests', 'public', 'F2'),
  orgLogin: define('POST', '/auth/login', 'public', 'F2'),
  getInvite: define('GET', '/invites/:token', 'public', 'F2', 'pending'),
  acceptInvite: define('POST', '/invites/:token/accept', 'public', 'F2'),
  platformLogin: define('POST', '/platform/auth/login', 'public', 'F2'),

  // F3 · Formularios
  listForms: define('GET', '/forms', 'org', 'F3'),
  createForm: define('POST', '/forms', 'org', 'F3'),
  listTemplates: define('GET', '/templates', 'org', 'F3'),
  cloneTemplate: define('POST', '/templates/:id/clone', 'org', 'F3'),
  getForm: define('GET', '/forms/:id', 'org', 'F3'),
  saveDraft: define('PUT', '/forms/:id/draft', 'org', 'F3'),
  updateForm: define('PATCH', '/forms/:id', 'org', 'F3'),
  publishForm: define('POST', '/forms/:id/publish', 'org', 'F3'),
  archiveForm: define('POST', '/forms/:id/archive', 'org', 'F3'),
  listVersions: define('GET', '/forms/:id/versions', 'org', 'F3'),
  getVersion: define('GET', '/forms/:id/versions/:v', 'org', 'F3'),

  // F4 · Formulario público
  getPublicForm: define('GET', '/public/forms/:slug', 'public', 'F4'),
  submitResponse: define('POST', '/public/forms/:slug/responses', 'public', 'F4'),

  // F5 · Análisis
  getStats: define('GET', '/forms/:id/stats', 'org', 'F5'),
  compareStats: define('GET', '/forms/:id/stats/compare', 'org', 'F5'),
  listResponses: define('GET', '/forms/:id/responses', 'org', 'F5'),
  getResponse: define('GET', '/responses/:id', 'org', 'F5'),
  previewSegment: define('POST', '/forms/:id/segments/preview', 'org', 'F5'),
  createSegment: define('POST', '/segments', 'org', 'F5'),
  listSegments: define('GET', '/segments', 'org', 'F5'),
  exportContacts: define('POST', '/forms/:id/exports/contacts', 'org', 'F5'),

  // F6 · Organización
  listMembers: define('GET', '/members', 'org', 'F6'),
  inviteMember: define('POST', '/members/invites', 'org', 'F6'),
  removeMember: define('DELETE', '/members/:userId', 'org', 'F6'),
  getOrg: define('GET', '/org', 'org', 'F6', 'pending'),
  updateOrgSettings: define('PATCH', '/org/settings', 'org', 'F6'),
  eraseResponses: define('POST', '/responses/erase', 'org', 'F6'),
  listApiKeys: define('GET', '/api-keys', 'org', 'F6'),
  createApiKey: define('POST', '/api-keys', 'org', 'F6'),
  revokeApiKey: define('DELETE', '/api-keys/:id', 'org', 'F6'),

  // F7 · Plataforma
  platformStats: define('GET', '/platform/stats', 'platform', 'F7'),
  listOrgs: define('GET', '/platform/orgs', 'platform', 'F7'),
  approveOrg: define('POST', '/platform/orgs/:id/approve', 'platform', 'F7'),
  rejectOrg: define('POST', '/platform/orgs/:id/reject', 'platform', 'F7'),
  suspendOrg: define('POST', '/platform/orgs/:id/suspend', 'platform', 'F7'),
  reactivateOrg: define('POST', '/platform/orgs/:id/reactivate', 'platform', 'F7'),
  updateOrgLimits: define('PATCH', '/platform/orgs/:id/limits', 'platform', 'F7'),
  createOwnerInvite: define('POST', '/platform/orgs/:id/owner-invite', 'platform', 'F7'),
  listPlatformTemplates: define('GET', '/platform/templates', 'platform', 'F7', 'pending'),
  createTemplate: define('POST', '/platform/templates', 'platform', 'F7'),
  updateTemplate: define('PUT', '/platform/templates/:id', 'platform', 'F7'),
  deleteTemplate: define('DELETE', '/platform/templates/:id', 'platform', 'F7'),
  listPlatformApiKeys: define('GET', '/platform/api-keys', 'platform', 'F7'),
  createPlatformApiKey: define('POST', '/platform/api-keys', 'platform', 'F7'),
  revokePlatformApiKey: define('DELETE', '/platform/api-keys/:id', 'platform', 'F7'),
} as const;

export type EndpointName = keyof typeof endpoints;

/** Sustituye y codifica cada parámetro. Rechaza `.` y `..`, que cambiarían la ruta. */
export function buildPath(path: string, params: Record<string, string | number> = {}): string {
  return path.replace(/:(\w+)/g, (_match, name: string) => {
    const value = String(params[name] ?? '');
    if (value === '' || value === '.' || value === '..') {
      throw new Error(`Parámetro de ruta inválido: ${name}`);
    }
    return encodeURIComponent(value);
  });
}
