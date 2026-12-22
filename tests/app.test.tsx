import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@/App';

describe('App', () => {
  it('muestra el nombre del producto en la portada', async () => {
    render(<App />);
    expect(await screen.findByRole('link', { name: 'FormMorph' })).toBeInTheDocument();
  });
});
