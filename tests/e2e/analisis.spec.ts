/** Análisis, respuestas, datos sensibles, segmentos y exportación contra el backend de prueba. */
import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { apiGet, CONTACT, DESKTOP, MOBILE, publishForm, SURVEY } from './analysis-helpers';
import { API_URL } from './constants';
import { expect, expectNoAxeViolations, expectNoHorizontalScroll, test, unique } from './fixtures';

// Calculado a mano: 7 respuestas. NPS: promotores 10, 9, 10, 10; pasivo 8; detractores 6 y 3
// → (4 − 2) / 7 = +29. Atención: (5+4+3+4+5+2+4) / 7 = 3.857 → 3.86. Premium 4, Básico 3.
const PEOPLE = [
  ['Ana', 10, 5, 'Premium', true],
  ['Beto', 9, 4, 'Premium', false],
  ['Carla', 8, 3, 'Básico', true],
  ['Dario', 6, 4, 'Básico', false],
  ['Elsa', 10, 5, 'Premium', false],
  ['Fito', 3, 2, 'Básico', false],
  ['Gina', 10, 4, 'Premium', false],
] as const;

function people(run: string) {
  return PEOPLE.map(([nombre, recomienda, atencion, plan, marketing]) => ({
    answers: {
      correo: `${nombre.toLowerCase()}-${run}@example.com`,
      nombre,
      recomienda,
      atencion,
      plan,
      dpi: `DPI-${nombre}-${run}`,
    },
    marketing,
  }));
}

interface Stats {
  total: number;
  fields: Record<string, Record<string, unknown>>;
}

const card = (page: Page, label: string) => page.getByRole('article', { name: label });
const bar = (scope: Locator, label: string) => scope.getByRole('listitem').filter({ hasText: label });
const total = (page: Page) =>
  page.locator('section', { has: page.getByRole('heading', { name: 'Total de respuestas' }) });

