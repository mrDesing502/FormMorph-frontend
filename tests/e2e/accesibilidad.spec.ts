/**
 * WCAG 2.2 AA: axe en claro y oscuro, reflow, objetivos táctiles, teclado, movimiento reducido y lo
 * verificable para lectores de pantalla. No sustituye una prueba con VoiceOver o NVDA.
 */
import type { Locator, Page } from '@playwright/test';
import { publishForm, CONTACT, DESKTOP, apiGet, type Published } from './analysis-helpers';
import { Api, superadmin, type Member, type Org } from './api';
import {
  expect,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  test,
  unique,
} from './fixtures';

const PHONE = { width: 375, height: 740 };
const WIDTHS = [320, 375, 768, 1024, 1440];

interface Data {
  org: Org;
  form: Published;
  responseId: string;
  invitePath: string;
  templateId: string;
}

let data: Data;

test.beforeAll(async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const api = new Api(request);
  const org = await api.createOrg();
  const { token } = org.owner;
  const form = await publishForm(api, request, token, {
    fields: CONTACT,
    submissions: [
      {
        answers: {
          correo: `ana-${unique()}@example.com`,
          nombre: 'Ana de Prueba con un apellido bastante largo',
          recomienda: 9,
          atencion: 4,
          plan: 'Premium',
          dpi: '0000 00000 0000',
        },
      },
    ],
  });
  const { items } = await apiGet<{ items: { id: string }[] }>(
    request,
    `/forms/${form.id}/responses`,
    token,
  );
  await api.post(
    '/segments',
    { name: 'Promotores', formId: form.id, segment: { fieldKey: 'recomienda', op: 'gt', value: 8 } },
    token,
  );
  const { url } = await api.post<{ url: string }>('/members/invites', { role: 'viewer' }, token);
  const { id: templateId } = await api.post<{ id: string }>(
    '/platform/templates',
    {
      title: `Plantilla ${unique()}`,
      industry: `accesibilidad ${unique()}`,
      fields: [{ fieldKey: 'nombre', type: 'short_text', label: 'Nombre' }],
    },
    superadmin().token,
  );
  data = {
    org,
    form,
    responseId: items[0]?.id ?? '',
    invitePath: new URL(url).pathname,
    templateId,
  };
  await request.dispose();
});

test.afterAll(async ({ playwright }) => {
  const request = await playwright.request.newContext();
  await request.delete(`http://localhost:3100/v1/platform/templates/${data.templateId}`, {
    headers: { Authorization: `Bearer ${superadmin().token}` },
  });
  await request.dispose();
});

type Who = 'public' | 'org' | 'platform';

interface Screen {
  name: string;
  who: Who;
  path: (data: Data) => string;
  /** Encabezado que solo aparece con la pantalla cargada. */
  h1: RegExp;
  /** `<título> · FormMorph`. */
  title: RegExp;
}

const screen = (
  name: string,
  who: Who,
  path: (data: Data) => string,
  h1: RegExp,
  title: RegExp,
): Screen => ({ name, who, path, h1, title });

const form = (section: string) => (d: Data) => `/app/formularios/${d.form.id}/${section}`;

