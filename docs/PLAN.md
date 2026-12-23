# FormMorph frontend — Plan de implementación

> **Estado:** documentos aprobados el 2026-12-22. Fase 1 autorizada por el usuario el mismo día.
> Una fase por sesión. Al terminar una tarea se marca `[x]` y se anota lo decidido o pendiente en «Bitácora».

**Objetivo:** web en español para tres públicos, con los 50 endpoints de `/v1` accesibles desde la interfaz:
- quien **responde** un formulario por link o QR, sobre todo en el móvil y sin cuenta;
- el **equipo** de cada organización (clínicas, agencias, soporte, RR. HH.): `owner`, `editor`, `viewer`;
- el **superadmin** de la plataforma.

**Mercado:** solo Guatemala. Fechas en `es-GT`, zona `America/Guatemala`.

**Documentos relacionados**
- Reglas del proyecto: `CLAUDE.md` · Reparto de agentes: `AGENTS.md`
- Diseño visual: `design-system/MASTER.md`
- Backend: `~/Desktop/FormMorph-backend` (spec en `docs/superpowers/specs/2026-12-21-formmorph-backend-design.md`)
- API en producción: `https://formmorph-backend.vercel.app`

## Decisiones de arquitectura
- **Vite + React + TypeScript**, sin Next.js: la API es un servicio aparte y casi todo está tras un login. El backend ya
  usa `http://localhost:5173` como URL local del frontend.
- **Librerías:** Tailwind, shadcn/ui, React Router, TanStack Query, React Hook Form, Zod, Motion, dnd-kit, Recharts,
  Lucide, un generador de QR, Vitest, Testing Library, MSW y Playwright.
- **`/v1` se llama directo desde el navegador**, sin pasar por un proxy de Vercel. El backend limita por IP con un solo
  salto de confianza: con un proxy, todos los visitantes compartirían el mismo límite.
- **`/health` sí va por proxy** (Vite en local, rewrite en Vercel), porque el backend no le pone cabeceras CORS.
- **Sesión:** JWT de 15 min sin refresh, en `sessionStorage`. Las sesiones de organización y de plataforma van separadas.
  Al vencer se abre un modal de reingreso; la pantalla y los cambios sin guardar no se pierden.
- **El rol se lee del JWT solo para mostrar u ocultar.** Quien autoriza es siempre el backend.
- **Validación:** esquemas Zod propios que replican los del backend. Los `code` de error se traducen en un único mapa.
- **Registro de endpoints:** `src/api/endpoints.ts` lista los 50. Un test falla si alguno no lo usa ninguna pantalla.

## Mapa de rutas
- Públicas: `/` · `/solicitar` · `/login` · `/invites/:token` · `/f/:slug` · `/plataforma/login`
- Organización: `/app` · `/app/formularios` · `/app/formularios/:id/(editar|versiones|analisis|respuestas|compartir|ajustes)` ·
  `/app/respuestas/:id` · `/app/plantillas` · `/app/segmentos` · `/app/miembros` · `/app/api-keys` · `/app/ajustes`
- Plataforma: `/plataforma` · `/plataforma/organizaciones` · `/plataforma/plantillas` ·
  `/plataforma/plantillas/(nueva|:id)` · `/plataforma/api-keys`

`/invites/:token` no se puede renombrar: el backend genera los links con esa ruta.

---

## Fase 0 — Documentos
- [x] **0.1** `docs/PLAN.md`, `CLAUDE.md`, `AGENTS.md` y `design-system/MASTER.md`.
- [x] **0.2** Revisión y aprobación del usuario. *La fase 1 espera su orden expresa.*

## Fase 1 — Base
- [x] **1.1 Proyecto.** Vite, TypeScript estricto, ESLint, Tailwind, Vitest y `.env.example` con `VITE_API_URL`.
  - Terminado: `npm run check` (tipos, lint, tests y build) en verde.
- [x] **1.2 Tokens y tema.** Colores, tipografías locales, radios, sombras y movimiento de `MASTER.md`. Claro y oscuro.
  - Terminado: ningún color fijo dentro de componentes; el tema cambia sin parpadeo al cargar. Depende de 1.1.
- [x] **1.3 Componentes base.** Botón, campo, selector, diálogo, panel lateral, tabla, tabs, avisos, skeleton, estado
  vacío y estado de error, con galería solo para desarrollo.
  - Terminado: todos con hover, foco, carga, error y deshabilitado; se usan con teclado. Depende de 1.2.
- [x] **1.4 Cliente de API.** Registro de endpoints, token, errores `{ error: { code, message, details } }`, paginación
  por cursor, `204` y `429`.
  - Terminado: tests con MSW para éxito, 400 con detalles, 401, 403, 404, 409, 410, 429 y sin red. Depende de 1.1.
