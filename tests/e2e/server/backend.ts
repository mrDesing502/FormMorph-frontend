/**
 * Backend de prueba: el FormMorph-backend real sobre un Mongo en memoria, en el puerto 3100.
 * Nunca toca producción: no carga ningún `.env` y aborta si Mongo no es local.
 * Solo sintaxis que Node ejecuta quitando los tipos.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const tmp = join(root, 'tests/e2e/.tmp');
const backend = resolve(root, process.env.FORMMORPH_BACKEND_DIR || '../FormMorph-backend');
const tsx = join(backend, 'node_modules/tsx/dist/cli.mjs');
const APP_URL = 'http://localhost:4173';
const EMAIL = 'super@example.com';

if (!existsSync(tsx)) {
  throw new Error(`No hay backend instalado en ${backend}. Usa FORMMORPH_BACKEND_DIR y npm ci.`);
}
mkdirSync(tmp, { recursive: true });
for (const file of ['seed.json', 'superadmin.json']) rmSync(join(tmp, file), { force: true });

const { MongoMemoryServer } = createRequire(join(backend, 'package.json'))('mongodb-memory-server');

let mongo: { getUri(): string; stop(): Promise<unknown> } | undefined;
let child: ChildProcess | undefined;
let stopping = false;

async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise((done) => child?.once('exit', done));
    child.kill('SIGTERM');
    await exited;
  }
  await mongo?.stop();
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void stop(0));

try {
  mongo = await MongoMemoryServer.create();
  const uri = mongo?.getUri() ?? '';
  if (!['127.0.0.1', 'localhost'].includes(new URL(uri).hostname)) {
    throw new Error('La base de datos de prueba no es local.');
  }

  const fakeKey = () => randomBytes(32).toString('base64');
  // Entorno construido desde cero: nada del entorno de quien ejecuta llega al backend.
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: 'test',
    PORT: '3100',
    MONGODB_URI: uri,
    MONGODB_DB: 'formmorph_e2e',
    JWT_SECRET: randomBytes(32).toString('hex'),
    CRON_SECRET: randomBytes(16).toString('hex'),
    KEK_CURRENT: fakeKey(),
    KEK_VERSION: '1',
    KEK_PREVIOUS: '',
    BLIND_INDEX_KEY: fakeKey(),
    CORS_ORIGINS: APP_URL,
    APP_URL,
    UPSTASH_REDIS_REST_URL: '',
    UPSTASH_REDIS_REST_TOKEN: '',
    KV_REST_API_URL: '',
    KV_REST_API_TOKEN: '',
  };

  /** Ejecuta un script del backend y devuelve su salida, sin mostrarla. */
  const run = (script: string, extra: Record<string, string> = {}) =>
    new Promise<string>((done, fail) => {
      child = spawn(process.execPath, [tsx, script], {
        cwd: backend,
        env: { ...env, ...extra },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      let output = '';
      child.stdout?.on('data', (chunk) => (output += chunk));
      child.once('error', fail);
      child.once('exit', (code) =>
        code === 0 ? done(output) : fail(new Error(`Falló ${script} (código ${code}).`)),
      );
    });

  await run('scripts/db-indexes.ts');
  const password = randomBytes(18).toString('base64url');
  const seeded = await run('scripts/seed-superadmin.ts', {
    SUPERADMIN_EMAIL: EMAIL,
    SUPERADMIN_PASSWORD: password,
  });
  const otpauth = seeded.match(/otpauth:\S+/)?.[0];
  if (!otpauth) throw new Error('El seed del superadmin no devolvió el URI otpauth.');
  writeFileSync(join(tmp, 'seed.json'), JSON.stringify({ email: EMAIL, password, otpauth }), {
    mode: 0o600,
  });
  await run('scripts/seed-templates.ts');

  const log = openSync(join(tmp, 'backend.log'), 'w');
  child = spawn(process.execPath, [tsx, 'src/server.ts'], {
    cwd: backend,
    env,
    stdio: ['ignore', log, log],
  });
  closeSync(log);
  child.once('exit', () => void stop(1));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await stop(1);
}