const SCREENS: Screen[] = [
  screen('portada', 'public', () => '/', /El formulario cambia/, /^FormMorph$/),
  screen('solicitar', 'public', () => '/solicitar', /Solicita tu organización/, /Solicitar acceso/),
  screen('login', 'public', () => '/login', /^Entrar$/, /^Entrar ·/),
  screen('invitación', 'public', (d) => d.invitePath, /Únete a/, /Invitación/),
  screen('formulario público', 'public', (d) => `/f/${d.form.slug}`, /Encuesta/, /Encuesta/),
  screen(
    'login de plataforma',
    'public',
    () => '/plataforma/login',
    /Entrar a la plataforma/,
    /Entrar a la plataforma/,
  ),
  screen('404', 'public', () => '/no-existe', /Página no encontrada/, /Página no encontrada/),
  screen('inicio', 'org', () => '/app', /^Inicio$/, /Inicio/),
  screen('formularios', 'org', () => '/app/formularios', /^Formularios$/, /Formularios/),
  screen('editor', 'org', form('editar'), /Encuesta/, /Editar formulario/),
  screen('versiones', 'org', form('versiones'), /^Versiones$/, /Versiones/),
  screen('análisis', 'org', form('analisis'), /^Análisis$/, /Análisis/),
  screen('respuestas', 'org', form('respuestas'), /^Respuestas$/, /Respuestas/),
  screen('compartir', 'org', form('compartir'), /^Compartir$/, /Compartir/),
  screen(
    'ajustes del formulario',
    'org',
    form('ajustes'),
    /Ajustes del formulario/,
    /Ajustes del formulario/,
  ),
  screen('respuesta', 'org', (d) => `/app/respuestas/${d.responseId}`, /^Respuesta$/, /Respuesta/),
  screen('plantillas', 'org', () => '/app/plantillas', /^Plantillas$/, /Plantillas/),
  screen('segmentos', 'org', () => '/app/segmentos', /^Segmentos$/, /Segmentos/),
  screen('miembros', 'org', () => '/app/miembros', /^Miembros$/, /Miembros/),
  screen('API keys', 'org', () => '/app/api-keys', /^API keys$/, /API keys/),
  screen('ajustes', 'org', () => '/app/ajustes', /^Ajustes$/, /Ajustes/),
  screen('panel de plataforma', 'platform', () => '/plataforma', /^Panel$/, /Panel/),
  screen(
    'organizaciones',
    'platform',
    () => '/plataforma/organizaciones',
    /Organizaciones/,
    /Organizaciones/,
  ),
  screen(
    'plantillas de plataforma',
    'platform',
    () => '/plataforma/plantillas',
    /Plantillas/,
    /Plantillas/,
  ),
  screen(
    'plantilla nueva',
    'platform',
    () => '/plataforma/plantillas/nueva',
    /plantilla/i,
    /Nueva plantilla/,
  ),
  screen(
    'editar plantilla',
    'platform',
    (d) => `/plataforma/plantillas/${d.templateId}`,
    /Editar plantilla|Plantilla/,
    /Editar plantilla/,
  ),
  screen('API keys de plataforma', 'platform', () => '/plataforma/api-keys', /^API keys$/, /API keys/),
];

const sessionOf = (who: Who, owner: Member) =>
  who === 'org' ? owner : who === 'platform' ? superadmin() : undefined;

/** Espera la pantalla cargada: título y sin indicadores de carga. */
async function ready(page: Page, h1: RegExp) {
  await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
  await expect(page.locator('[aria-busy="true"], [data-loading]')).toHaveCount(0);
}

/**
 * Controles de menos de 44 px. Exentos: enlaces dentro de texto y lo que solo ve un lector. En
 * casillas y radios cuenta la etiqueta que las envuelve.
 */
function smallTargets(page: Page) {
  return page.evaluate(() => {
    const selector =
      'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=tab], [role=combobox], [role=checkbox], [role=switch], [role=menuitem], [role=option]';
    return [...document.querySelectorAll<HTMLElement>(selector)].flatMap((element) => {
      if (element.closest('[aria-hidden="true"], [inert], .sr-only')) return [];
      let box: HTMLElement = element;
      if (element.matches('input[type=checkbox], input[type=radio]')) {
        box = element.closest('label') ?? element;
      } else if (getComputedStyle(element, '::after').position === 'absolute') {
        // Enlace estirado sobre su tarjeta: se toca toda ella.
        box = (element.offsetParent as HTMLElement | null) ?? element;
      } else if (element.matches('a')) {
        const parent = element.parentElement;
        const own = element.textContent?.trim().length ?? 0;
        const inText =
          getComputedStyle(element).display === 'inline' &&
          (parent?.textContent?.trim().length ?? 0) > own;
        if (inText) return [];
      }
      const { width, height } = box.getBoundingClientRect();
      if (width === 0 || height === 0) return [];
      if (width >= 43.5 && height >= 43.5) return [];
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40);
      return [
        `${element.tagName.toLowerCase()} «${name}» ${Math.round(width)}×${Math.round(height)}`,
      ];
    });
  });
}