- [x] **1.5 Estructura y navegación.** Layouts público, organización y plataforma; rutas protegidas; menú por rol;
  barra lateral en escritorio y navegación inferior en móvil; indicador de `/health`.
  - Terminado: un `viewer` no ve acciones de `editor`; sin scroll horizontal a 375 px. Depende de 1.3 y 1.4.
- [x] **1.6 CI.** GitHub Actions con tipos, lint, tests, build y `npm audit` en PR y en push a `dev` y `main`.
  - Hecho: hook `pre-push` y pasos de npm obligatorios en el workflow. En verde en GitHub en el PR #3.
  - Terminado: CI en verde con el proyecto de la 1.1 y hook `pre-push`, como en el backend.
- [ ] **Control:** revisión del usuario sobre la galería y la navegación.

## Fase B — Lecturas que faltan en el backend (antes de la fase 2)
Repo `FormMorph-backend`, rama `feat/frontend-reads` creada desde `dev`, con PR a `dev`. Sigue el `CLAUDE.md` de ese repo:
test primero, capas `routes → controller → service → repository` y README actualizado. Ningún cambio rompe lo que ya existe.

- [x] **B.1 `GET /v1/platform/templates`** (token de plataforma). Igual que `GET /v1/templates`: `industry?`, `limit`,
  `cursor` → `{ items, nextCursor }`.
  - Terminado: el superadmin lista; un token de organización recibe 401.
- [x] **B.2 `GET /v1/org`** (`owner`, `editor`, `viewer`) → `{ id, orgName, industry, limits, retentionDays }`, con
  `retentionDays: null` si no está configurado.
  - Terminado: nunca salen la DEK, `kekVersion` ni los datos de contacto; cada organización ve solo la suya.
- [x] **B.3 Nombres en `ORG_REQUIRED`.** El 400 de `POST /v1/auth/login` añade `orgs: [{ id, name }]` a `details` y
  conserva `orgIds`.
  - Terminado: los nombres solo aparecen si la contraseña es correcta.
- [x] **B.4 `GET /v1/invites/:token`** (público, con rate limit) → `{ orgName, role, expiresAt }`. No consume la invitación.
  - Terminado: mismos errores que al aceptar (`INVITE_INVALID`, `INVITE_EXPIRED` y organización no activa); el token no
    aparece en logs.
- [x] **B.5 Cabeceras visibles por CORS** (propuesta al hacer la 1.4; aprobada por el usuario). `exposedHeaders` con
  `Retry-After` y `Content-Disposition`; hoy el navegador no puede leer cuánto esperar tras un 429 ni el nombre del CSV.
  - Terminado: un test comprueba ambas cabeceras en `/v1` y `Retry-After` en `/v1/public`.
- [ ] **Control:** `npm run check` en verde, revisión de seguridad de B.3 y B.4, y despliegue autorizado por el usuario.

## Fase 2 — Accesos (5 endpoints)
- [x] **2.1 Landing** en `/`: qué es, casos por industria y demostración del «morph». Lleva a solicitar acceso.
- [x] **2.2 Solicitar organización.** `POST /org-requests`
  - Terminado: confirma que queda pendiente de aprobación; trata `ORG_REQUEST_PENDING` y el límite de 5 por hora.
- [x] **2.3 Login de organización.** `POST /auth/login`
  - Terminado: con varias organizaciones muestra sus nombres; trata `ORG_SUSPENDED`, `ORG_NOT_ACTIVE` y 429.
- [x] **2.4 Aceptar invitación.** `GET /invites/:token` · `POST /invites/:token/accept`
  - Terminado: muestra organización y rol; sirve para cuentas nuevas y existentes; distingue vencida de inválida.
- [x] **2.5 Login de superadmin.** `POST /platform/auth/login`, con código TOTP de 6 dígitos que se puede pegar.
- [x] **2.6 Reingreso.** Modal al vencer el token.
  - Terminado: un test vence la sesión a mitad de una edición y no se pierde nada.
- [x] **Control:** los tres roles y el superadmin entran y ven solo su menú.
  - Hecho en local con el backend real y Playwright; en producción se repite en el Control de la fase 8.

## Fase 3 — Formularios (11 endpoints)
- [x] **3.1 Lista y creación.** `GET /forms` · `POST /forms`
  - Terminado: carga por cursor, estado vacío y aviso de `LIMIT_REACHED` con el máximo de formularios.
- [x] **3.2 Plantillas.** `GET /templates` · `POST /templates/:id/clone`
  - Terminado: filtro por industria, vista previa y clonado que abre el editor.
- [x] **3.3 Editor: estructura.** `GET /forms/:id` · `PUT /forms/:id/draft`
  - Terminado: añadir, duplicar, borrar con deshacer y ordenar (también con teclado); autoguardado con estado visible.
- [x] **3.4 Editor: propiedades** de los 11 tipos: texto corto, texto largo, email, teléfono, fecha, sí/no, NPS, opción
  única, opción múltiple, número y escala.
  - Terminado: `fieldKey` se genera solo y no cambia al editar la pregunta; validación igual a la del backend.
