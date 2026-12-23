// Primero: configura Zod antes de que se cree o use cualquier esquema.
import '@/config/zod';
import { boot } from '@/boot';
// Valida las variables de entorno al arrancar.
import '@/config/env';
import '@/styles/index.css';
import '@/lib/theme';

const container = document.getElementById('root');
if (!container) throw new Error('No se encontró el elemento #root.');

void boot(container, window.location.pathname);
