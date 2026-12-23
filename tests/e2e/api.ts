/** Preparación de datos directa por la API: rápida y sin pasar por la interfaz. */
import { expect, type APIRequestContext } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { API_URL, APP_URL, SUPERADMIN_FILE } from './constants';

export type Role = 'owner' | 'editor' | 'viewer';

export interface Session {
  scope: 'org' | 'platform';
  token: string;
}

export interface Member extends Session {
  scope: 'org';
  role: Role;
  name: string;
  email: string;
  password: string;
}

export interface Org {
  id: string;
  name: string;
  owner: Member;
}

/** Sufijo único: cada prueba crea sus propios datos. */
export const unique = () => randomBytes(5).toString('hex');

/** IP falsa para que el rate limit del backend cuente cada prueba por separado. */
export const randomIp = () => `10.${[...randomBytes(3)].join('.')}`;

export const superadmin = (): Session => ({
  scope: 'platform',
  token: (JSON.parse(readFileSync(SUPERADMIN_FILE, 'utf8')) as { token: string }).token,
});

export class Api {
  constructor(private readonly request: APIRequestContext) {}

  /** `POST` que falla la prueba si la API no responde 2xx. Cada llamada sale de una IP distinta. */
  async post<T>(path: string, data: unknown, token?: string): Promise<T> {
    const response = await this.request.post(`${API_URL}/v1${path}`, {
      data,
      headers: {
        'X-Forwarded-For': randomIp(),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
    const body = (await response.json()) as { error?: { code: string } };
    // Solo ruta, estado y código: nunca datos ni tokens.
    expect(
      response.ok(),
      `POST ${path.replace(/invites\/[^/]+/, 'invites/…')} → ${response.status()} ${body.error?.code ?? ''}`,
    ).toBe(true);
    return body as T;
  }

  /** Solicitud de organización pendiente de aprobación. */
  async createOrgRequest(): Promise<{ id: string; name: string; email: string }> {
    const suffix = unique();
    const name = `Clínica ${suffix}`;
    const email = `contacto-${suffix}@example.com`;
    const { id } = await this.post<{ id: string }>('/org-requests', {
      orgName: name,
      industry: 'salud',
      contactName: 'Contacto de Prueba',
      contactEmail: email,
      contactPhone: '55551234',
    });
    return { id, name, email };
  }

  /** Organización aprobada, con su owner y la sesión abierta. */
  async createOrg(): Promise<Org> {
    const { id, name } = await this.createOrgRequest();
    const { ownerInviteUrl } = await this.post<{ ownerInviteUrl: string }>(
      `/platform/orgs/${id}/approve`,
      {},
      superadmin().token,
    );
    return { id, name, owner: await this.join(ownerInviteUrl, 'owner') };
  }

  /** Invita y da de alta a un miembro, con la sesión abierta. */
  async addMember(org: Org, role: Exclude<Role, 'owner'>): Promise<Member> {
    const { url } = await this.post<{ url: string }>('/members/invites', { role }, org.owner.token);
    return this.join(url, role);
  }

  private async join(inviteUrl: string, role: Role): Promise<Member> {
    expect(inviteUrl.startsWith(`${APP_URL}/invites/`), 'link de invitación local').toBe(true);
    const token = inviteUrl.slice(inviteUrl.lastIndexOf('/') + 1);
    const suffix = unique();
    const account = {
      name: `Persona ${suffix}`,
      email: `${role}-${suffix}@example.com`,
      password: `clave-de-prueba-${suffix}`,
    };
    await this.post(`/invites/${token}/accept`, account);
    const { email, password } = account;
    const login = await this.post<{ token: string }>('/auth/login', { email, password });
    return { ...account, role, scope: 'org', token: login.token };
  }
}