- [x] **3.5 Editor: condiciones** `visibleIf` y `requiredIf`, con grupos «todas» y «alguna».
  - Terminado: solo ofrece campos anteriores y operadores compatibles; al reordenar avisa si rompe una condición.
- [x] **3.6 Vista previa** en móvil y escritorio. Aquí nacen el renderizador y el evaluador de condiciones que usa la fase 4.
- [x] **3.7 Ajustes, publicar y archivar.** `PATCH /forms/:id` · `POST /forms/:id/publish` · `POST /forms/:id/archive`
  - Terminado: título, anónimo, cierre, cupo y texto de consentimiento; confirma antes de archivar, porque no se puede
    deshacer; trata `NO_FIELDS`, `ANONYMOUS_SENSITIVE_FIELD` y `VERSION_CONFLICT`.
- [x] **3.8 Versiones.** `GET /forms/:id/versions` · `GET /forms/:id/versions/:v`
  - Terminado: línea de tiempo y diferencias entre dos versiones.
- [x] **Control:** crear, publicar, editar y volver a publicar genera la v2 sin cambiar la v1.
  - Hecho en local con el backend real y Playwright; en producción se repite en el Control de la fase 8.

## Fase 4 — Formulario público (2 endpoints)
- [x] **4.1 Responder.** `GET /public/forms/:slug`: paso a paso, progreso, lógica condicional, teclado y táctil.
  - Terminado: se completa a 375 px; no carga el código del panel de administración.
- [x] **4.2 Consentimiento y envío.** `POST /public/forms/:slug/responses`
  - Terminado: consentimiento de datos y de marketing separados y sin marcar; envía la versión mostrada; un error del
    servidor lleva al campo sin borrar respuestas; incluye el honeypot `website`, oculto también a lectores de pantalla.
- [x] **4.3 Estados finales:** gracias, cerrado, cupo lleno, organización suspendida, no existe y sin conexión.
- [x] **4.4 Compartir.** Link, QR descargable (PNG y SVG) y texto para WhatsApp.
- [ ] **Control:** envío real desde un teléfono escaneando el QR.

## Fase 5 — Análisis (8 endpoints)
- [x] **5.1 Estadísticas.** `GET /forms/:id/stats`: total, tendencia, opciones, promedio, NPS y tasa de respuesta.
  - Terminado: filtros por versión, fechas y día o semana guardados en la URL; cada gráfica tiene su tabla.
- [x] **5.2 Formularios anónimos.** Explica los grupos ocultos (`suppressed` y opciones ausentes).
  - Terminado: nunca muestra «0» donde el dato real es «oculto por privacidad».
- [x] **5.3 Comparar versiones.** `GET /forms/:id/stats/compare`, con un máximo de 10 versiones.
- [x] **5.4 Respuestas.** `GET /forms/:id/responses` · `GET /responses/:id`
  - Terminado: filtros, posibles duplicados marcados y etiquetas según la versión de cada respuesta.
- [x] **5.5 Revelar datos sensibles.** `GET /responses/:id?reveal=true`, solo `owner` y `editor`.
  - Terminado: avisa de que queda registrado; el dato no se guarda en caché y desaparece al salir.
- [x] **5.6 Segmentos.** `POST /forms/:id/segments/preview` · `POST /segments` · `GET /segments`
  - Terminado: reutiliza el constructor de condiciones y actualiza el conteo mientras se edita.
- [x] **5.7 Exportar contactos.** `POST /forms/:id/exports/contacts`
  - Terminado: explica que solo salen quienes aceptaron marketing; añade BOM para que Excel respete los acentos; trata
    `EXPORT_TOO_LARGE` y `ANONYMOUS_FORM`.
- [x] **5.8 Inicio `/app`.** Resumen de formularios, tendencia y accesos rápidos con los endpoints anteriores.
- [x] **Control:** las cifras coinciden con la API para un formulario normal y otro anónimo.
  - Hecho en local con el backend real y Playwright; en producción se repite en el Control de la fase 8.

## Fase 6 — Organización (9 endpoints)
- [x] **6.1 Miembros.** `GET /members` · `POST /members/invites` · `DELETE /members/:userId`
  - Terminado: link de invitación para copiar con su vencimiento de 72 h; trata `LAST_OWNER`.
- [x] **6.2 Ajustes.** `GET /org` · `PATCH /org/settings`
  - Terminado: muestra nombre, límites y retención actual; confirma antes de activar un borrado automático.
- [x] **6.3 Derecho al olvido.** `POST /responses/erase`, solo `owner`.
  - Terminado: hay que volver a escribir el email o teléfono para confirmar; informa cuántas respuestas se borraron.
- [x] **6.4 API keys.** `GET /api-keys` · `POST /api-keys` · `DELETE /api-keys/:id`
  - Terminado: la clave se muestra una sola vez y no se guarda; los permisos se explican en lenguaje sencillo.
