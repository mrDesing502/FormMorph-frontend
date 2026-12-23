import { describe, expect, it } from 'vitest';
import { can, CAPABILITIES, type Capability } from '@/lib/permissions';

const all = Object.keys(CAPABILITIES) as Capability[];
const of = (role: 'owner' | 'editor' | 'viewer') => all.filter((c) => can(role, c)).sort();

describe('permisos por rol', () => {
  it('owner puede todo', () => expect(of('owner')).toEqual([...all].sort()));

  it('editor no administra la organización', () => {
    expect(all.filter((c) => !can('editor', c)).sort()).toEqual([
      'apikeys.manage',
      'members.manage',
      'org.settings',
      'responses.erase',
    ]);
  });

  it('viewer solo lee', () => {
    expect(of('viewer')).toEqual([
      'analytics.read',
      'forms.read',
      'members.read',
      'org.read',
      'responses.read',
      'segments.read',
      'templates.read',
    ]);
  });

  it('sin rol no puede nada', () => {
    expect(all.some((c) => can(undefined, c))).toBe(false);
  });
});