async function choose(page: Page, field: string, option: string) {
  await page.getByRole('combobox', { name: field, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('las cifras del análisis coinciden con la API y con el cálculo a mano', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { token } = org.owner;
  const form = await publishForm(api, request, token, {
    fields: CONTACT,
    submissions: people(unique()),
  });
  const stats = await apiGet<Stats>(request, `/forms/${form.id}/stats`, token);
  expect(stats.total).toBe(7);
  expect(stats.fields.recomienda).toEqual({
    nps: (2 / 7) * 100,
    promoters: 4,
    passives: 1,
    detractors: 2,
  });
  expect(stats.fields.atencion?.avg).toBe(27 / 7);
  expect(stats.fields.plan).toEqual({ counts: { Básico: 3, Premium: 4 } });
  expect(stats.fields).not.toHaveProperty('dpi');

  const page = await newPage({ session: org.owner, viewport: DESKTOP });
  await page.goto(`/app/formularios/${form.id}/analisis`);
  await expect(total(page).getByRole('paragraph')).toHaveText('7');
  await expect(card(page, 'Nos recomiendas').getByText('+29', { exact: true })).toBeVisible();
  await expect(bar(card(page, 'Nos recomiendas'), 'Promotores')).toContainText('4 · 57 %');
  await expect(bar(card(page, 'Nos recomiendas'), 'Pasivos')).toContainText('1 · 14 %');
  await expect(bar(card(page, 'Nos recomiendas'), 'Detractores')).toContainText('2 · 29 %');
  await expect(card(page, 'Atención recibida').getByText('3.86', { exact: true })).toBeVisible();
  await expect(bar(card(page, 'Plan elegido'), 'Premium')).toContainText('4 · 57 %');
  await expect(bar(card(page, 'Plan elegido'), 'Básico')).toContainText('3 · 43 %');
  await expect(card(page, 'Tu DPI')).toHaveCount(0);
  await expectNoAxeViolations(page);
  await page.setViewportSize(MOBILE);
  await expect(card(page, 'Plan elegido')).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test('anónimo: los grupos de menos de 5 salen ocultos, nunca como 0', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { token } = org.owner;
  const answer = (recomienda: number, atencion: number, plan: string) => ({
    answers: { recomienda, atencion, plan },
  });
  const [form, tiny] = await Promise.all([
    publishForm(api, request, token, {
      anonymous: true,
      fields: SURVEY.slice(1),
      submissions: [
        ...Array.from({ length: 5 }, () => answer(10, 5, 'Básico')),
        ...Array.from({ length: 2 }, () => answer(3, 2, 'Premium')),
      ],
    }),
    publishForm(api, request, token, {
      anonymous: true,
      fields: SURVEY.slice(1),
      submissions: Array.from({ length: 3 }, () => answer(10, 5, 'Básico')),
    }),
  ]);
  const stats = await apiGet<Stats>(request, `/forms/${form.id}/stats`, token);
  expect(stats.total).toBe(7);
  expect(stats.fields.plan).toEqual({ counts: { Básico: 5 } });
  expect(stats.fields).not.toHaveProperty('recomienda');
  expect(stats.fields.atencion).toEqual({ avg: 29 / 7, distribution: [{ min: 5, max: 5, count: 5 }] });
  expect(await apiGet(request, `/forms/${tiny.id}/stats`, token)).toMatchObject({
    total: 0,
    suppressed: true,
  });

  const page = await newPage({ session: org.owner, viewport: MOBILE });
  await page.goto(`/app/formularios/${form.id}/analisis`);
  await expect(total(page).getByRole('paragraph')).toHaveText('7');
  await expect(bar(card(page, 'Plan elegido'), 'Básico')).toContainText('5 · 71 %');
  await expect(bar(card(page, 'Plan elegido'), 'Premium')).toHaveText(
    'PremiumOculto por privacidad',
  );
  await expect(card(page, 'Nos recomiendas')).toContainText('Oculto por privacidad');
  await expect(card(page, 'Nos recomiendas')).not.toContainText(/\d/);
  const scale = card(page, 'Atención recibida');
  await expect(scale.getByText('4.14', { exact: true })).toBeVisible();
  await scale.getByRole('button', { name: /Ver tabla/ }).click();
  await expect(scale.getByRole('row', { name: /^2 / })).toContainText('Oculto por privacidad');
  await expect(scale.getByRole('row', { name: /^1 / })).toContainText('Oculto por privacidad');
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);

  // Con menos de 5 en total no se publica ni el total.
  await page.goto(`/app/formularios/${tiny.id}/analisis`);
  await expect(page.getByRole('heading', { name: 'Resultados protegidos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Total de respuestas' })).toHaveCount(0);
});

test('un dato sensible lo revela el owner, no el viewer, y no queda guardado', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { token } = org.owner;
  const run = unique();
  const [form, viewer] = await Promise.all([
    publishForm(api, request, token, { fields: CONTACT, submissions: people(run).slice(0, 2) }),
    api.addMember(org, 'viewer'),
  ]);
  const { items } = await apiGet<{ items: { id: string; answers: { nombre: string } }[] }>(
    request,
    `/forms/${form.id}/responses`,
    token,
  );
  const ana = items.find((item) => item.answers.nombre === 'Ana');
  const secret = `DPI-Ana-${run}`;
  const stored = (page: Page) =>
    page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]) + location.href);

  const page = await newPage({ session: org.owner, viewport: DESKTOP });
  await page.goto(`/app/formularios/${form.id}/respuestas`);
  await expect(page.getByRole('row')).toHaveCount(1 + 2);
  await page.goto(`/app/respuestas/${ana?.id}`);
  await expect(page.getByText('Dato protegido')).toBeVisible();
  await expect(page.getByText(secret)).toHaveCount(0);
  await page.getByRole('button', { name: 'Revelar datos protegidos' }).click();
  await page.getByRole('button', { name: 'Revelar datos', exact: true }).click();
  await expect(page.getByText(secret)).toBeVisible();
  expect(await stored(page)).not.toContain(secret);
  await expectNoAxeViolations(page);

  // Salir y volver sin recargar: lo revelado ya no está.
  await page.getByRole('link', { name: 'Volver a las respuestas' }).click();
  await expect(page.getByRole('heading', { name: 'Respuestas', exact: true })).toBeVisible();
  await expect(page.getByText(secret)).toHaveCount(0);
  await page.goBack();
  await expect(page.getByText('Dato protegido')).toBeVisible();
  await expect(page.getByText(secret)).toHaveCount(0);
  expect(await stored(page)).not.toContain(secret);

  const reader = await newPage({ session: viewer, viewport: MOBILE });
  await reader.goto(`/app/respuestas/${ana?.id}`);
  await expect(reader.getByText('Dato protegido')).toBeVisible();
  await expect(reader.getByRole('button', { name: 'Revelar datos protegidos' })).toHaveCount(0);
  await expectNoHorizontalScroll(reader);
  const forbidden = await request.get(`${API_URL}/v1/responses/${ana?.id}?reveal=true`, {
    headers: { Authorization: `Bearer ${viewer.token}` },
  });
  expect(forbidden.status()).toBe(403);
});

test('un segmento cuenta lo que debe y el CSV solo trae a quien aceptó marketing', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const { token } = org.owner;
  const run = unique();
  const form = await publishForm(api, request, token, {
    fields: CONTACT,
    submissions: people(run),
  });
  const page = await newPage({ session: org.owner, viewport: DESKTOP });

  await page.goto('/app/segmentos');
  await page.getByRole('button', { name: 'Nuevo segmento' }).click();
  await page.getByLabel('Nombre del segmento').fill('Plan Premium');
  await choose(page, 'Formulario', form.title);
  await page.getByRole('button', { name: 'Añadir regla' }).click();
  await choose(page, 'Pregunta', 'Plan elegido');
  await choose(page, 'Valor', 'Premium');
  const preview = page.getByRole('region', { name: 'Vista previa del filtro' });
  await expect(preview).toContainText('4 respuestas cumplen el filtro');
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Guardar segmento' }).click();
  await expect(page.getByText('Segmento «Plan Premium» guardado.')).toBeVisible();
  const saved = await apiGet<{ items: { name: string; formId: string }[] }>(
    request,
    `/segments?formId=${form.id}`,
    token,
  );
  expect(saved.items).toMatchObject([{ name: 'Plan Premium', formId: form.id }]);

  await page.goto(`/app/formularios/${form.id}/respuestas`);
  await page.getByRole('button', { name: 'Exportar contactos' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar CSV' }).click(),
  ]);
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv.startsWith('\uFEFF'), 'BOM para Excel').toBe(true);
  expect(csv.trim().split('\r\n')).toHaveLength(1 + 2);
  for (const name of ['ana', 'carla']) expect(csv).toContain(`${name}-${run}@example.com`);
  for (const name of ['beto', 'dario', 'elsa', 'fito', 'gina']) {
    expect(csv).not.toContain(`${name}-${run}@example.com`);
  }
});
