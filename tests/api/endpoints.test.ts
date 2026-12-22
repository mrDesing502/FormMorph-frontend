import { describe, expect, it } from 'vitest';
import { endpoints, type EndpointName } from '@/api/endpoints';

const list = Object.values(endpoints);

describe('registro de endpoints', () => {
  it('son 50, sin duplicados', () => {
    expect(list).toHaveLength(50);
    const keys = list.map(({ method, path }) => `${method} ${path.replace(/:\w+/g, ':p')}`);
    expect(new Set(keys).size).toBe(50);
  });

  it('el reparto por fase coincide con «Cobertura»', () => {
    const counts: Record<string, number> = {};
    for (const { phase } of list) counts[phase] = (counts[phase] ?? 0) + 1;
    expect(counts).toEqual({ F2: 5, F3: 11, F4: 2, F5: 8, F6: 9, F7: 15 });
  });

  it('marca los tres que faltan en el backend', () => {
    const pending = list.filter((e) => e.pendingBackend).map((e) => `${e.method} ${e.path}`);
    expect(pending.sort()).toEqual([
      'GET /invites/:token',
      'GET /org',
      'GET /platform/templates',
    ]);
  });
});

// Cada fase quita sus nombres al usarlos (siempre como `endpoints.<nombre>`). La lista solo encoge.
const NOT_USED_YET: Record<string, EndpointName[]> = {
  F2: ['createOrgRequest', 'orgLogin', 'getInvite', 'acceptInvite', 'platformLogin'],
  F3: [
    'listForms', 'createForm', 'listTemplates', 'cloneTemplate', 'getForm', 'saveDraft',
    'updateForm', 'publishForm', 'archiveForm', 'listVersions', 'getVersion',
  ],
  F4: ['getPublicForm', 'submitResponse'],
  F5: [
    'getStats', 'compareStats', 'listResponses', 'getResponse', 'previewSegment', 'createSegment',
    'listSegments', 'exportContacts',
  ],
  F6: [
    'listMembers', 'inviteMember', 'removeMember', 'getOrg', 'updateOrgSettings', 'eraseResponses',
    'listApiKeys', 'createApiKey', 'revokeApiKey',
  ],
  F7: [
    'platformStats', 'listOrgs', 'approveOrg', 'rejectOrg', 'suspendOrg', 'reactivateOrg',
    'updateOrgLimits', 'createOwnerInvite', 'listPlatformTemplates', 'createTemplate',
    'updateTemplate', 'deleteTemplate', 'listPlatformApiKeys', 'createPlatformApiKey',
    'revokePlatformApiKey',
  ],
};

const screens = Object.values(
  import.meta.glob<string>(
    ['../../src/features/**/*.{ts,tsx}', '../../src/routes/**/*.{ts,tsx}'],
    { query: '?raw', import: 'default', eager: true },
  ),
).join('\n');

const isUsed = (name: string) => new RegExp(`\\bendpoints\\.${name}\\b`).test(screens);

describe('uso de endpoints en pantallas', () => {
  const pending = Object.values(NOT_USED_YET).flat();

  it('todo endpoint se usa o está en la lista de pendientes', () => {
    const missing = Object.keys(endpoints).filter(
      (name) => !pending.includes(name as EndpointName) && !isUsed(name),
    );
    expect(missing).toEqual([]);
  });

  it('la lista de pendientes no tiene endpoints ya usados', () => {
    expect(pending.filter(isUsed)).toEqual([]);
  });

  it('cada pendiente está en su fase', () => {
    for (const [phase, names] of Object.entries(NOT_USED_YET)) {
      for (const name of names) expect(endpoints[name].phase).toBe(phase);
    }
  });
});
