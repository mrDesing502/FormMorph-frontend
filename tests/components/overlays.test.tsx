import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { installDomPolyfills } from './dom-polyfills';

beforeAll(installDomPolyfills);

describe.each([
  ['diálogo', Dialog, DialogTrigger, DialogContent],
  ['panel', Sheet, SheetTrigger, SheetContent],
] as const)('%s', (_name, Root, Trigger, Content) => {
  it('abre con teclado, atrapa el foco, cierra con Escape y lo devuelve', async () => {
    const user = userEvent.setup();
    render(
      <Root>
        <Trigger asChild>
          <Button>Abrir</Button>
        </Trigger>
        <Content title="Título">
          <input aria-label="Nombre" />
        </Content>
      </Root>,
    );
    const trigger = screen.getByRole('button', { name: 'Abrir' });

    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Título' })).toBeInTheDocument();
    const input = screen.getByRole('textbox');
    const close = screen.getByRole('button', { name: 'Cerrar' });
    expect(input).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

function renderConfirm(onConfirm: () => unknown) {
  render(
    <ConfirmDialog
      trigger={<Button>Borrar</Button>}
      title="¿Borrar?"
      description="No se puede deshacer."
      actionLabel="Borrar formulario"
      onConfirm={onConfirm}
    />,
  );
  return userEvent.setup();
}

describe('diálogo de confirmación', () => {
  it('enfoca «Cancelar» y devuelve el foco al cerrar', async () => {
    const onConfirm = vi.fn();
    const user = renderConfirm(onConfirm);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Borrar' })).toHaveFocus());
  });

  it('mientras confirma no se cierra ni repite la acción', async () => {
    let resolve = () => {};
    const onConfirm = vi.fn(() => new Promise<void>((done) => (resolve = done)));
    const user = renderConfirm(onConfirm);
    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    const action = screen.getByRole('button', { name: 'Borrar formulario' });
    await user.click(action);
    await user.click(action);
    await user.keyboard('{Escape}');

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(action).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    resolve();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('si falla sigue abierto y muestra el error', async () => {
    const user = renderConfirm(() => Promise.reject(new Error('x')));
    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    await user.click(screen.getByRole('button', { name: 'Borrar formulario' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo completar');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});

describe('tabs', () => {
  it('cambian con flechas y saltan las deshabilitadas', async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Secciones">
          <TabsTrigger value="a">Uno</TabsTrigger>
          <TabsTrigger value="b" disabled>
            Dos
          </TabsTrigger>
          <TabsTrigger value="c">Tres</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel uno</TabsContent>
        <TabsContent value="c">Panel tres</TabsContent>
      </Tabs>,
    );

    await user.tab();
    expect(screen.getByRole('tab', { name: 'Uno' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Tres' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel tres');
  });
});
