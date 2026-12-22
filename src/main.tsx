import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
// Valida las variables de entorno al arrancar.
import '@/config/env';
import '@/styles/index.css';
import '@/lib/theme';

const container = document.getElementById('root');
if (!container) throw new Error('No se encontró el elemento #root.');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