- [x] **6.5 Guía de conexión a `/mcp`** con la configuración lista para copiar.
- [x] **Control:** `owner`, `editor` y `viewer` ven solo lo permitido.
  - Hecho en local con el backend real y Playwright; en producción se repite en el Control de la fase 8.

## Fase 7 — Plataforma (15 endpoints)
- [x] **7.1 Panel.** `GET /platform/stats`: estados, respuestas por día, inactivas y cerca del límite.
- [x] **7.2 Aprobaciones.** `GET /platform/orgs` · `POST /platform/orgs/:id/approve` · `POST /platform/orgs/:id/reject`
  - Terminado: al aprobar entrega el link del owner para copiar; rechazar exige un motivo.
- [x] **7.3 Gestión.** `POST …/suspend` · `POST …/reactivate` · `PATCH …/limits` · `POST …/owner-invite`
  - Terminado: solo aparecen las acciones válidas para cada estado; trata `INVALID_ORG_STATUS` y `OWNER_ALREADY_EXISTS`.
- [x] **7.4 Plantillas.** `GET`, `POST /platform/templates` · `PUT`, `DELETE /platform/templates/:id`
  - Terminado: reutiliza el editor de la fase 3. Depende de B.1.
- [x] **7.5 API keys de plataforma.** `GET`, `POST /platform/api-keys` · `DELETE /platform/api-keys/:id`
- [x] **Control:** solicitud → aprobación → link del owner → primer login, de punta a punta.
  - Hecho en local con el backend real y base en memoria; en producción se repite en el Control de la fase 8.

## Fase 8 — Calidad y publicación
- [x] **8.1 Playwright** con los cuatro recorridos de control, contra un backend de prueba y nunca contra producción.
- [x] **8.2 Accesibilidad.** WCAG 2.2 AA, teclado, lector de pantalla y movimiento reducido.
- [x] **8.3 Rendimiento.** LCP < 2.5 s, INP < 200 ms y CLS < 0.1; prioridad para `/f/:slug`.
- [x] **8.4 Seguridad.** CSP y cabeceras, `noindex` en rutas privadas y de invitación, y ningún secreto en el bundle.
- [x] **8.5 Publicación en Vercel**, con autorización del usuario. En el backend: `APP_URL` y `CORS_ORIGINS` con el dominio final.
- [ ] **Control:** prueba completa en producción aprobada por el usuario.

---

## Cobertura
- Endpoints actuales de `/v1`: 47. Con B.1, B.2 y B.4: **50**. B.3 amplía uno existente.
- Por fase: 5 (F2) + 11 (F3) + 2 (F4) + 8 (F5) + 9 (F6) + 15 (F7) = 50. En F5, `GET /responses/:id` cuenta una vez, con o
  sin `reveal`.
- Fuera de `/v1`: `/health` (indicador de estado), `/mcp` (guía 6.5), `/` (informativo, sin pantalla) y
  `/api/cron/purge` (**excluido**: usa un secreto del servidor que no puede llegar al navegador).

## Riesgos
- **Sesión de 15 min:** molesta en ediciones largas. Se mitiga con autoguardado y reingreso; un refresh token en el
  backend sería otra decisión.
- **Reglas duplicadas** (condiciones y validación): el frontend puede desviarse del backend. Se mitiga con casos de prueba
  tomados de los tests del backend.
- **Dos personas editando el mismo borrador:** el backend guarda el último cambio sin avisar. Queda como limitación conocida.
- **Exceso de animación:** solo se anima lo que explica un cambio; se mide en un móvil de gama media.

## Preguntas abiertas
- Ninguna. Dominio del frontend: `formmorph.vercel.app`.

## Bitácora
- **2026-12-22 · Fase 0:** el usuario aprobó sumar las cuatro lecturas del backend en una rama aparte, antes de la fase 2,
  y pidió no generar código hasta que lo indique.
  Aprobó los documentos, incluida la dirección jade y coral de `MASTER.md`, y adelantar el workflow de CI (1.6).
- **2026-12-22 · 1.1:** proyecto creado en la rama `feat/base`. ESLint 9 (jsx-a11y aún no admite la 10) y TypeScript 6.0
  (typescript-eslint no admite la 7). Pendiente para la 8.5: definir `VITE_API_URL` en Vercel; sin ella la app no arranca.
- **2026-12-22 · 1.2:** tokens en `src/styles/tokens.css`, sin la paleta por defecto de Tailwind; un test calcula el contraste
  y otro prohíbe colores fijos fuera de `src/styles`. `primary-hover` oscuro: `#66DCC6`. Se añadieron dos superficies oscuras
  que no estaban en `MASTER.md`: elevada `#152B27` y flotante `#172F2B`. `public/theme-init.js` evita el parpadeo sin script
  inline, para la CSP de la 8.4.
