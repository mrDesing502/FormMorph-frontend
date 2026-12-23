import { z } from 'zod';

// Sin esto, Zod prueba `Function('')` al validar y la CSP registra una violación en cada carga.
z.config({ jitless: true });
