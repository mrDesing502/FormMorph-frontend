/** El CSV de contactos: contar filas, nombrar el archivo y descargarlo. Nada de esto lo guarda. */
const BOM = '\uFEFF';
const MAX_NAME = 100;

/** ¿Hay algo después de la cabecera? Un salto de línea entre comillas es parte de un valor. */
export function hasDataRows(csv: string): boolean {
  let quoted = false;
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) return csv.slice(index).trim() !== '';
  }
  return false;
}

/** Sin rutas, caracteres de control ni puntos al inicio; siempre termina en `.csv`. */
function sanitize(name: string): string {
  const clean = name
    .replace(/[^\p{L}\p{N}._ -]+/gu, '-')
    .replace(/^[. -]+|[. -]+$/g, '')
    .replace(/\.csv$/i, '')
    .slice(0, MAX_NAME);
  return clean ? `${clean}.csv` : '';
}

export function fileName(disposition: string | null, fallback: string): string {
  const match = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(disposition ?? '');
  return sanitize(match?.[1] ?? match?.[2] ?? '') || sanitize(fallback);
}

/** El BOM hace que Excel lea bien los acentos. */
export function downloadCsv(csv: string, name: string): void {
  const content = csv.startsWith(BOM) ? csv : `${BOM}${csv}`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // En la vuelta siguiente: algunos navegadores leen la URL después del clic.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
