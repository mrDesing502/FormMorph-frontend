/** Cada quien entra y ve solo su menú (permisos en `src/lib/permissions.ts`). */
import type { Page } from '@playwright/test';
import {
  expect,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  superadmin,
  test,
  type Member,
} from './fixtures';

const DESKTOP = { width: 1280, height: 800 };
const COMMON = ['Inicio', 'Formularios', 'Plantillas', 'Segmentos', 'Miembros'];
const MENU = {
  owner: [...COMMON, 'API keys', 'Ajustes'],
  editor: [...COMMON, 'Ajustes'],
  viewer: [...COMMON, 'Ajustes'],
};

const menu = (page: Page) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link');

async function logIn(page: Page, { email, password }: Member) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForURL('**/app');
}

for (const role of ['owner', 'editor', 'viewer'] as const) {
  test(`${role}: entra y ve solo su menú`, async ({ api, org, newPage }) => {
    const member = role === 'owner' ? org.owner : await api.addMember(org, role);
    const page = await newPage({ viewport: DESKTOP });
    await logIn(page, member);
    await expect(menu(page)).toHaveText(MENU[role]);
    await expectNoAxeViolations(page);

    await page.goto('/app/formularios');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nuevo formulario' })).toHaveCount(
      role === 'viewer' ? 0 : 1,
    );

    // Escribir la URL a mano tampoco abre lo que su menú no ofrece.
    await page.goto('/app/api-keys');
    await expect(page.getByRole('heading', { name: 'No tienes permiso' })).toHaveCount(
      role === 'owner' ? 0 : 1,
    );

    // La sesión de organización no abre la plataforma.
    await page.goto('/plataforma');
    await page.waitForURL('**/plataforma/login**');
  });
}

test('en el móvil el menú cabe y sus opciones se alcanzan con «Más»', async ({ org, newPage }) => {
  const page = await newPage({ session: org.owner, viewport: { width: 375, height: 740 } });
  await page.goto('/app');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Más' }).click();
  await expect(page.getByRole('dialog').getByRole('link')).toHaveText([
    'Miembros',
    'API keys',
    'Ajustes',
  ]);
  await expectNoAxeViolations(page);
});

test('superadmin: entra y ve solo el menú de la plataforma', async ({ newPage }) => {
  const page = await newPage({ session: superadmin(), viewport: DESKTOP });
  await page.goto('/plataforma');
  await expect(page.getByRole('heading', { name: 'Panel', exact: true })).toBeVisible();
  await expect(menu(page)).toHaveText(['Panel', 'Organizaciones', 'Plantillas', 'API keys']);

  // La sesión de plataforma no abre el panel de una organización.
  await page.goto('/app');
  await page.waitForURL('**/login**');
});
