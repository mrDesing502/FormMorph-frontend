/** Miembros, ajustes, API keys, derecho al olvido y sesión vencida (permisos por rol). */
import type { APIRequestContext, Page } from '@playwright/test';
import { apiGet, DESKTOP, MOBILE, publishForm } from './analysis-helpers';
import type { Api, Org } from './api';
import { API_URL, APP_URL } from './constants';
import { expect, expectNoAxeViolations, expectNoHorizontalScroll, test, unique } from './fixtures';

interface Fixtures {
  api: Api;
  newPage: (options: { session: Org['owner']; viewport: typeof DESKTOP }) => Promise<Page>;
  request: APIRequestContext;
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const denied = (page: Page) => heading(page, 'No tienes permiso');
const storage = (page: Page) =>
  page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]) + location.href);

for (const role of ['owner', 'editor', 'viewer'] as const) {
  test(`${role}: solo ve y abre lo que su rol permite`, async ({ api, org, newPage }) => {
    const [member, { id }] = await Promise.all([
      role === 'owner' ? org.owner : api.addMember(org, role),
      api.post<{ id: string }>('/forms', { title: `Formulario ${unique()}` }, org.owner.token),
    ]);
    const owner = role === 'owner';
    const writer = role !== 'viewer';
    const page = await newPage({ session: member, viewport: MOBILE });

    await page.goto('/app/miembros');
    await expect(page.getByRole('list', { name: 'Miembros' })).toContainText(member.email);
    await expect(page.getByRole('button', { name: 'Invitar persona' })).toHaveCount(owner ? 1 : 0);
    await expect(page.getByRole('button', { name: /^Quitar/ })).toHaveCount(owner ? 1 : 0);
    await expectNoHorizontalScroll(page);
    if (owner) await expectNoAxeViolations(page);

    await page.goto('/app/ajustes');
    await expect(heading(page, 'Tu organización')).toBeVisible();
    await expect(heading(page, 'Borrado automático')).toHaveCount(owner ? 1 : 0);
    await expect(heading(page, 'Derecho al olvido')).toHaveCount(owner ? 1 : 0);
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);

    // Por URL directa.
    await page.goto('/app/api-keys');
    await expect(heading(page, owner ? 'API keys' : 'No tienes permiso')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear clave' })).toHaveCount(owner ? 1 : 0);
    await expectNoHorizontalScroll(page);

    for (const section of ['editar', 'ajustes']) {
      await page.goto(`/app/formularios/${id}/${section}`);
      // Con permiso, la pantalla carga; sin él, solo el aviso.
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(denied(page)).toHaveCount(writer ? 0 : 1);
    }
  });
}

test('el owner invita: el link se ve una vez y la persona queda como miembro', async ({
  api,
  org,
  newPage,
}) => {
  const page = await newPage({ session: org.owner, viewport: DESKTOP });
  await page.goto('/app/miembros');
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  await page.getByRole('combobox', { name: 'Rol' }).click();
  await page.getByRole('option', { name: 'Editor', exact: true }).click();
  await page.getByRole('button', { name: 'Crear link' }).click();
  const link = await page.getByLabel('Link de invitación').inputValue();
  expect(link.startsWith(`${APP_URL}/invites/`), 'forma del link').toBe(true);
  await expectNoAxeViolations(page);
  expect(await storage(page)).not.toContain(link);
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  await expect(page.getByLabel('Link de invitación')).toHaveCount(0);

  const email = `nueva-${unique()}@example.com`;
  await api.post(`/invites/${link.slice(link.lastIndexOf('/') + 1)}/accept`, {
    name: 'Persona Invitada',
    email,
    password: `clave-de-prueba-${unique()}`,
  });
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: email })).toContainText('Editor');
});

