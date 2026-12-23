/** Fechas de la interfaz: español de Guatemala y su zona horaria, sin importar el equipo. */
const options = {
  timeZone: 'America/Guatemala',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
} as const;
const dateFormat = new Intl.DateTimeFormat('es-GT', options);
const dateTimeFormat = new Intl.DateTimeFormat('es-GT', {
  ...options,
  hour: 'numeric',
  minute: '2-digit',
});

function format(formatter: Intl.DateTimeFormat, iso: string): string {
  const date = new Date(iso);
  // `Intl` lanza con una fecha inválida: un dato raro no debe tumbar la pantalla.
  return Number.isNaN(date.getTime()) ? '—' : formatter.format(date);
}

export const formatDate = (iso: string) => format(dateFormat, iso);
export const formatDateTime = (iso: string) => format(dateTimeFormat, iso);

// Un día sin hora se lee y se escribe en UTC: con otra zona se correría al anterior.
const dayFormat = new Intl.DateTimeFormat('es-GT', { ...options, timeZone: 'UTC' });

/** `YYYY-MM-DD` → fecha legible. `—` si no existe. */
export function formatDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const exists = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  return exists ? dayFormat.format(date) : '—';
}
