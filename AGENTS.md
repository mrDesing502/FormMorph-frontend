# FormMorph frontend — agentes y modelos

La sesión principal (Opus) planifica, reparte y revisa, pero no implementa. Cada tarea de `docs/PLAN.md` va a **un**
subagente. **Nunca usar Fable ni `critico-fable`.**

> No lanzar agentes que escriban código hasta que el usuario autorice la fase 1.

## Qué agente para qué

| Trabajo | Agente | Modelo · esfuerzo |
|---|---|---|
| Explorar el repo o el contrato del backend | `codebase-scout` / `rapido-haiku` | Haiku · low |
| Base, tokens y componentes (1.1–1.3, 1.5) | `fullstack-web-engineer` | Sonnet · medium |
| Cliente de API y sesión (1.4, 2.3–2.6) | `estandar-sonnet`; revisa `security-auditor` | Sonnet · medium |
| Lecturas del backend (fase B) | `estandar-sonnet`; `experto-opus` revisa B.3 y B.4 | Sonnet · medium / Opus · high |
| Editor, condiciones y formulario público (fases 3 y 4) | `fullstack-web-engineer` | Sonnet · medium |
| Análisis y gráficas (fase 5) | `fullstack-web-engineer` | Sonnet · medium |
| Organización y plataforma (fases 6 y 7) | `fullstack-web-engineer` / `estandar-sonnet` | Sonnet · medium |
| Tests unitarios y Playwright (8.1) | `test-engineer` | Sonnet · medium |
| Revisión visual y accesibilidad | `testing-qa-sentinel` | Haiku · low |
| Rendimiento (8.3) | `web-performance-auditor` | Sonnet · medium |
| Seguridad (8.4) | `app-security-auditor` + `security-auditor` | Sonnet · medium (Opus · high si hay hallazgo crítico) |
| Revisión de código por fase | `code-reviewer` | Sonnet · medium |
| Preflight y publicación (8.5) | `deploy-preflight-checker`, `vercel:deployment-expert` | Sonnet · medium |
| Error que no se entiende | `root-cause-debugger` | Sonnet · medium → Opus · high si falla |

## Skills según el trabajo
- Cualquier pantalla: `ui-ux-pro-max` y `frontend-ui-engineering`, siempre bajo `design-system/MASTER.md`.
- Componentes: `shadcn` y `tailwind-css-patterns`. Formularios: `react-hook-form` y `zod`.
- Gráficas: `dataviz`. Accesibilidad: `accessibility`. Fin de fase: `verification-before-completion`.

Si una skill contradice `MASTER.md` o `CLAUDE.md`, mandan estos documentos.

## Qué lleva cada encargo
1. Número y texto de la tarea, con su criterio de terminado.
2. Archivos que puede tocar y archivos que no.
3. Endpoints implicados y ruta del código del backend donde está su contrato.
4. Secciones de `MASTER.md` y `CLAUDE.md` que aplican.
5. Comandos de verificación.

## Reglas
- En paralelo solo tareas sin archivos en común (por ejemplo, 1.3 y 1.4). Nunca dos agentes en el mismo archivo.
- Archivos compartidos (`endpoints.ts`, rutas, tokens): los cambia un solo agente a la vez.
- Verificar con salida mínima: `npx vitest run --reporter=dot | tail -5`, `npm run typecheck`.
- La revisión visual se hace a 390, 834 y 1512 px, en claro y oscuro; el agente la resume en texto.
- Reporte final de 15 líneas como máximo: resultado, checks, desviaciones y pendientes.
- La sesión principal revisa el diff y corre los checks antes de marcar `[x]`. Si falla, sube un nivel (máximo Opus · high).
- Ajustes de rendimiento o visuales: 3 intentos como máximo; después, reportar.
- Ningún agente hace commit, push ni deploy, ni toca el repo del backend fuera de la fase B, sin una orden del usuario.
- Ningún agente escribe secretos en archivos versionados ni en Obsidian.