- **2026-12-22 · 1.4:** `src/api/` y `src/lib/session.ts`. Los 47 endpoints actuales coinciden con el backend.
  - La sesión vence solo cuando el backend responde 401, no por el reloj del equipo. Red y 5xx se reintentan hasta 2 veces;
    un 429, una vez y solo si se conoce la espera; las mutaciones, nunca.
  - `LIMIT_REACHED` llega como 403 (formularios, API keys) y 410 (cupo público): cada pantalla afina el texto por status.
  - Pendiente: vaciar la caché al cerrar o cambiar de sesión (fase 2), decidir qué hacer con `MEMBERSHIP_REVOKED` (2.6) y
    `gcTime: 0` al revelar datos (5.5).
  - Revisión de seguridad sin hallazgos graves. Corregido con test: no se siguen redirecciones, la espera de reintento tiene
    un tope de 60 s y la sesión vive en memoria si el navegador bloquea `sessionStorage`.
  - Toda pantalla que lea datos debe pasar su `schema` a `apiRequest`, que es opcional en la firma.
- **2026-12-22 · 1.3:** componentes en `src/components/` y galería en `/dev/componentes`, que no entra en el build. Animaciones
  solo con CSS; Motion queda para el «morph». En shadcn `accent` es fondo de hover: aquí es coral, así que se usa `muted`.
  Con `ErrorSummary` y react-hook-form hay que pasar `shouldFocusError: false` y `submitCount`.
- **2026-12-22 · 1.5:** rutas en `src/routes/`, con páginas provisionales para lo que falta. Permisos en `src/lib/permissions.ts`,
  tomados de los `requireRole` del backend. `/dev/sesion` abre sesiones ficticias para revisar la navegación; no entra en el build.
  - `/app/ajustes` es solo para `owner`. Con B.2 hay que decidir si `editor` y `viewer` pueden verla (6.2).
  - El login (2.3 y 2.5) debe pasar `?destino=` por `safeDestination` antes de navegar.
  - El fragmento inicial pesa 158 kB en gzip y también lo descarga `/f/:slug`. Reducirlo en la 4.1 y medirlo en la 8.3.
- **2026-12-22 · Revisión de la fase 1:** corregidos seis puntos. Los principales: contraste de la pestaña activa al pasar el
  mouse, foco del resumen de errores en cada envío fallido y `/app/formularios/:id`, que ahora abre `versiones`.
  CI en verde en el PR #3. Falta para cerrar la fase la revisión del usuario (Control). El «sin scroll
  horizontal» se comprobó en navegador; se automatizará con Playwright en la 8.1.
- **2026-12-22 · Fase B:** B.1 a B.5 hechas en `feat/frontend-reads` del backend, con PR a `dev`. `npm run check` en verde y revisión
  de seguridad apta. Falta: fusionar el PR y desplegar.
  - `GET /invites/:token`: 20 por minuto por IP. Usada o inexistente, 410 `INVITE_INVALID`; vencida, 410 `INVITE_EXPIRED`;
    organización suspendida o no activa, 403.
  - `ORG_REQUIRED` también lista organizaciones suspendidas: el error de estado llega al elegirlas (2.3).
  - `GET /org` valida solo el token, como los demás GET: un miembro eliminado sigue leyendo hasta 15 min.
  - Al empezar la fase 2, declarar en `src/api/endpoints.ts` los tres endpoints nuevos (47 → 50).
- **2026-12-22 · Fase 2:** 2.1 a 2.6 hechas en `feat/accesos`, creada desde `dev`. `npm run check` en verde con 312 pruebas,
  todas con respuestas simuladas. Los 50 endpoints están en `endpoints.ts`, ya sin la marca `pendingBackend`.
  - Para el Control hace falta desplegar el backend: `GET /invites/:token` y `GET /org` dan 404 en producción hasta fusionar el
    PR #36 (`dev` → `main`).
  - Reingreso: se acepta solo la misma cuenta y organización; se repiten las consultas fallidas, nunca las mutaciones. El
    editor (3.3) debe volver a guardar por su cuenta tras reingresar.
  - `MEMBERSHIP_REVOKED` cierra la sesión de organización y avisa una sola vez: reingresar no serviría.
  - Aceptar una invitación no abre sesión, porque la API no devuelve token: lleva a `/login`.
  - La API no tiene recuperación de contraseña: no se ofrece. Falta decidir si se agrega al backend.
  - El «morph» de la landing usa CSS, no Motion. Los errores de formulario comunes están en `src/lib/form-errors.ts`.
  - Revisión de seguridad sin hallazgos graves. Corregido con test: tras aceptar una invitación, «Entrar» no reutiliza la sesión
    de otra organización, y volver a la pestaña no cambia el éxito por «no es válida».
  - Revisión visual a 375, 768 y 1440 px sin fallos. Sin probar: lector de pantalla, zoom al 200 % y movimiento reducido (8.2).
