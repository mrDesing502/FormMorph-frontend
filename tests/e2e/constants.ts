import { fileURLToPath } from 'node:url';

export const APP_URL = 'http://localhost:4173';
export const API_URL = 'http://localhost:3100';
/** Archivos de la corrida (ignorados por git): credenciales de prueba y log del backend. */
export const SEED_FILE = fileURLToPath(new URL('./.tmp/seed.json', import.meta.url));
export const SUPERADMIN_FILE = fileURLToPath(new URL('./.tmp/superadmin.json', import.meta.url));
