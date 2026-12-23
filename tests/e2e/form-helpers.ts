/** Formularios preparados y leídos directo por la API, para lo que no es objeto del recorrido. */
import { expect, type APIRequestContext } from '@playwright/test';
import { randomIp } from './api';
import { API_URL } from './constants';

export interface Field {
  fieldKey: string;
  type: string;
  label: string;
  required?: boolean;
  sensitive?: boolean;
  options?: string[];
  visibleIf?: unknown;
}

export interface FormData {
  id: string;
  slug: string;
  title: string;
  draft: { fields: Field[] };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export class FormsApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  /** Falla la prueba si la API no responde 2xx. */
  async call<T>(method: Method, path: string, data?: unknown): Promise<T> {
    const response = await this.request.fetch(`${API_URL}/v1${path}`, {
      method,
      ...(data !== undefined && { data }),
      headers: { 'X-Forwarded-For': randomIp(), Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `${method} ${path} → ${response.status()}`).toBe(true);
    return (response.status() === 204 ? undefined : await response.json()) as T;
  }

  get = (id: string) => this.call<FormData>('GET', `/forms/${id}`);

  version = (id: string, version: number) =>
    this.call<{ fields: Field[] }>('GET', `/forms/${id}/versions/${version}`);

  async createPublished(title: string, fields: Field[], consentText?: string): Promise<FormData> {
    const { id } = await this.call<FormData>('POST', '/forms', { title });
    const settings = consentText ? { consentText } : {};
    await this.call('PUT', `/forms/${id}/draft`, { fields, settings });
    await this.call('POST', `/forms/${id}/publish`);
    return this.get(id);
  }
}
