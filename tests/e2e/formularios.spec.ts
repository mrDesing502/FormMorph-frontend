/** Control fase 3: crear, editar y publicar versiones de un formulario, por la interfaz. */
import type { Locator, Page } from '@playwright/test';
import { expect, expectNoAxeViolations, superadmin, test, unique } from './fixtures';
import { FormsApi } from './form-helpers';

const DESKTOP = { width: 1280, height: 800 };

const types = (page: Page) => page.getByRole('complementary', { name: 'Tipos de pregunta' });
const properties = (page: Page) => page.getByRole('complementary', { name: 'Propiedades' });
const cards = (page: Page) => page.getByRole('region', { name: 'Preguntas' }).getByRole('listitem');
const saved = (page: Page) => expect(page.getByTestId('estado-guardado')).toHaveText('Guardado');

async function addQuestion(page: Page, type: string, label: string) {
  await types(page).getByRole('button', { name: type, exact: true }).click();
  const text = properties(page).getByLabel('Texto de la pregunta');
  await text.fill(label);
  // Al salir del texto se fija la clave de la pregunta.
  await text.blur();
}

async function choose(page: Page, scope: Locator, label: string, option: string) {
  await scope.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function publish(page: Page, version: number) {
  await page.getByRole('button', { name: /^Publica/ }).click();
  const dialog = page.getByRole('dialog', { name: `¿Publicar la versión ${version}?` });
  await dialog.getByRole('button', { name: 'Publicar ahora' }).click();
  const done = page.getByRole('dialog', { name: `Versión ${version} publicada` });
  await done.getByRole('button', { name: 'Entendido' }).click();
}

test('el owner publica la v1, edita, publica la v2 y la v1 queda intacta', async ({
  org,
  newPage,
  request,
}) => {
  const api = new FormsApi(request, org.owner.token);
  const page = await newPage({ session: org.owner, viewport: DESKTOP });
  const title = `Visita ${unique()}`;

  await page.goto('/app/formularios');
  await page.getByRole('button', { name: 'Nuevo formulario' }).click();
  await page.getByRole('dialog').getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Crear formulario' }).click();
  await page.waitForURL('**/editar');
  const id = page.url().split('/').at(-2) ?? '';

  await addQuestion(page, 'Sí o no', '¿Tienes mascota?');
  await addQuestion(page, 'Texto corto', '¿Cómo se llama?');
  const condition = properties(page).getByRole('group', { name: 'Mostrar solo si…' });
  await condition.getByRole('button', { name: 'Añadir regla' }).click();
  await choose(page, condition, 'Pregunta', '¿Tienes mascota?');
  await choose(page, condition, 'Comparación', 'es');
  await choose(page, condition, 'Valor', 'Sí');
  await expect(cards(page).nth(1)).toContainText('Se muestra:');
  await addQuestion(page, 'Texto largo', 'Comentarios');

  // Reordenar solo con teclado: la tercera sube a la segunda posición.
  const announcement = page.locator('[id^="DndLiveRegion"]');
  const announce = (text: string) => expect(announcement).toHaveText(new RegExp(text));
  await page.getByRole('button', { name: 'Arrastrar la pregunta 3' }).focus();
  await page.keyboard.press('Space');
  // Este aviso llega cuando ya midió las tarjetas: antes de eso la flecha se pierde.
  await announce('La pregunta pasa a la posición 3 de 3');
  // Dos fotogramas: dnd-kit aún tiene que pintar lo medido antes de aceptar la flecha.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await page.keyboard.press('ArrowUp');
  await announce('La pregunta pasa a la posición 2 de 3');
  await page.keyboard.press('Space');
  await announce('Soltaste la pregunta en la posición 2 de 3');
  await expect(cards(page)).toContainText(['¿Tienes mascota?', 'Comentarios', '¿Cómo se llama?']);

  // Lo autoguardado sigue ahí tras recargar.
  await saved(page);
  await page.reload();
  await expect(cards(page)).toContainText(['¿Tienes mascota?', 'Comentarios', '¿Cómo se llama?']);
  await expect(cards(page).nth(2)).toContainText('Se muestra:');
  await expectNoAxeViolations(page);

  await publish(page, 1);
  const first = await api.version(id, 1);
  expect(first.fields.map((field) => field.label)).toEqual([
    '¿Tienes mascota?',
    'Comentarios',
    '¿Cómo se llama?',
  ]);
  expect(first.fields[2]?.visibleIf).toEqual({
    fieldKey: first.fields[0]?.fieldKey,
    op: 'eq',
    value: true,
  });

  await cards(page)
    .first()
    .getByRole('button', { name: /¿Tienes mascota\?/ })
    .click();
  const text = properties(page).getByLabel('Texto de la pregunta');
  await text.fill('¿Vives con una mascota?');
  await text.blur();
  await page.getByRole('button', { name: 'Borrar la pregunta 2' }).click();
  await saved(page);
  await publish(page, 2);

  const second = await api.version(id, 2);
  expect(second.fields.map((field) => field.label)).toEqual([
    '¿Vives con una mascota?',
    '¿Cómo se llama?',
  ]);
  expect((await api.version(id, 1)).fields).toEqual(first.fields);

  await page.goto(`/app/formularios/${id}/versiones`);
  await page.getByRole('link', { name: 'Ver preguntas de la versión 1' }).click();
  const detail = page.getByRole('region', { name: 'Detalle de la versión' });
  await expect(detail.getByRole('heading', { level: 3 })).toContainText([
    '¿Tienes mascota?',
    'Comentarios',
    '¿Cómo se llama?',
  ]);
  await expect(detail.getByText('¿Vives con una mascota?')).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test('clonar una plantilla abre el editor con sus preguntas', async ({
  api,
  org,
  newPage,
  request,
}) => {
  const suffix = unique();
  const title = `Plantilla ${suffix}`;
  const industry = `rubro ${suffix}`;
  const platform = new FormsApi(request, superadmin().token);
  const { id } = await api.post<{ id: string }>(
    '/platform/templates',
    {
      title,
      industry,
      fields: [
        { fieldKey: 'nombre', type: 'short_text', label: 'Nombre del paciente' },
        { fieldKey: 'satisfaccion', type: 'nps', label: '¿Nos recomendarías?' },
      ],
    },
    superadmin().token,
  );

  try {
    const page = await newPage({ session: org.owner, viewport: DESKTOP });
    await page.goto(`/app/plantillas?industria=${encodeURIComponent(industry)}`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Usar plantilla' }).click();
    await page.waitForURL('**/editar');
    await expect(cards(page)).toContainText(['Nombre del paciente', '¿Nos recomendarías?']);

    const owner = new FormsApi(request, org.owner.token);
    const clone = await owner.get(page.url().split('/').at(-2) ?? '');
    expect(clone.title).toBe(title);
    expect(clone.draft.fields.map((field) => field.fieldKey)).toEqual(['nombre', 'satisfaccion']);
  } finally {
    await platform.call('DELETE', `/platform/templates/${id}`);
  }
});