for (const { name, who, path, h1, title } of SCREENS) {
  test(`${name}: axe, reflow, estructura y objetivos táctiles`, async ({ newPage }) => {
    const session = sessionOf(who, data.org.owner);
    const page = await newPage({ viewport: DESKTOP, ...(session && { session }) });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(path(data));
    await ready(page, h1);

    await expect(page).toHaveTitle(title);
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expectNoAxeViolations(page);

    await page.setViewportSize(PHONE);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expectNoAxeViolations(page);
    expect(await smallTargets(page), 'objetivos táctiles de menos de 44 px').toEqual([]);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 800 });
      await expectNoHorizontalScroll(page);
    }
  });
}

/* ---------- Teclado ---------- */

const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || element === document.body) return null;
    // En radios ocultos, el anillo lo pinta la etiqueta.
    const ring = element.closest('.sr-only') ? (element.closest('label') ?? element) : element;
    const style = getComputedStyle(ring);
    const visible =
      // El botón del calendario pinta su propio anillo, fuera del alcance de los estilos.
      (element.matches('input[type=date]:not(:focus-visible)') && element.matches(':focus-within')) ||
      (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
      style.boxShadow !== 'none';
    const box = ring.getBoundingClientRect();
    // Tapado por completo: ningún punto de la caja llega al elemento (2.4.11).
    const points = [0.1, 0.5, 0.9].flatMap((x) =>
      [0.1, 0.5, 0.9].map((y) => [box.left + box.width * x, box.top + box.height * y] as const),
    );
    const uncovered = points.some(([x, y]) => {
      const top = document.elementFromPoint(x, y);
      return top !== null && (ring.contains(top) || top.contains(ring));
    });
    const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40);
    return {
      name: `${element.tagName.toLowerCase()} «${name || element.getAttribute('name')}»`,
      visible,
      uncovered,
      positive: element.tabIndex > 0,
    };
  });

/** Recorre la pantalla con Tab: foco siempre visible, sin tapar y sin orden forzado. */
async function tabThrough(page: Page, shift = false) {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 80; i += 1) {
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
    const current = await focused(page);
    if (!current) break;
    if (!current.visible) problems.push(`sin foco visible: ${current.name}`);
    if (!current.uncovered) problems.push(`foco tapado: ${current.name}`);
    if (current.positive) problems.push(`tabindex positivo: ${current.name}`);
    seen.add(current.name);
  }
  expect(seen.size).toBeGreaterThan(1);
  expect([...new Set(problems)]).toEqual([]);
}

for (const name of ['portada', 'editor', 'miembros', 'análisis', 'ajustes', 'organizaciones']) {
  test(`${name}: el foco se ve y las barras fijas no lo tapan`, async ({ newPage }) => {
    const found = SCREENS.find((candidate) => candidate.name === name);
    if (!found) throw new Error(name);
    const session = sessionOf(found.who, data.org.owner);
    const page = await newPage({ viewport: PHONE, ...(session && { session }) });
    await page.goto(found.path(data));
    await ready(page, found.h1);
    await tabThrough(page);
    // Hacia atrás es cuando una barra superior o inferior suele tapar.
    await tabThrough(page, true);
  });
}

for (const name of ['portada', 'inicio', 'panel de plataforma']) {
  test(`${name}: el primer Tab ofrece saltar al contenido`, async ({ newPage }) => {
    const found = SCREENS.find((candidate) => candidate.name === name);
    if (!found) throw new Error(name);
    const session = sessionOf(found.who, data.org.owner);
    const page = await newPage({ ...(session && { session }) });
    await page.goto(found.path(data));
    await ready(page, found.h1);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });
}

