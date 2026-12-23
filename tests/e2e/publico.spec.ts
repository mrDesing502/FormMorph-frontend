/** Control fase 4: responder `/f/:slug` sin cuenta, desde el móvil, y compartirlo. */
import { test as bare, type Locator, type Page } from '@playwright/test';
import { Api } from './api';
import { API_URL, APP_URL } from './constants';
import { expect, expectNoAxeViolations, expectNoHorizontalScroll, test, unique } from './fixtures';
import { FormsApi, type Field } from './form-helpers';

const MOBILE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 800 };
const CONSENT = 'Usaremos tu correo solo para responderte.';

const NAME: Field = {
  fieldKey: 'nombre',
  type: 'short_text',
  label: '¿Cómo te llamas?',
  required: true,
};
const PETS: Field[] = [
  NAME,
  { fieldKey: 'mascota', type: 'yes_no', label: '¿Tienes mascota?', required: true },
  {
    fieldKey: 'apodo',
    type: 'short_text',
    label: '¿Cómo se llama tu mascota?',
    required: true,
    visibleIf: { fieldKey: 'mascota', op: 'eq', value: true },
  },
  { fieldKey: 'correo', type: 'email', label: 'Tu correo', required: true, sensitive: true },
];

const step = (page: Page, position: number, total: number) =>
  page.getByRole('group', { name: new RegExp(`^Pregunta ${position} de ${total}:`) });
const next = (page: Page) => page.getByRole('button', { name: 'Siguiente' });
const send = (page: Page) => page.getByRole('button', { name: 'Enviar', exact: true });
const thanks = (page: Page) => page.getByRole('heading', { name: '¡Gracias!' });

