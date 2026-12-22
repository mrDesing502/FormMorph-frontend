import { useSyncExternalStore } from 'react';
import { z } from 'zod';

/** La misma clave está en public/theme-init.js. */
export const THEME_STORAGE_KEY = 'formmorph:theme';

const themeSchema = z.enum(['light', 'dark', 'system']);

export type ThemePreference = z.infer<typeof themeSchema>;

const listeners = new Set<() => void>();
// Respaldo en memoria: la elección vale aunque localStorage falle.
let memory: ThemePreference = 'system';

export function getThemePreference(): ThemePreference {
  try {
    return themeSchema.catch('system').parse(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return memory;
  }
}

function systemPrefersDark(): MediaQueryList | undefined {
  return window.matchMedia?.('(prefers-color-scheme: dark)');
}

export function applyTheme(preference: ThemePreference = getThemePreference()): void {
  const dark =
    preference === 'dark' || (preference === 'system' && Boolean(systemPrefersDark()?.matches));
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
}

export function setThemePreference(preference: ThemePreference): void {
  memory = preference;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Almacenamiento bloqueado o lleno: queda en memoria hasta recargar.
  }
  applyTheme(preference);
  listeners.forEach((listener) => listener());
}

/** Sigue los cambios del sistema y de otras pestañas. Devuelve cómo dejar de hacerlo. */
export function startThemeSync(): () => void {
  const media = systemPrefersDark();
  const onSystemChange = () => applyTheme();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    applyTheme();
    listeners.forEach((listener) => listener());
  };

  media?.addEventListener('change', onSystemChange);
  window.addEventListener('storage', onStorage);
  applyTheme();

  return () => {
    media?.removeEventListener('change', onSystemChange);
    window.removeEventListener('storage', onStorage);
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getThemePreference);
}

startThemeSync();
