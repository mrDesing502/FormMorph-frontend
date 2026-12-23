/** Solicitud, aprobación, invitación del owner y primer login, todo por la interfaz. */
import {
  expect,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  superadmin,
  test,
  unique,
} from './fixtures';

test('de la solicitud al primer login del owner; el link usado ya no sirve', async ({
  guard,
  newPage,
}) => {
  const suffix = unique();
  const org = `Clínica ${suffix}`;
  const email = `duena-${suffix}@example.com`;
  const password = `clave-de-prueba-${suffix}`;

  const visitor = await newPage({ viewport: { width: 375, height: 740 } });
  await visitor.goto('/solicitar');
  for (const [label, value] of [
    ['Nombre de la organización', org],
    ['Rubro', 'salud'],
    ['Tu nombre', 'Dueña de Prueba'],
    ['Tu correo', email],
    ['Tu teléfono', '55551234'],
  ] as const) {
    await visitor.getByLabel(label).fill(value);
  }
  await visitor.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(visitor.getByRole('heading', { name: 'Solicitud enviada' })).toBeVisible();
  await expectNoHorizontalScroll(visitor);

  const admin = await newPage({ session: superadmin(), viewport: { width: 1280, height: 800 } });
  await admin.context().grantPermissions(['clipboard-write']);
  await admin.goto('/plataforma/organizaciones?estado=pending');
  await admin
    .getByRole('list', { name: 'Organizaciones', exact: true })
    .getByRole('button', { name: new RegExp(`^${org}`) })
    .click();
  await admin.getByRole('button', { name: 'Aprobar', exact: true }).click();
  await admin.getByRole('button', { name: 'Aprobar organización' }).click();
  await expect(admin.getByRole('heading', { name: 'Copia el link ahora' })).toBeVisible();
  await expectNoAxeViolations(admin);
  // Se lee del campo: la `Permissions-Policy` de producción prohíbe leer el portapapeles.
  const link = await admin.getByRole('dialog').getByRole('textbox').inputValue();
  await admin.getByRole('button', { name: 'Copiar link' }).click();
  await expect(admin.getByText('Link copiado.').first()).toBeVisible();
  expect(/^http:\/\/localhost:4173\/invites\/[\w-]{20,}$/.test(link), 'forma del link').toBe(true);
  await admin.getByRole('button', { name: 'Ya lo copié' }).click();
  await expect(admin.getByText(`Aprobaste a ${org}.`)).toBeVisible();

  const owner = await newPage({ viewport: { width: 375, height: 740 } });
  await owner.goto(link);
  await expect(owner.getByText(org).first()).toBeVisible();
  await expectNoHorizontalScroll(owner);
  await expectNoAxeViolations(owner);
  await owner.getByLabel('Tu nombre').fill('Dueña de Prueba');
  await owner.getByLabel('Tu correo').fill(email);
  await owner.getByLabel('Contraseña', { exact: true }).fill(password);
  await owner.getByRole('button', { name: 'Aceptar invitación' }).click();
  await expect(owner.getByText(`Ya eres parte de ${org}`)).toBeVisible();

  await owner.getByRole('main').getByRole('link', { name: 'Entrar' }).click();
  await owner.getByLabel('Correo').fill(email);
  await owner.getByLabel('Contraseña', { exact: true }).fill(password);
  await owner.getByRole('button', { name: 'Entrar', exact: true }).click();
  await owner.waitForURL('**/app');
  await expect(owner.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(owner.getByText('Propietario')).toBeVisible();

  // El backend responde 410 a un link usado.
  guard.allow(/status of 410/);
  await owner.goto(link);
  await expect(owner.getByText('Esta invitación no es válida')).toBeVisible();
});
