import { configure, getConfig, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { OptionsEditor } from '@/components/form-editor/properties/options-editor';

const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
const { eventWrapper } = getConfig();

// Sin `act`, los efectos quedan pendientes como en el navegador.
beforeEach(() => {
  configure({ eventWrapper: (run) => run() });
});
afterEach(() => {
  scope.IS_REACT_ACT_ENVIRONMENT = true;
  configure({ eventWrapper });
});

let rerender: (value: number) => void;

function Host() {
  const [options, setOptions] = useState(['Web', 'Local']);
  const [renders, setRenders] = useState(0);
  rerender = setRenders;
  return (
    <div data-testid="host" data-renders={renders}>
      <OptionsEditor options={options} readOnly={false} onChange={setOptions} onRemove={() => {}} />
    </div>
  );
}

it('añadir una opción lleva el foco aunque haya efectos pendientes de otro render', async () => {
  render(<Host />);
  scope.IS_REACT_ACT_ENVIRONMENT = false;
  const add = screen.getByRole('button', { name: 'Añadir opción' });

  // El observador corre justo tras el commit, antes de los efectos pasivos de ese render.
  const clicked = new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      observer.disconnect();
      add.click();
      resolve();
    });
    observer.observe(screen.getByTestId('host'), { attributes: true });
  });
  setTimeout(() => rerender(1));
  await clicked;

  const added = await screen.findByRole('textbox', { name: 'Opción 3' });
  await waitFor(() => expect(added).toHaveFocus());
});
