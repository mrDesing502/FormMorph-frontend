import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Puerto local del backend (PORT por defecto en FormMorph-backend).
const DEFAULT_API_URL = 'http://localhost:3000';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiOrigin = new URL(env.VITE_API_URL || DEFAULT_API_URL).origin;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      // Solo /health va por proxy (no tiene CORS). /v1 se llama directo.
      proxy: {
        '/health': { target: apiOrigin, changeOrigin: true },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.{ts,tsx}'],
      exclude: ['tests/e2e/**'],
      setupFiles: ['tests/setup.ts'],
      // Margen para equipos cargados y CI; ver también `asyncUtilTimeout` en tests/setup.ts.
      testTimeout: 15_000,
      // Valor fijo: las pruebas no dependen de ningún archivo .env.
      env: { VITE_API_URL: 'http://api.test' },
    },
  };
});
