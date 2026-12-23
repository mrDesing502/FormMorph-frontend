/**
 * Sirve la build de e2e en :4173 como lo haría Vercel: cabeceras de `vercel.json`, `/health`
 * reenviado a la API y el resto de rutas a `index.html`.
 * Solo sintaxis que Node ejecuta quitando los tipos.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const dist = join(root, 'dist-e2e');
const PORT = 4173;
const LOCAL_API = 'http://localhost:3100';
const PRODUCTION_API = 'https://formmorph-backend.vercel.app';
// Solo tienen sentido con HTTPS.
const SKIPPED_HEADERS = ['strict-transport-security'];

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

interface Rule {
  source: string;
  headers: { key: string; value: string }[];
  has?: unknown;
  missing?: unknown;
}

/** Patrones sencillos de path-to-regexp: `:nombre`, `:nombre*` y grupos `(...)`. */
function toRegExp(source: string): RegExp {
  let pattern = '';
  for (let i = 0; i < source.length; ) {
    const rest = source.slice(i);
    const param = /^(\/?):\w+([*+?])?/.exec(rest);
    if (param) {
      const [text, slash, modifier] = param;
      if (modifier === '*' || modifier === '?') {
        pattern += `(?:${slash}${modifier === '*' ? '.*' : '[^/]+'})?`;
      } else pattern += `${slash}${modifier === '+' ? '.+' : '[^/]+'}`;
      i += text.length;
    } else if (rest.startsWith('(')) {
      let depth = 0;
      let end = i;
      do {
        if (source[end] === '(') depth += 1;
        if (source[end] === ')') depth -= 1;
        end += 1;
      } while (depth > 0 && end < source.length);
      pattern += source.slice(i, end);
      i = end;
    } else {
      pattern += rest.charAt(0).replace(/[.*+?^${}|[\]\\]/, '\\$&');
      i += 1;
    }
  }
  return new RegExp(`^${pattern}$`);
}

const localValue = (key: string, value: string) =>
  key.toLowerCase() !== 'content-security-policy'
    ? value
    : value
        .replaceAll(PRODUCTION_API, LOCAL_API)
        .split(';')
        .filter((directive) => directive.trim() !== 'upgrade-insecure-requests')
        .join(';');

const config = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8')) as {
  headers?: Rule[];
  rewrites?: { source: string; destination: string }[];
};
// Igual que en Vercel: un archivo que falta solo da `index.html` si su ruta se reescribe a él.
const spa = (config.rewrites ?? [])
  .filter((rewrite) => rewrite.destination === '/index.html')
  .map((rewrite) => toRegExp(rewrite.source));
const rules = (config.headers ?? []).map((rule) => {
  // Mejor fallar que probar con cabeceras distintas a las de producción.
  if (rule.has || rule.missing) throw new Error(`Regla no soportada en local: ${rule.source}`);
  return { match: toRegExp(rule.source), headers: rule.headers };
});

async function readAsset(path: string): Promise<{ body: Buffer; type: string } | undefined> {
  const file = normalize(join(dist, path));
  if (!file.startsWith(dist + sep)) return;
  try {
    return { body: await readFile(file), type: TYPES[extname(file)] ?? 'application/octet-stream' };
  } catch {
    return;
  }
}

createServer((request, response) => {
  void (async () => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://local').pathname);
    for (const rule of rules) {
      if (!rule.match.test(path)) continue;
      for (const { key, value } of rule.headers) {
        if (SKIPPED_HEADERS.includes(key.toLowerCase())) continue;
        response.setHeader(key, localValue(key, value));
      }
    }
    if (path === '/health') {
      const health = await fetch(`${LOCAL_API}/health`);
      response.writeHead(health.status, { 'Content-Type': 'application/json' });
      response.end(await health.text());
      return;
    }
    let asset = await readAsset(path);
    if (!asset && spa.some((match) => match.test(path))) asset = await readAsset('index.html');
    if (!asset) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { 'Content-Type': asset.type });
    response.end(asset.body);
  })().catch(() => {
    response.writeHead(502);
    response.end();
  });
}).listen(PORT);
