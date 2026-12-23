/** Guatemala es UTC−6 todo el año: así el resultado no depende de la zona del equipo. */
const OFFSET_MS = 6 * 60 * 60 * 1000;
const LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** ISO 8601 → valor de `<input type="datetime-local">` en hora de Guatemala. `''` si no es válido. */
export function isoToGuatemalaInput(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "";
  return new Date(time - OFFSET_MS).toISOString().slice(0, 16);
}

/** Valor local de Guatemala → ISO en UTC. `null` si falta algo o la fecha no existe. */
export function guatemalaInputToIso(local: string): string | null {
  if (!LOCAL_PATTERN.test(local)) return null;
  const asUtc = new Date(`${local}:00Z`);
  // `Date` corre un 30 de febrero a marzo: se comprueba la ida y vuelta.
  if (
    Number.isNaN(asUtc.getTime()) ||
    asUtc.toISOString().slice(0, 16) !== local
  )
    return null;
  return new Date(asUtc.getTime() + OFFSET_MS).toISOString();
}

/** `YYYY-MM-DD` de Guatemala → primer instante del día en UTC. `null` si la fecha no existe. */
export function guatemalaDayStart(day: string): string | null {
  return guatemalaInputToIso(`${day}T00:00`);
}

/** Último milisegundo del día: el backend filtra con «menor o igual». */
export function guatemalaDayEnd(day: string): string | null {
  const start = guatemalaDayStart(day);
  return start && new Date(Date.parse(start) + 24 * 60 * 60 * 1000 - 1).toISOString();
}