/** Abre con teclado, comprueba que el foco no sale y que Escape lo devuelve. */
async function trapsFocus(page: Page, trigger: Locator) {
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog').or(page.getByRole('alertdialog'));
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(/.+/);
  for (let i = 0; i < 15; i += 1) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await expectNoAxeViolations(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
}

test('menú móvil y tema: atrapan el foco, cierran con Escape y lo devuelven', async ({
  newPage,
}) => {
  const page = await newPage({ session: data.org.owner, viewport: PHONE });
  await page.goto('/app');
  await ready(page, /^Inicio$/);
  await trapsFocus(page, page.getByRole('button', { name: 'Más' }));
  await trapsFocus(page, page.getByRole('button', { name: /tema/i }));

  // Al elegir destino, el foco va al contenido y el título cambia.
  await page.getByRole('button', { name: 'Más' }).press('Enter');
  await page.getByRole('dialog').getByRole('link', { name: 'Miembros' }).press('Enter');
  await ready(page, /^Miembros$/);
  await expect(page).toHaveTitle('Miembros · FormMorph');
  await expect(page.getByRole('main')).toBeFocused();
});

const DIALOGS: [string, (data: Data) => string, RegExp, string | RegExp][] = [
  ['publicar', (d) => `/app/formularios/${d.form.id}/editar`, /Encuesta/, 'Publicar'],
  ['nuevo formulario', () => '/app/formularios', /^Formularios$/, /Nuevo formulario/],
  ['invitar', () => '/app/miembros', /^Miembros$/, 'Invitar persona'],
  ['nueva API key', () => '/app/api-keys', /^API keys$/, 'Crear clave'],
  ['exportar', (d) => `/app/formularios/${d.form.id}/respuestas`, /^Respuestas$/, /Exportar/],
  ['archivar', (d) => `/app/formularios/${d.form.id}/ajustes`, /Ajustes del/, /Archivar/],
];

for (const [name, path, h1, button] of DIALOGS) {
  test(`diálogo de ${name}: atrapa el foco, cierra con Escape y lo devuelve`, async ({
    newPage,
  }) => {
    const page = await newPage({ session: data.org.owner });
    await page.goto(path(data));
    await ready(page, h1);
    await trapsFocus(page, page.getByRole('button', { name: button }).first());
  });
}

test('diálogo de plataforma sin disparador propio: devuelve el foco', async ({ newPage }) => {
  const page = await newPage({ session: superadmin() });
  await page.goto('/plataforma/organizaciones?estado=active');
  await ready(page, /Organizaciones/);
  await page.getByRole('button', { name: new RegExp(data.org.name) }).press('Enter');
  await trapsFocus(page, page.getByRole('button', { name: 'Cambiar límites' }));
});

test('editor en móvil: paneles con foco atrapado y reordenar sin arrastrar', async ({
  newPage,
}) => {
  const page = await newPage({ session: data.org.owner, viewport: PHONE });
  await page.goto(`/app/formularios/${data.form.id}/editar`);
  await ready(page, /Encuesta/);
  await trapsFocus(page, page.getByRole('button', { name: 'Agregar pregunta' }));
  await trapsFocus(page, page.getByRole('button', { name: 'Propiedades de la pregunta 1' }));
  await trapsFocus(page, page.getByRole('button', { name: 'Vista previa' }));

  const cards = page.getByRole('main').locator('ol > li');
  await page.getByRole('button', { name: 'Bajar la pregunta 1' }).press('Enter');
  await expect(cards.nth(1)).toContainText('Tu correo');
  // El foco sigue a la pregunta movida.
  await expect(page.getByRole('button', { name: 'Bajar la pregunta 2' })).toBeFocused();
  await page.getByRole('button', { name: 'Subir la pregunta 2' }).press('Enter');
  await expect(cards.nth(0)).toContainText('Tu correo');
  await expect(page.getByTestId('estado-guardado')).toHaveText('Guardado');
});

/* ---------- Movimiento reducido ---------- */

/** Apunta toda animación o transición que desplace, y todo desplazamiento suave por JavaScript. */
async function recordMotion(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const moves: string[] = [];
    Object.assign(window, { __moves: moves });
    const sample = () => {
      for (const animation of document.getAnimations()) {
        const effect = animation.effect as KeyframeEffect | null;
        if (!effect) continue;
        const duration = Number(effect.getComputedTiming().duration);
        const properties = effect
          .getKeyframes()
          .flatMap((frame) => Object.keys(frame))
          .filter((key) => /transform|translate|scale|rotate|^(top|left|width|height)$/.test(key));
        if (duration > 1 && (properties.length > 0 || duration > 100)) {
          moves.push(`${Math.round(duration)} ms ${properties.join()} ${effect.target?.className}`);
        }
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    for (const [owner, method] of [
      [window, 'scrollTo'],
      [window, 'scrollBy'],
      [Element.prototype, 'scrollTo'],
      [Element.prototype, 'scrollBy'],
      [Element.prototype, 'scrollIntoView'],
    ] as const) {
      const original = Reflect.get(owner, method) as (...args: unknown[]) => void;
      Reflect.set(owner, method, function (this: unknown, ...args: unknown[]) {
        const [options] = args;
        if ((options as ScrollIntoViewOptions | undefined)?.behavior === 'smooth') {
          moves.push(`${method} suave`);
        }
        original.apply(this, args);
      });
    }
  });
}

/** Dos fotogramas: lo que se acaba de disparar ya quedó registrado. */
async function expectNoMotion(page: Page) {
  const moves = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve((window as unknown as { __moves: string[] }).__moves)),
        ),
      ),
  );
  expect([...new Set(moves)]).toEqual([]);
}