- **2026-12-22 · Fase 3:** 3.1 a 3.8 hechas en `feat/formularios`, creada desde `dev`. `npm run check` en verde con 569 pruebas y
  recorrido en navegador contra un servidor falso, incluido el del Control: publicar la v2 no cambia la v1. Falta repetirlo con el
  backend real y la revisión del usuario.
  - Base compartida en `src/lib/`: `form-schema`, `conditions` y `answers` replican el backend. Renderizador único en
    `components/questions`, vista previa en `components/form-preview` y condiciones en `components/conditions`.
  - `fieldKey` es la cabecera del CSV: sale del primer texto que se escribe, con un sufijo aleatorio para no repetir la de una
    pregunta borrada, y queda fija antes de publicar.
  - El autoguardado solo envía borradores válidos; lo que está a medias cuenta como «por corregir» e impide publicar. Una condición
    que pide una opción borrada también, aunque el backend la aceptaría.
  - El consentimiento vive en el borrador: se edita en Ajustes y se aplica al volver a publicar.
  - Falta en la API: un endpoint que liste industrias. El filtro solo ofrece las de las plantillas ya cargadas.
  - Para la 4.1: usar `QuestionField`; un número a medias se emite como texto para que se marque inválida.
  - Para la 5.6: `ConditionBuilder` funciona sin `memory`; poner `key` por cada filtro.
  - Sin probar: lector de pantalla, movimiento reducido, arrastre táctil, Safari y Firefox (8.1 y 8.2).
- **2026-12-22 · Fase 4:** 4.1 a 4.4 hechas en `feat/formulario-publico`, creada desde `dev`. `npm run check` en verde con 627 pruebas y
  revisión en navegador con API simulada a 375, 768 y 1440 px. Falta el Control: envío real desde un teléfono con el QR.
  - `/f/:slug` tiene entrada propia (`src/boot.tsx`), sin React Router ni panel: los enlaces hacia ella son `<a href>`, nunca
    `<Link>`. Descarga unos 139 kB de JS en gzip, más 19 kB diferidos del botón de tema. Seguir reduciéndolo en la 8.3.
  - El consentimiento de datos se pide solo si hay campos sensibles; el de marketing, solo si se respondió un correo o teléfono. Si no
    se mostró el de datos, `given` va en `false`.
  - El paso final no lista las respuestas, por privacidad. Las respuestas viven solo en memoria: recargar las borra.
  - Tras un fallo de red no se sabe si el envío llegó: el aviso lo dice así, y reintentar puede crear un posible duplicado.
  - Si un formulario publicado se archiva o cierra, Compartir avisa pero conserva el link y el QR.
  - Falta en la API: `GET /public/forms/:slug` no trae el nombre de la organización; quien responde no ve quién pide sus datos.
  - Sin probar: teléfono real (gesto atrás, escaneo del QR), descargas del QR y lector de pantalla.
- **2026-12-22 · Fase 5, decisiones previas** (rama `feat/analisis`, creada desde `dev`):
  - Lo que usan varias features vive fuera de ellas: lecturas en `src/api/{forms,stats,segments}.ts`, esquema en `src/lib/stats.ts`,
    gráficas en `src/components/charts` y la ficha de cada pregunta en `src/components/stats`.
  - En anónimos, lo que falta (`suppressed`, pregunta, opción, rango o día) se muestra como «oculto por privacidad». Una opción ausente
    puede tener de 0 a 4 respuestas: no se distingue y se dice así. Nunca se deduce restando del total.
  - Los filtros de fecha son días de Guatemala. La API agrupa la tendencia por día UTC: el día cambia a las 6:00 p. m. y la pantalla lo avisa.
  - Exportar vive en «Respuestas»; un segmento enlaza allí con `?segmento=<id>`.
  - El inicio pide las estadísticas de pocos formularios recientes: la API no tiene un resumen de toda la organización.
- **2026-12-22 · Fase 5:** 5.1 a 5.8 hechas en `feat/analisis`. `npm run check` en verde y revisión en Chromium con API simulada a 375, 768,
  1024 y 1440 px. Falta el Control: comparar las cifras con la API real en un formulario normal y otro anónimo.
  - **Por decidir en el backend, privacidad:** `GET /forms/:id/responses` entrega una por una las respuestas anónimas aunque haya menos de 5,
    lo que anula la supresión de las estadísticas. Además, una única opción oculta se puede deducir restando del total.
  - Falta en la API: agrupar la tendencia por día de Guatemala, un resumen de toda la organización, exportar por fechas, y editar o borrar
    segmentos. En anónimos tampoco dice si el último rango numérico visible es el último real: se rotula sin afirmarlo.
  - Producción: `GET /v1/org` responde 404 aunque los PR #35 y #36 están fusionados. Desplegar antes de la fase 6.
  - Lo revelado vive solo en estado local y se borra al salir, ocultar, esconder la pestaña o vencer la sesión. Cada revelado o
    exportación queda auditado: sin reintentos automáticos. El CSV tampoco pasa por la caché de TanStack Query.
  - El inicio pide 4 estadísticas como máximo al cargar, y una más si se elige otro formulario. «Crear» lleva a la lista: el diálogo no tiene URL.
  - Daltonismo: en claro, coral y ámbar (detractores y pasivos) casi no se distinguen. Se compensa con rayas, icono y etiqueta;
    cambiar los tonos en `MASTER.md` queda a decisión del usuario.
  - Corregido con test: `--color-on-warning` no estaba declarado y los avisos ámbar no se leían en oscuro, también en pantallas anteriores.
  - `apiRequestText` ya solo lo usa su test: `apiRequestFile` lo sustituye. Se puede quitar.
  - Sin probar: Safari, Firefox, teléfono real, lector de pantalla y «Cargar más» en navegador (8.1 y 8.2).
