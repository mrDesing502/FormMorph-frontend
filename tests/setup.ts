import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Con el equipo o el CI cargados, el segundo por defecto de `findBy` no alcanza.
configure({ asyncUtilTimeout: 3000 });

afterEach(cleanup);
