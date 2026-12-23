/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  getThemePreference,
  setThemePreference,
  startThemeSync,
  THEME_STORAGE_KEY,
} from '@/lib/theme';

const initScript = readFileSync(join(process.cwd(), 'public/theme-init.js'), 'utf8');
const runInitScript = () => new Function(initScript)();
const isDark = () => document.documentElement.classList.contains('dark');

let systemDark = false;
let systemListeners: (() => void)[] = [];

function changeSystem(dark: boolean) {
  systemDark = dark;
  act(() => systemListeners.forEach((listener) => listener()));
}

beforeEach(() => {
  systemDark = false;
  systemListeners = [];
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_: string, listener: () => void) => systemListeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      systemListeners = systemListeners.filter((item) => item !== listener);
    },
  }));
  window.localStorage.clear();
  document.documentElement.className = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('tema', () => {
  it('index.html carga el script en <head>, síncrono y antes que la app', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const page = new DOMParser().parseFromString(html, 'text/html');
    const script = page.head.querySelector('script[src="/theme-init.js"]');
    expect(script?.getAttributeNames()).toEqual(['src']);
  });

  it('usa «sistema» si no hay nada guardado o el valor no sirve', () => {
    expect(getThemePreference()).toBe('system');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'rosado');
    expect(getThemePreference()).toBe('system');
  });

  it('guarda y aplica la elección', () => {
    setThemePreference('dark');
    expect(isDark()).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('sigue al sistema solo en modo «sistema»', () => {
    const stop = startThemeSync();
    changeSystem(true);
    expect(isDark()).toBe(true);

    setThemePreference('light');
    changeSystem(false);
    changeSystem(true);
    expect(isDark()).toBe(false);
    stop();
    expect(systemListeners).toHaveLength(0);
  });

  it('funciona aunque localStorage falle', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });

    setThemePreference('dark');
    expect(getThemePreference()).toBe('dark');
    expect(isDark()).toBe(true);

    systemDark = true;
    document.documentElement.className = '';
    runInitScript();
    expect(isDark()).toBe(true);
  });

  it.each([
    ['dark', false, true],
    ['light', true, false],
    ['system', true, true],
    ['system', false, false],
    [null, true, true],
  ])('el script inicial con %s y sistema oscuro=%s', (stored, system, dark) => {
    if (stored) window.localStorage.setItem(THEME_STORAGE_KEY, stored);
    systemDark = system;
    runInitScript();
    expect(isDark()).toBe(dark);
  });

  it('el selector cambia el tema con teclado', async () => {
    const user = userEvent.setup();
    setThemePreference('light');
    render(<ThemeToggle />);

    await user.tab();
    expect(screen.getByRole('radio', { name: 'Claro' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    expect(isDark()).toBe(true);
  });
});