test('una API key se muestra una sola vez', async ({ org, newPage, request }) => {
  const page = await newPage({ session: org.owner, viewport: MOBILE });
  await page.goto('/app/api-keys');
  await page.getByRole('button', { name: 'Crear clave' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Reportes');
  await dialog.getByRole('checkbox', { name: 'Ver estadísticas' }).check();
  await dialog.getByRole('button', { name: 'Crear clave' }).click();
  const key = await dialog.getByLabel('Clave «Reportes»').inputValue();
  expect(/^fm_[\w-]{43}$/.test(key), 'forma de la clave').toBe(true);
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
  // No se cierra por accidente.
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('button', { name: 'Ya la guardé' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Ya la guardé' }).click();

  await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible();
  await page.reload();
  await expect(page.getByText(`${key.slice(0, 11)}…`)).toBeVisible();
  const gone = async () => {
    const fields = await page
      .locator('input, textarea')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).value).join());
    expect((await page.content()) + fields + (await storage(page))).not.toContain(key);
  };
  await gone();
  const list = await apiGet(request, '/api-keys', org.owner.token);
  expect(JSON.stringify(list)).not.toContain(key);
});

/** Publica con un correo sensible o no, responde y ejecuta el derecho al olvido desde Ajustes. */
async function erase(
  { api, newPage, request }: Pick<Fixtures, 'api' | 'newPage' | 'request'>,
  org: Org,
  sensitive: boolean,
) {
  const { token } = org.owner;
  const target = `olvidame-${unique()}@example.com`;
  const other = `queda-${unique()}@example.com`;
  const form = await publishForm(api, request, token, {
    fields: [{ fieldKey: 'correo', type: 'email', label: 'Tu correo', sensitive }],
    submissions: [target, target, other].map((correo) => ({ answers: { correo } })),
  });
  const page = await newPage({ session: org.owner, viewport: DESKTOP });
  await page.goto('/app/ajustes');
  await page.getByLabel('Correo de la persona').fill(target);
  await page.getByRole('button', { name: 'Borrar respuestas' }).click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: 'Borrar respuestas' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Repite el correo').fill(target);
  await expectNoAxeViolations(page);
  await confirm.click();
  await expect(page.getByRole('status').filter({ hasText: /respuestas?/ })).toBeVisible();
  expect(await storage(page)).not.toContain(target);

  const left = await apiGet<{ items: unknown[] }>(request, `/forms/${form.id}/responses`, token);
  return { page, left: left.items.length };
}

test('derecho al olvido: borra las respuestas de ese correo y ninguna otra', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { page, left } = await erase({ api, newPage, request }, org, true);
  await expect(page.getByText('Se borraron 2 respuestas.')).toBeVisible();
  expect(left).toBe(1);
});

// El editor no marca el correo como sensible: es el caso más común.
test('derecho al olvido: también borra un correo no marcado como sensible', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { left } = await erase({ api, newPage, request }, org, false);
  expect(left).toBe(1);
});

test('sesión vencida: el reingreso no pierde lo escrito', async ({ guard, org, newPage }) => {
  guard.allow(/status of 401/);
  const page = await newPage({ session: org.owner, viewport: MOBILE });
  await page.goto('/app/ajustes');
  const email = page.getByLabel('Correo de la persona');
  const written = `a-medias-${unique()}@example.com`;
  await email.fill(written);

  // El backend rechaza el token en la siguiente petición, como cuando vence.
  await page.route(
    `${API_URL}/v1/responses/erase`,
    (route) =>
      route.fulfill({
        status: 401,
        headers: { 'access-control-allow-origin': APP_URL },
        json: { error: { code: 'UNAUTHORIZED', message: 'Token vencido' } },
      }),
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Borrar respuestas' }).click();
  const confirm = page.getByRole('dialog', { name: '¿Borrar las respuestas de esta persona?' });
  await confirm.getByLabel('Repite el correo').fill(written);
  await confirm.getByRole('button', { name: 'Borrar respuestas' }).click();

  const reauth = page.getByRole('dialog', { name: 'Tu sesión venció' });
  await expect(reauth).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
  await reauth.getByLabel('Correo').fill(org.owner.email);
  await reauth.getByLabel('Contraseña', { exact: true }).fill(org.owner.password);
  await reauth.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(reauth).toHaveCount(0);
  await expect(confirm.getByLabel('Repite el correo')).toHaveValue(written);
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(email).toHaveValue(written);
});
