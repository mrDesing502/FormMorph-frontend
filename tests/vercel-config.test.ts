// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Rule = { source: string; headers: { key: string; value: string }[] };
type Config = { headers: Rule[]; rewrites: { source: string; destination: string }[] };

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as Config;

// Los `source` usan solo texto literal y grupos de expresión regular.
const matches = (source: string, path: string) => new RegExp(`^${source}$`).test(path);

/** Cabeceras de una ruta. Falla si dos reglas coincidentes repiten clave: no dependemos del orden. */
function headersFor(path: string) {
  const result = new Map<string, string>();
  for (const rule of config.headers.filter((item) => matches(item.source, path))) {
    for (const { key, value } of rule.headers) {
      const name = key.toLowerCase();
      expect(result.has(name), `«${name}» repetida en ${path}`).toBe(false);
      result.set(name, value);
    }
  }
  return result;
}

function csp(path: string) {
  const entries = (headersFor(path).get('content-security-policy') ?? '')
    .split(';')
    .map((part) => part.trim().split(/\s+/))
    .filter(([name]) => name);
  // El navegador ignora una directiva repetida: aquí tampoco se admite.
  expect(new Set(entries.map(([name]) => name)).size).toBe(entries.length);
  return Object.fromEntries(entries.map(([name, ...values]) => [name, values.join(' ')]));
}

const PRIVATE = [
  '/app',
  '/app/',
  '/app/formularios/abc',
  '/plataforma',
  '/plataforma/login',
  '/plataforma/organizaciones',
  '/invites/token-123',
  '/login',
  '/login/',
];
const PUBLIC = ['/', '/solicitar', '/f/mi-formulario'];
const ALL = [...PRIVATE, ...PUBLIC, '/assets/index-abc123.js', '/theme-init.js', '/index.html'];

describe('vercel.json: CSP', () => {
  // Lista exacta: aflojar o añadir un permiso obliga a cambiar esta prueba a propósito.
  it.each(ALL)('aplica la política completa en %s', (path) => {
    expect(csp(path)).toEqual({
      'default-src': "'none'",
      'script-src': "'self'",
      'style-src': "'self'",
      // sonner y react-remove-scroll (diálogos y selectores) crean etiquetas <style>.
      'style-src-elem': "'self' 'unsafe-inline'",
      'style-src-attr': "'none'",
      // data: para el QR en PNG y la fuente pequeña que Vite incrusta en el CSS.
      'img-src': "'self' data:",
      'font-src': "'self' data:",
      'connect-src': "'self' https://formmorph-backend.vercel.app",
      'frame-ancestors': "'none'",
      'base-uri': "'none'",
      'form-action': "'none'",
      'object-src': "'none'",
    });
  });

  it('no permite scripts inline ni eval', () => {
    const policy = csp('/');
    for (const [name, value] of Object.entries(policy)) {
      if (name.startsWith('script-src') || name === 'default-src') {
        expect(value).not.toMatch(/unsafe-|data:|blob:|\*|http:/);
      }
    }
  });
});

describe('vercel.json: cabeceras', () => {
  it.each(ALL)('pone las cabeceras de seguridad en %s', (path) => {
    const headers = headersFor(path);
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(headers.get('referrer-policy')).toBe('no-referrer');
    expect(Number(headers.get('strict-transport-security')?.match(/max-age=(\d+)/)?.[1])).toBe(
      63_072_000,
    );
    expect(headers.get('permissions-policy')).toContain('camera=()');
    expect(headers.get('permissions-policy')).toContain('clipboard-write=(self)');
  });

  it.each(PRIVATE)('marca %s como noindex', (path) => {
    expect(headersFor(path).get('x-robots-tag')).toBe('noindex');
  });

  it.each(PUBLIC)('no marca %s como noindex', (path) => {
    expect(headersFor(path).has('x-robots-tag')).toBe(false);
  });

  it('no guarda las invitaciones ni comparte el HTML', () => {
    expect(headersFor('/invites/token-123').get('cache-control')).toBe('private, no-store');
    for (const path of ['/', '/index.html', '/app', '/login']) {
      expect(headersFor(path).get('cache-control')).toBe('private, max-age=0, must-revalidate');
    }
    expect(headersFor('/assets/index-abc123.js').get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
  });
});

describe('vercel.json: rewrites', () => {
  const toIndex = config.rewrites.find((rule) => rule.destination === '/index.html');

  it('sirve la SPA en las rutas de la aplicación', () => {
    for (const path of [...PRIVATE, ...PUBLIC]) {
      expect(matches(toIndex?.source ?? '', path), path).toBe(true);
    }
  });

  it('deja que un asset inexistente responda 404', () => {
    expect(matches(toIndex?.source ?? '', '/assets/no-existe.js')).toBe(false);
  });
});
