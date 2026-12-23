/**
 * Base de todos los recorridos. Importa `test` y `expect` de aquí, no de `@playwright/test`.
 *
 * - `page`: falla la prueba ante una excepción, un `console.error` o una violación de CSP.
 * - `newPage({ session, viewport })`: otra persona (contexto aparte), con las mismas guardas.
 * - `api`: crea datos por la API. `org`: organización aprobada con owner, lista para usar.
 * - `guard.allow(/…/)`: declara un `console.error` esperado.
 */
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { Api, randomIp, type Org, type Session } from './api';
import { API_URL, APP_URL } from './constants';

export { superadmin, unique, type Member, type Org, type Session } from './api';
export { expect };

export class Guard {
  readonly problems: string[] = [];
  private readonly allowed: RegExp[] = [];

  /** El navegador registra cada respuesta 4xx/5xx: `allow(/status of 410/)`. */
  allow(pattern: RegExp) {
    this.allowed.push(pattern);
  }

  async watch(context: BrowserContext) {
    context.on('weberror', (error) => this.problems.push(`excepción: ${error.error().message}`));
    context.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      // Una violación de CSP no se puede permitir.
      const csp = /Content Security Policy/i.test(text);
      if (csp || !this.allowed.some((pattern) => pattern.test(text))) {
        this.problems.push(`consola: ${text.slice(0, 300)}`);
      }
    });
    await context.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => {
        console.error(
          `Content Security Policy: ${event.violatedDirective} bloqueó ${event.blockedURI}`,
        );
      });
    });
  }
}

async function prepare(context: BrowserContext, guard: Guard, ip: string) {
  await guard.watch(context);
  // Con `route` y no con `extraHTTPHeaders`, que rompe el preflight de CORS.
  await context.route(`${API_URL}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': ip } }),
  );
}

async function signIn(context: BrowserContext, { scope, token }: Session) {
  // `storageState` no guarda `sessionStorage`. Solo la primera vez: cerrar sesión debe durar.
  await context.addInitScript(
    ([origin, key, value]) => {
      // También corre en `about:blank`, sin almacenamiento. El token solo va a nuestra app.
      if (location.origin !== origin) return;
      if (sessionStorage.getItem('e2e.signed-in')) return;
      sessionStorage.setItem('e2e.signed-in', '1');
      sessionStorage.setItem(key, value);
    },
    [APP_URL, `formmorph.session.${scope}`, token] as const,
  );
}

export interface NewPageOptions {
  session?: Session;
  viewport?: { width: number; height: number };
}

interface Fixtures {
  guard: Guard;
  clientIp: string;
  newPage: (options?: NewPageOptions) => Promise<Page>;
  api: Api;
  org: Org;
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  guard: async ({}, use) => {
    const guard = new Guard();
    await use(guard);
    expect(guard.problems, 'errores en el navegador').toEqual([]);
  },
  // eslint-disable-next-line no-empty-pattern
  clientIp: async ({}, use) => use(randomIp()),
  context: async ({ context, guard, clientIp }, use) => {
    await prepare(context, guard, clientIp);
    await use(context);
  },
  newPage: async ({ browser, guard, clientIp }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async ({ session, viewport } = {}) => {
      const context = await browser.newContext(viewport ? { viewport } : {});
      contexts.push(context);
      await prepare(context, guard, clientIp);
      if (session) await signIn(context, session);
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
  api: async ({ request }, use) => use(new Api(request)),
  org: async ({ api }, use) => use(await api.createOrg()),
});

/** La página no se desplaza a lo ancho. */
export async function expectNoHorizontalScroll(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      { message: `scroll horizontal (px) a ${page.viewportSize()?.width} px` },
    )
    .toBeLessThanOrEqual(0);
}

/** Sin violaciones WCAG 2.2 AA detectables. Espera antes a que terminen las animaciones. */
export async function expectNoAxeViolations(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished),
    ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
  ).toEqual([]);
}
