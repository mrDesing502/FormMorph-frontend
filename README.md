# FormMorph Frontend - Formularios versionados con analíticas

[![CI](https://github.com/mrDesing502/FormMorph-frontend/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mrDesing502/FormMorph-frontend/actions/workflows/ci.yml)

Interfaz web de **FormMorph**, una plataforma **multi-organización** para crear formularios y encuestas, publicarlos como **versiones inmutables**, compartirlos por link o QR y analizar sus respuestas. Incluye el panel de cada organización, el formulario público y el panel de superadmin.

**Producción:** https://formmorph.vercel.app

| Repositorio | Descripción | Producción |
| --- | --- | --- |
| **Frontend** (este repo) | Aplicación web en React | https://formmorph.vercel.app |
| [**Backend**](https://github.com/mrDesing502/FormMorph-backend) | API en Express, MongoDB y servidor MCP | https://formmorph-backend.vercel.app |

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

## Funcionalidades

- **Editor de formularios:** preguntas de texto, correo, teléfono, fecha, número, opciones, escala y NPS, con condiciones, vista previa y autoguardado.
- **Versiones:** publicar una versión nueva no cambia las anteriores.
- **Formulario público:** link y QR, con consentimientos separados para datos y marketing.
- **Análisis:** estadísticas por pregunta, tendencias, comparación, segmentos y exportación de contactos a CSV.
- **Privacidad:** datos sensibles ocultos hasta revelarlos, formularios anónimos y derecho al olvido.
- **Organización:** miembros por invitación, API keys, retención de datos y guía para conectar agentes por MCP.
- **Plataforma:** solicitudes de acceso, organizaciones, plantillas y API keys del superadmin.

### Roles

| Rol | Puede |
| --- | --- |
| `owner` | Todo en su organización: miembros, ajustes, API keys y borrado de datos |
| `editor` | Crear y publicar formularios, crear segmentos, revelar datos y exportar |
| `viewer` | Consultar formularios, respuestas y análisis |

El superadmin de la plataforma tiene una sesión aparte. La interfaz oculta acciones según el rol, pero quien autoriza es siempre el backend.

## Tecnologías

- **Base:** React 19, TypeScript estricto y Vite 8
- **Interfaz:** Tailwind CSS 4, shadcn/ui, Motion, Lucide, dnd-kit y Recharts
- **Datos y formularios:** TanStack Query, React Hook Form y Zod
- **Rutas:** React Router
- **Pruebas:** Vitest, Testing Library, MSW, Playwright y axe
- **Despliegue e integración continua:** Vercel y GitHub Actions

## Cómo montar el proyecto

Necesitas Git, Node.js 24 y el [backend](https://github.com/mrDesing502/FormMorph-backend) corriendo en `http://localhost:3000`.

```bash
git clone https://github.com/mrDesing502/FormMorph-frontend.git
cd FormMorph-frontend
npm ci
cp .env.example .env.local
npm run dev
```

Abre http://localhost:5173. La API de producción no acepta peticiones desde `localhost`: usa el backend local.

| Variable | Descripción |
| --- | --- |
| `VITE_API_URL` | URL base del backend, sin `/v1` |

Toda variable `VITE_*` queda visible en el navegador: nunca pongas secretos ahí.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila para producción en `dist/` |
| `npm run typecheck` | Revisa los tipos |
| `npm run lint` | Revisa el código con ESLint |
| `npm test` | Pruebas unitarias con Vitest |
| `npm run check` | Tipos, lint, pruebas y build |
| `npm run e2e` | Pruebas de punta a punta con Playwright |

Las pruebas e2e usan el backend real con una base en memoria, nunca producción. Requisitos:

- El repo del backend en `../FormMorph-backend`, o su ruta en `FORMMORPH_BACKEND_DIR`, con `npm ci` hecho.
- Chromium de Playwright: `npx playwright install chromium`.

## Estructura

```text
src/
├── api/          Cliente HTTP, registro de endpoints y errores
├── components/   Componentes compartidos; ui/ para shadcn
├── config/       Variables de entorno validadas
├── features/     Una carpeta por dominio: auth, forms, analytics, org, platform…
├── lib/          Utilidades puras: condiciones, fechas, permisos
├── routes/       Rutas y layouts
└── styles/       Tokens del sistema de diseño
tests/            Pruebas unitarias; e2e/ para Playwright
```

## Despliegue

El proyecto `formmorph` de Vercel no está conectado a Git: fusionar no publica. Desde una copia limpia de `main`:

```bash
vercel link --project formmorph
vercel deploy --prod
```

- `VITE_API_URL` se define en Vercel, en el entorno Production.
- Si cambia el dominio de la API, actualiza también `connect-src` y el rewrite de `/health` en `vercel.json`.
- Si cambia el dominio del frontend, actualiza `APP_URL` y `CORS_ORIGINS` en el backend.
- Cuando un cambio toca los dos repos, publica primero el backend.

## Documentación

- [Plan y bitácora](docs/PLAN.md)
- [Sistema de diseño](design-system/MASTER.md)

## Contribuir

Crea una rama `feat/…`, `fix/…` o `docs/…` desde `dev` y abre el PR hacia `dev`. Formato de commits: `feat(<pantalla>): …` o `fix(<pantalla>): …`.

## Autor

**José Guillermo Rodríguez Samcam** · [@joguisam-gt](https://github.com/joguisam-gt)
