import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z
    .url({
      protocol: /^https?$/,
      error: 'Falta o no es una URL http(s). Copia .env.example a .env.local.',
    })
    .transform((value) => value.replace(/\/+$/, '')),
  /** Igual que `PLATFORM_TOTP` del backend. `off` solo oculta el campo: quien decide es la API. */
  VITE_PLATFORM_TOTP: z.enum(['on', 'off']).default('on'),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: unknown): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Variables de entorno inválidas:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env: Env = parseEnv(import.meta.env);
