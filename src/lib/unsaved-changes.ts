/** Las pantallas con cambios pendientes se anotan aquí para que «Cerrar sesión» pregunte antes. */
type Check = () => boolean;

const checks = new Set<Check>();

export function registerUnsaved(check: Check): () => void {
  checks.add(check);
  return () => void checks.delete(check);
}

export const hasUnsavedChanges = () => [...checks].some((check) => check());