- **2026-12-22 · Fase 6, decisiones previas** (rama `feat/organizacion`, creada desde `feat/analisis` porque el PR #7 sigue abierto):
  - `/app/ajustes` la ven los tres roles (permiso `org.read`, igual que `GET /org`); cambiar la retención y borrar datos, solo `owner`.
  - `CopyField` y `useCopy` viven en `src/components/`. Lo de API keys que reutilizará la 7.5 va en `src/components/api-keys/`.
  - Links de invitación, claves y el correo o teléfono por borrar viven solo en estado local, nunca en la caché de TanStack Query.
- **2026-12-22 · Fase 6:** 6.1 a 6.5 hechas en `feat/organizacion`. `npm run check` en verde con 789 pruebas, revisión de seguridad sin
  hallazgos y revisión en Chromium con API simulada a 375, 768, 1024 y 1440 px. Falta el Control: los tres roles contra la API real.
  - Antes del Control hay que desplegar el backend: `GET /v1/org` sigue en 404 en producción y Ajustes depende de él.
  - Quitar a una persona no revoca las API keys que creó: la pantalla lo avisa. Decidir si el backend debe revocarlas.
  - Falta en la API: listar o anular invitaciones, saber cuántas respuestas coinciden antes de borrarlas y el nombre de quien creó cada clave.
  - Olvido: el teléfono exige 8 dígitos o más. Si no llega la respuesta, se avisa de que no se sabe si se completó.
  - Con la clave a la vista no se puede salir sin pulsar «Ya la guardé». El link de invitación sí se cierra con Escape.
  - Para la 7.5: reutilizar `src/components/api-keys/` con `sessionScope="platform"`. También son compartidos `LeaveGuard` y `useWide`.
  - Sin probar: la guía de `/mcp` con un cliente real, lector de pantalla y zoom al 200 % (8.2).
- **2026-12-22 · Fase 7, decisiones previas** (rama `feat/plataforma`, creada desde `feat/organizacion`; el PR #8 ya está fusionado):
  - Rutas nuevas: `/plataforma/plantillas/nueva` y `/plataforma/plantillas/:id`. El filtro de organizaciones va en `?estado=<status>`;
    sin él se ven todas. El panel enlaza allí con `?estado=pending`.
  - El lienzo del editor sale a `src/components/form-editor/`: lo usan formularios y plantillas. Las plantillas se guardan con botón,
    sin autoguardado, porque un cambio lo ven de inmediato todas las organizaciones.
  - La API no tiene `GET /platform/templates/:id`: la edición busca la plantilla recorriendo la lista.
  - El link del owner vive solo en estado local, nunca en la caché de TanStack Query.
- **2026-12-22 · Fase 7:** 7.1 a 7.5 hechas en `feat/plataforma`. `npm run check` en verde con 837 pruebas y revisión en Chrome con API
  simulada a 375, 390, 834 y 1512 px, en claro y oscuro, sin violaciones de axe. Falta el Control, con el backend desplegado.
  - Los 50 endpoints se usan: el test de `endpoints.test.ts` ya no admite pendientes.
  - Aprobar sin respuesta clara: no se reintenta. Si la organización aparece activa, se crea un link nuevo desde su ficha.
  - Crear una plantilla sin respuesta clara: hay que revisar la lista antes de repetir. Se reconoce por título y `fieldKey`.
  - Revisión de seguridad: solo hallazgos bajos. Corregido con test: cambiar de filtro, o una respuesta tardía de otra organización, ya no
    cierra el link del owner. Decidido: al vencer la sesión, el link o la clave a la vista siguen ahí hasta cerrar, porque no se recuperan.
  - Falta en la API: saber si una organización ya tiene owner, buscar organizaciones por nombre, leer una plantilla por id y listar industrias.
    Quien pide acceso no recibe aviso de aprobación ni de rechazo.
  - Sin probar: API real, lector de pantalla, Safari, Firefox, teléfono real, y el diálogo del link en oscuro y a 834 px (8.1 y 8.2).
- **2026-12-22 · Control de la fase 7:** recorrido en Chromium contra el backend real en local (mismo código que su `main`), con
  `mongodb-memory-server` y claves de prueba. 19 pasos sin errores de consola, de axe ni scroll horizontal; no hubo que cambiar código.
  - Cubre el recorrido del Control y además: link anulado o ya usado, `OWNER_ALREADY_EXISTS`, límites, suspender, reactivar, rechazar,
    crear, editar y borrar una plantilla, y crear y revocar una API key. El diálogo del link se revisó a 375, 834 y 1440 px, claro y oscuro.
  - **Producción sigue sin desplegar:** `GET /v1/org` responde 404. Hace falta antes de los Controles pendientes y de la 8.5.
  - Para la 8.1: el mismo montaje sirve de backend de prueba. `/org-requests` admite 5 por hora por IP: reiniciar la API en cada corrida.
  - Con el equipo muy cargado fallaron una vez dos pruebas (`platform-templates` y `segments`), al parecer por el segundo de espera de
    `findBy`. Solas pasan, y la suite completa también (837). Si se repite en CI, subir `asyncUtilTimeout`.
- **2026-12-22 · Fase 8:** 8.1 a 8.4 hechas en `feat/calidad`, creada desde `dev`. Typecheck, lint y build en verde, 885 pruebas unitarias y
  82 de Playwright. Faltan la 8.5 y su Control.
  - **Privacidad (backend):** el derecho al olvido no encontraba correos ni teléfonos de preguntas sin marcar como sensibles. Corregido en
    `fix/erase-plain-contacts` del backend. Al publicar: primero el backend, luego `npm run db:backfill-contacts` y al final el frontend.
    El job `e2e` de CI necesita esa rama fusionada.
  - **8.1:** `npm run e2e` levanta el backend real (`FORMMORPH_BACKEND_DIR`, por defecto `../FormMorph-backend`) con Mongo en memoria y sirve
    la build con las cabeceras de `vercel.json`. `E2E_REUSE=1` usa servidores ya abiertos. No correrlo a la vez que vitest: se agotan las esperas.
    El job `e2e` de CI aún no ha corrido en GitHub. El 500 y el 401 de sesión vencida son simulados.
  - **8.2:** 27 pantallas con axe en claro y oscuro, de 320 a 1440 px. Corregidos: título de la portada, desplazamiento suave con movimiento
    reducido y nombres cortados en la barra inferior al 200 %. Sin probar: VoiceOver o NVDA, Safari, Firefox, teléfono real y axe en estados
    de carga, vacío y error.
  - **8.3:** LCP de `/f/:slug` 1.79 → 1.54 s, `/` 1.87 s y `/login` 2.03 s; CLS 0; INP de 56 ms o menos (CPU x4, 1.6 Mbps, 150 ms). Falta medir en
    producción. `boot.tsx` pide los datos a la vez que el código.
  - **8.4:** `connect-src` solo admite la API de producción: si cambia su dominio, o en previews con otra API, hay que editar `vercel.json`.
    Zod va con `jitless` por la CSP. Bundle sin secretos ni source maps.
  - Por decidir: `noindex` en `/f/*` y permitir incrustar formularios en otras webs (hoy bloqueado).
  - Backend, riesgo bajo: el código TOTP del superadmin se puede reutilizar mientras siga vigente.
- **2026-12-23 · Tarea 8.5:** frontend publicado en https://formmorph.vercel.app y backend desplegado desde `main` (PR #37 y #38 del
  backend, #10 y #11 del frontend). Falta el Control.
  - La e2e del derecho al olvido fallaba en CI porque el backend de `dev` no tenía el PR #37. Fusionado: CI en verde con las 82 pruebas.
    Un PR a `main` se prueba contra `main` del backend: fusionar y publicar siempre primero el backend.
  - `APP_URL` y `CORS_ORIGINS` de producción apuntan solo al dominio nuevo: `localhost:5173` ya no puede usar la API de producción.
  - `db:backfill-contacts` ejecutado: 0 respuestas, la base de producción está vacía salvo 4 plantillas.
  - **Antes del Control:** no hay superadmin en producción. Crearlo con `seed:superadmin` del backend y guardar el URI del autenticador.
  - Vercel: proyecto `formmorph`, framework Vite fijado en sus ajustes y `VITE_API_URL` solo en Production. Sin conexión con Git:
    fusionar no publica; se usa `vercel deploy --prod` desde una copia limpia de `main`.
- **2026-12-23 · Demo:** a petición del usuario, el superadmin entra en producción sin código de 6 dígitos: `PLATFORM_TOTP=off` en el
  backend y `VITE_PLATFORM_TOTP=off` en el frontend, ambas en `on` por defecto. **Antes de tener clientes reales:** volver a `on`,
  publicar los dos repos y cambiar la contraseña de la demo.
  - Producción tiene una «Organización Demo» con un formulario y 10 respuestas ficticias.
