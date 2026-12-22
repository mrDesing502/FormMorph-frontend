# FormMorph frontend — instrucciones para Claude

Interfaz web de FormMorph: formularios versionados con analíticas para varias organizaciones. Vite · React · TypeScript ·
Tailwind · shadcn/ui · Vercel. Responder en español, corto y directo.

> **Estado actual:** solo hay documentos. No generar código, instalar dependencias ni crear el proyecto hasta que el
> usuario lo indique. Borrar este aviso cuando autorice la fase 1.

## Antes de trabajar
1. Leer `docs/PLAN.md` y seguir con la primera tarea `- [ ]` pendiente, sin pedir contexto de nuevo.
2. Si la tarea toca la interfaz, leer `design-system/MASTER.md`.
3. Ante una duda sobre la API, mirar el código de `~/Desktop/FormMorph-backend/src/modules/`. Nunca suponer un contrato.
4. Al terminar: checks en verde, marcar `[x]` y anotar decisiones o pendientes en «Bitácora».
5. Una fase por sesión. Al cerrarla, proponer una sesión nueva o `/compact`.

## Arquitectura (no romper)
```
src/api/          cliente HTTP, registro de endpoints, errores
src/features/     una carpeta por dominio: auth, forms, public-form, analytics, responses, segments, org, platform
src/components/   componentes compartidos; ui/ para shadcn
src/lib/          utilidades puras: condiciones, fechas, permisos
src/routes/       rutas y layouts: público, organización, plataforma
src/styles/       tokens del sistema de diseño
tests/            pruebas; e2e/ para Playwright
```
- Los componentes no llaman a `fetch`: todo pasa por `src/api/` y TanStack Query.
- Todo endpoint se declara en `src/api/endpoints.ts`. Un test comprueba que cada uno se usa en alguna pantalla.
- Una feature no importa archivos internos de otra; lo común sube a `components/` o `lib/`.
- El renderizador de preguntas y el evaluador de condiciones son únicos: los usan el editor, la vista previa y `/f/:slug`.
- `/f/:slug` se carga aparte del panel de administración.

## Contrato con el backend
- Base: `VITE_API_URL`. Se llama directo a `/v1`, sin proxy: el backend limita por IP. Solo `/health` va por proxy.
- Errores: `{ error: { code, message, details? } }`. Se decide por `code`, nunca por el texto de `message`.
- Listas: `{ items, nextCursor }`, máximo 100 por página. `DELETE` responde 204 sin cuerpo.
- JWT de 15 min sin refresh. Las sesiones de organización y de plataforma son independientes.
- `/invites/:token` es una ruta fija: el backend genera links con ella.
- Las condiciones solo apuntan a campos **anteriores**. `fieldKey` cumple `^[a-z][a-z0-9_]{0,39}$` y no cambia tras publicarse.
- Si falta algo en la API, anotarlo en `docs/PLAN.md` y avisar. No simularlo en la interfaz.

## Seguridad y privacidad (innegociable)
- Los datos sensibles revelados no van a `localStorage`, `sessionStorage`, URL, logs ni caché persistente.
- Las API keys y los links de invitación se muestran una vez y no se guardan.
- Ocultar un botón por rol es comodidad, no seguridad: el 403 siempre se maneja.
- Nada de `dangerouslySetInnerHTML` con contenido de usuarios o de la API.
- Toda variable `VITE_*` es pública. Nunca poner ahí secretos. `.env*` no se commitea, salvo `.env.example`.
- Los consentimientos empiezan sin marcar; el de datos y el de marketing van separados.
- En formularios anónimos, un dato oculto se muestra como «oculto por privacidad», nunca como 0.

## Interfaz
- Español de Guatemala, trato de «tú», frases cortas y sin jerga técnica.
- Toda pantalla con datos tiene cuatro estados: carga, vacío, error y contenido.
- Colores, radios, sombras y tiempos salen de los tokens, nunca escritos a mano en un componente.
- Móvil primero: 375, 768, 1024 y 1440 px, sin scroll horizontal. Zonas táctiles de 44 px o más.
- WCAG 2.2 AA: foco visible, uso completo con teclado y `prefers-reduced-motion`.
- Iconos de Lucide; nunca emojis como iconos.
- Un error de envío no borra lo que la persona escribió.

## Comandos (existirán desde la tarea 1.1)
```bash
npm run dev        # http://localhost:5173
npm run typecheck
npm run lint
npm run check      # typecheck + lint + tests + build (igual que CI)
npx vitest run --reporter=dot | tail -5
npm run e2e        # Playwright
```

## Convenciones
- `strict: true`, sin `any` (usar `unknown` y Zod). Componentes en PascalCase; el resto de archivos en kebab-case.
- Cada bug se demuestra primero con un test.
- Git: ramas `feat/…`, `fix/…` y `docs/…` desde `dev`, con PR a `dev`. Commits `feat(<pantalla>): …` o `fix(<pantalla>): …`.
- Commit, push y deploy solo cuando el usuario lo pida.
- **Sin** `Co-Authored-By` ni menciones a Claude o Anthropic en commits, PR o código.
- Repo: `github.com/mrDesing502/FormMorph-frontend`.

## Delegación
Ver `AGENTS.md`.
