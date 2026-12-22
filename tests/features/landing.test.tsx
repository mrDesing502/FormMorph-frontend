import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server } from '../routes/app.helpers';

beforeAll(() => {
  installDomPolyfills();
  server.listen();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const answers = () =>
  within(screen.getByRole('list', { name: 'Respuestas guardadas (ejemplo)' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

const version = (name: string) =>
  within(screen.getByRole('group', { name: 'Versión de la pregunta' })).getByRole('button', {
    name,
  });

async function open() {
  renderAt('/');
  await screen.findByRole('heading', { level: 1 });
}

describe('portada', () => {
  it('tiene un solo h1 y lleva a solicitar acceso', async () => {
    await open();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Solicitar acceso' })).toHaveAttribute(
      'href',
      '/solicitar',
    );
  });

  it('cambia el tipo de la pregunta y conserva las respuestas', async () => {
    await open();
    const user = userEvent.setup();
    const first = answers();
    expect(first).toHaveLength(2);

    await user.click(version('Opción única'));

    expect(version('Opción única')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Opción única, versión 2')).toBeInTheDocument();
    expect(answers()).toEqual(expect.arrayContaining(first));
    expect(answers()).toHaveLength(3);
  });

  it('se maneja con teclado y volver atrás no borra nada', async () => {
    await open();
    const user = userEvent.setup();

    version('Escala 0 a 10 (NPS)').focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('list', { name: 'Escala de 0 a 10' })).toBeInTheDocument();
    expect(answers()).toHaveLength(4);

    version('Texto corto').focus();
    await user.keyboard(' ');
    expect(screen.getByText('Texto corto, versión 1')).toBeInTheDocument();
    expect(answers()).toHaveLength(4);
  });
});
