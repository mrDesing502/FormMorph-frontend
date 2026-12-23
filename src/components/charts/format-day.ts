/** Un `bucket` es un día UTC: se escribe en UTC para que no retroceda al día anterior. */
const long = new Intl.DateTimeFormat('es-GT', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const short = new Intl.DateTimeFormat('es-GT', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const formatUtcDay = (day: string) => long.format(toDate(day));
export const formatUtcDayShort = (day: string) => short.format(toDate(day));
