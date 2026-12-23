/** Único login del superadmin de la corrida: un solo código TOTP; las pruebas reutilizan el token. */
import { readFileSync, writeFileSync } from 'node:fs';
import { URI } from 'otpauth';
import { SEED_FILE, SUPERADMIN_FILE } from './constants';
import { expect, expectNoAxeViolations, test } from './fixtures';

test('el superadmin entra con contraseña y código', async ({ page }) => {
  const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8')) as {
    email: string;
    password: string;
    otpauth: string;
  };
  await page.goto('/plataforma/login');
  await expectNoAxeViolations(page);
  await page.getByLabel('Correo').fill(seed.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(seed.password);
  await page.getByLabel('Código de 6 dígitos').fill(URI.parse(seed.otpauth).generate());
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Panel', exact: true })).toBeVisible();

  const token = await page.evaluate(() => sessionStorage.getItem('formmorph.session.platform'));
  expect(token !== null).toBe(true);
  writeFileSync(SUPERADMIN_FILE, JSON.stringify({ token }), { mode: 0o600 });
});