test('movimiento reducido: ni el formulario público ni la portada se desplazan', async ({
  page,
}) => {
  await recordMotion(page);
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await ready(page, /El formulario cambia/);
  await page.getByRole('group', { name: 'Versión de la pregunta' }).getByRole('button').nth(1).click();
  await expectNoMotion(page);

  await page.goto(`/f/${data.form.slug}`);
  await page.getByRole('textbox', { name: /Tu correo/ }).fill('ana@example.com');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByRole('group', { name: /^Pregunta 2 de/ })).toBeFocused();
  await expectNoMotion(page);
});

test('movimiento reducido: paneles, menús y reordenar en el editor', async ({ newPage }) => {
  const page = await newPage({ session: data.org.owner, viewport: { width: 375, height: 500 } });
  await recordMotion(page);
  await page.goto(`/app/formularios/${data.form.id}/editar`);
  await ready(page, /Encuesta/);
  await page.getByRole('button', { name: 'Agregar pregunta' }).click();
  await expectNoMotion(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Más' }).click();
  await expectNoMotion(page);
  await page.keyboard.press('Escape');

  // Arrastre con teclado: dnd-kit desplaza la página desde JavaScript.
  const handle = page.getByRole('button', { name: 'Arrastrar la pregunta 1' });
  const announcer = page.locator('[id^="DndLiveRegion"]');
  await handle.press('Space');
  await expect(announcer).toContainText('posición 1 de');
  // dnd-kit escucha las flechas y mide las tarjetas después de anunciar: dos fotogramas.
  await expectNoMotion(page);
  for (const position of [2, 3, 4]) {
    await page.keyboard.press('ArrowDown');
    await expect(announcer).toContainText(`posición ${position} de`);
  }
  await expectNoMotion(page);
  await page.keyboard.press('Escape');
  await expect(announcer).toContainText('Cancelaste');
});

/* ---------- Lector de pantalla ---------- */

test('errores de envío: asociados al campo, anunciados y sin borrar lo escrito', async ({
  page,
}) => {
  await page.goto('/solicitar');
  await ready(page, /Solicita/);
  await page.getByRole('textbox').first().fill('Clínica de prueba');
  await page.getByRole('button', { name: /solicitud/i }).click();
  const invalid = page.locator('[aria-invalid="true"]');
  await expect(invalid.first()).toBeVisible();
  for (const control of await invalid.all()) {
    await expect(control).toHaveAccessibleDescription(/.+/);
  }
  // El resumen se anuncia y recibe el foco, o lo recibe el primer campo con error.
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role=alert], [aria-invalid="true"]')),
      ),
    )
    .toBe(true);
  await expect(page.getByRole('textbox').first()).toHaveValue('Clínica de prueba');
});

