export const MAX_DAYS = 3650;

export type RetentionDraft = { enabled: boolean; days: string };

export const toDraft = (saved: number | null): RetentionDraft => ({
  enabled: saved !== null,
  days: saved === null ? '' : String(saved),
});

/** `null` es sin borrado; `undefined`, un plazo que no es válido. */
export function parseDraft({ enabled, days }: RetentionDraft): number | null | undefined {
  if (!enabled) return null;
  const text = days.trim();
  const value = Number(text);
  return /^\d+$/.test(text) && value >= 1 && value <= MAX_DAYS ? value : undefined;
}

/** Activar o acortar el plazo borra datos; alargar o desactivar, no. */
export const deletesMore = (next: number | null, saved: number | null) =>
  next !== null && (saved === null || next < saved);

export const daysText = (days: number) => (days === 1 ? '1 día' : `${days} días`);
