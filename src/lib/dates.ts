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