test('formulario público: cambio de paso anunciado y error asociado', async ({ page }) => {
  await page.goto(`/f/${data.form.slug}`);
  await ready(page, /Encuesta/);
  const email = page.getByRole('textbox', { name: /Tu correo/ });
  await email.fill('no-es-correo');
  await email.press('Enter');
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAccessibleDescription(/correo/i);
  await expect(email).toBeFocused();
  await email.fill('ana@example.com');
  await email.press('Enter');
  await expect(page.getByRole('group', { name: /^Pregunta 2 de/ })).toBeFocused();
  await expect(page.getByRole('progressbar', { name: 'Progreso' })).toHaveAttribute(
    'aria-valuetext',
    /^Pregunta 2 de/,
  );
  await expect(page.getByRole('main')).toMatchAriaSnapshot(`
    - main:
      - heading [level=1]
      - progressbar "Progreso"
      - group /Pregunta 2 de/
  `);
});

test('análisis: cada gráfica tiene nombre y tabla equivalente', async ({ newPage }) => {
  const page = await newPage({ session: data.org.owner });
  await page.goto(`/app/formularios/${data.form.id}/analisis`);
  await ready(page, /^Análisis$/);
  await expect(page.getByRole('img', { name: /Gráfica: respuestas por día/ })).toBeVisible();
  const toggles = page.getByRole('button', { name: /^Ver tabla ?: / });
  await expect(toggles.first()).toBeVisible();
  const total = await toggles.count();
  for (let i = 0; i < total; i += 1) await toggles.first().press('Enter');
  await expect(page.getByRole('table')).toHaveCount(total);
  await expectNoAxeViolations(page);
});

/* ---------- Texto al 200 % y espaciado (1.4.4 y 1.4.12) ---------- */

/** Texto recortado: cajas con `overflow` oculto cuyo contenido no cabe. */
function clipped(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')].flatMap((element) => {
      if (element.closest('.sr-only, [aria-hidden="true"], svg, input, textarea, select')) return [];
      if (!element.textContent?.trim() || element.clientWidth === 0) return [];
      const { overflowX, overflowY } = getComputedStyle(element);
      const hides = (value: string) => value === 'hidden' || value === 'clip';
      const cut =
        (hides(overflowX) && element.scrollWidth > element.clientWidth + 1) ||
        (hides(overflowY) && element.scrollHeight > element.clientHeight + 1);
      return cut ? [`${element.tagName.toLowerCase()} «${element.textContent.slice(0, 40)}»`] : [];
    }),
  );
}

const SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
  word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }`;

const TEXT_SETTINGS: Record<string, (page: Page) => Promise<unknown>> = {
  // El tamaño de letra del navegador, no un estilo: así también escalan las media queries en rem.
  'texto al 200 %': async (page) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  },
  // Hoja construida por CSSOM: la CSP no permite inyectar `<style>`.
  'espaciado de texto': (page) =>
    page.evaluate((rules) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(rules);
      document.adoptedStyleSheets = [sheet];
    }, SPACING),
};

for (const [name, apply] of Object.entries(TEXT_SETTINGS)) {
  for (const target of ['formulario público', 'editor']) {
    test(`${target} con ${name}: nada se corta ni se sale`, async ({ newPage }) => {
      const session = target === 'editor' ? data.org.owner : undefined;
      const page = await newPage({ ...(session && { session }) });
      await page.goto(
        target === 'editor' ? `/app/formularios/${data.form.id}/editar` : `/f/${data.form.slug}`,
      );
      await ready(page, /Encuesta/);
      await apply(page);
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await expectNoHorizontalScroll(page);
        expect(await clipped(page)).toEqual([]);
      }
    });
  }
}