/** Presiona Tab hasta llegar al control: si no se alcanza con el teclado, falla. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 10; i += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.describe('en el móvil, sin cuenta', () => {
  test.use({ viewport: MOBILE, hasTouch: true, isMobile: true });

  test('responde paso a paso, consiente y la respuesta llega al panel', async ({
    org,
    page,
    newPage,
    request,
  }) => {
    const api = new FormsApi(request, org.owner.token);
    const form = await api.createPublished(`Mascotas ${unique()}`, PETS, CONSENT);

    await page.goto(`/f/${form.slug}`);
    await expect(page.getByRole('heading', { name: form.title })).toBeVisible();
    // Sin responder «sí», la pregunta condicional no cuenta.
    await expect(step(page, 1, 3)).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);
    await page.getByRole('textbox', { name: /Cómo te llamas/ }).fill('Ana Prueba');
    await next(page).tap();

    await page.getByRole('radio', { name: 'Sí' }).tap();
    await expect(step(page, 2, 4)).toBeVisible();
    await next(page).tap();
    await page.getByRole('textbox', { name: /mascota/ }).fill('Firulais');
    await next(page).tap();
    await page.getByRole('textbox', { name: /Tu correo/ }).fill('ana@example.com');
    await next(page).tap();

    await expect(page.getByRole('heading', { name: 'Listo para enviar' })).toBeVisible();
    const consent = page.getByRole('checkbox', { name: /Acepto el uso de mis datos/ });
    const marketing = page.getByRole('checkbox', { name: /novedades y promociones/ });
    await expect(page.getByText(CONSENT)).toBeVisible();
    await expect(consent).not.toBeChecked();
    await expect(marketing).not.toBeChecked();
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);

    await send(page).tap();
    await expect(page.getByText('Marca esta casilla para poder enviar.')).toBeVisible();
    await consent.tap();
    await expect(marketing).not.toBeChecked();
    await send(page).tap();
    await expect(thanks(page)).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);

    const panel = await newPage({ session: org.owner, viewport: DESKTOP });
    await panel.goto(`/app/formularios/${form.id}/respuestas`);
    await expect(panel.getByText('Ana Prueba')).toBeVisible();
    await expect(panel.getByText('Firulais')).toBeVisible();
    await expect(panel.getByText('ana@example.com')).toHaveCount(0);
  });

  test('un error del servidor no borra lo escrito', async ({ org, page, guard, request }) => {
    const api = new FormsApi(request, org.owner.token);
    const form = await api.createPublished(`Error ${unique()}`, [NAME]);
    const submit = `${API_URL}/v1/public/forms/${form.slug}/responses`;
    // El backend real no falla a pedido: el 500 se simula en el navegador.
    await page.route(submit, (route) =>
      route.fulfill({
        status: 500,
        headers: { 'access-control-allow-origin': '*' },
        json: { error: { code: 'INTERNAL_ERROR', message: 'fallo de prueba' } },
      }),
    );
    guard.allow(/status of 500/);

    await page.goto(`/f/${form.slug}`);
    const name = page.getByRole('textbox', { name: /Cómo te llamas/ });
    await name.fill('Ana Prueba');
    await next(page).tap();
    await send(page).tap();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Atrás' }).tap();
    await expect(name).toHaveValue('Ana Prueba');

    await page.unroute(submit);
    await next(page).tap();
    await send(page).tap();
    await expect(thanks(page)).toBeVisible();
  });

  test('avisa si no existe, está archivado, cerrado o sin cupo', async ({
    api,
    org,
    page,
    guard,
    request,
  }) => {
    const forms = new FormsApi(request, org.owner.token);
    const create = (name: string) => forms.createPublished(`${name} ${unique()}`, [NAME]);
    const [archived, closed, full] = await Promise.all([
      create('Archivado'),
      create('Cerrado'),
      create('Lleno'),
    ]);
    await Promise.all([
      forms.call('POST', `/forms/${archived.id}/archive`),
      forms.call('PATCH', `/forms/${closed.id}`, { closesAt: '2020-01-01T00:00:00Z' }),
      forms.call('PATCH', `/forms/${full.id}`, { maxResponses: 1 }),
    ]);
    await api.post(`/public/forms/${full.slug}/responses`, {
      version: 1,
      answers: { nombre: 'Primera' },
    });
    guard.allow(/status of (404|410)/);

    for (const [slug, heading] of [
      ['noExiste00', 'No encontramos este formulario'],
      [archived.slug, 'Este formulario ya cerró'],
      [closed.slug, 'Este formulario ya cerró'],
      [full.slug, 'Se llenó el cupo'],
    ] as const) {
      await page.goto(`/f/${slug}`);
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
    await expectNoAxeViolations(page);
  });
});

test('se completa solo con el teclado', async ({ org, page, request }) => {
  const api = new FormsApi(request, org.owner.token);
  const form = await api.createPublished(
    `Teclado ${unique()}`,
    [
      NAME,
      {
        fieldKey: 'color',
        type: 'single_choice',
        label: 'Color',
        required: true,
        options: ['Azul', 'Verde'],
      },
      {
        fieldKey: 'dias',
        type: 'multi_choice',
        label: 'Días',
        required: true,
        options: ['Lunes', 'Martes'],
      },
      { fieldKey: 'telefono', type: 'phone', label: 'Teléfono', required: true, sensitive: true },
    ],
    CONSENT,
  );

  await page.goto(`/f/${form.slug}`);
  await tabTo(page, page.getByRole('textbox', { name: /Cómo te llamas/ }));
  await page.keyboard.type('Ana Prueba');
  await page.keyboard.press('Enter');

  await expect(step(page, 2, 4)).toBeFocused();
  await tabTo(page, page.getByRole('radio', { name: 'Azul' }));
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Verde' })).toBeChecked();
  await page.keyboard.press('Enter');

  await expect(step(page, 3, 4)).toBeFocused();
  await tabTo(page, page.getByRole('checkbox', { name: 'Martes' }));
  await page.keyboard.press('Space');
  await tabTo(page, next(page));
  await page.keyboard.press('Enter');

  await expect(step(page, 4, 4)).toBeFocused();
  await tabTo(page, page.getByRole('textbox', { name: /Teléfono/ }));
  await page.keyboard.type('55551234');
  await page.keyboard.press('Enter');

  await tabTo(page, page.getByRole('checkbox', { name: /Acepto el uso de mis datos/ }));
  await page.keyboard.press('Space');
  await tabTo(page, send(page));
  await page.keyboard.press('Enter');
  await expect(thanks(page)).toBeVisible();
});

test('/f/:slug no descarga código del panel', async ({ org, page, newPage, request }) => {
  const api = new FormsApi(request, org.owner.token);
  const form = await api.createPublished(`Ligero ${unique()}`, [NAME]);
  // Textos propios del panel: si viajan al visitante, su código se coló.
  const PANEL = ['Cerrar sesión', 'Nuevo formulario', 'Agregar pregunta'];

  async function panelTexts(target: Page, path: string, ready: Locator) {
    const scripts: Promise<string>[] = [];
    target.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(response.text());
    });
    await target.goto(path);
    await expect(ready).toBeVisible();
    await target.waitForLoadState('networkidle');
    const code = (await Promise.all(scripts)).join('\n');
    return PANEL.filter((text) => code.includes(text));
  }

  // Control: el panel sí los descarga, así que la búsqueda sirve.
  const panel = await newPage({ session: org.owner, viewport: DESKTOP });
  expect(
    await panelTexts(
      panel,
      `/app/formularios/${form.id}/editar`,
      panel.getByTestId('estado-guardado'),
    ),
  ).toEqual(expect.arrayContaining(['Cerrar sesión', 'Agregar pregunta']));

  expect(await panelTexts(page, `/f/${form.slug}`, next(page))).toEqual([]);
});

test('Compartir muestra el link y el QR, y el QR se descarga', async ({
  org,
  newPage,
  request,
}) => {
  const api = new FormsApi(request, org.owner.token);
  const form = await api.createPublished(`Compartido ${unique()}`, [NAME]);
  const page = await newPage({ session: org.owner, viewport: MOBILE });

  await page.goto(`/app/formularios/${form.id}/compartir`);
  await expect(page.getByLabel('Link del formulario')).toHaveValue(`${APP_URL}/f/${form.slug}`);
  const qr = page.getByRole('img', { name: `Código QR que abre el formulario «${form.title}»` });
  await expect(qr).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar PNG' }).click();
  expect((await download).suggestedFilename()).toMatch(/^qr-compartido-.+\.png$/);
});

// Sin `context.route` (fixtures): Playwright respondería el preflight en lugar del backend.
bare('el CORS real del backend permite entrar y enviar desde la app', async ({ page, request }) => {
  const org = await new Api(request).createOrg();
  const form = await new FormsApi(request, org.owner.token).createPublished(`CORS ${unique()}`, [
    NAME,
  ]);
  const data = {
    api: `${API_URL}/v1`,
    slug: form.slug,
    credentials: { email: org.owner.email, password: org.owner.password },
  };
  const login = ({ api, credentials }: typeof data) =>
    fetch(`${api}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

  await page.goto(`${APP_URL}/login`);
  const loggedIn = await page.evaluate(async (input) => {
    const response = await fetch(`${input.api}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.credentials),
    });
    const { token } = (await response.json()) as { token: string };
    const forms = await fetch(`${input.api}/forms`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const sent = await fetch(`${input.api}/public/forms/${input.slug}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, answers: { nombre: 'Ana Prueba' } }),
    });
    return [response.status, forms.status, sent.status];
  }, data);
  expect(loggedIn).toEqual([200, 200, 201]);

  // Control: desde otro origen el navegador bloquea el login, así que el preflight es real.
  await page.goto(`${APP_URL.replace('localhost', '127.0.0.1')}/login`);
  await expect(page.evaluate(login, data)).rejects.toThrow(/Failed to fetch/);
});
