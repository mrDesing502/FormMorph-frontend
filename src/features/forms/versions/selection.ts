/** Lo que pide la URL: `?v=2` ver una versión, `?a=1&b=2` comparar. */
export type Selection =
  | { kind: 'default' }
  | { kind: 'view'; version: number }
  | { kind: 'compare'; a: number; b: number }
  | { kind: 'invalid' };

// El mismo formato que acepta el backend.
const VERSION_NUMBER = /^[1-9]\d{0,8}$/;

const parse = (value: string | null) =>
  value !== null && VERSION_NUMBER.test(value) ? Number(value) : null;

export function readSelection(params: URLSearchParams): Selection {
  if (params.has('a') || params.has('b')) {
    const a = parse(params.get('a'));
    const b = parse(params.get('b'));
    return a && b && a !== b ? { kind: 'compare', a, b } : { kind: 'invalid' };
  }
  if (!params.has('v')) return { kind: 'default' };
  const version = parse(params.get('v'));
  return version ? { kind: 'view', version } : { kind: 'invalid' };
}

export const viewSearch = (version: number) => `?v=${version}`;
export const compareSearch = (a: number, b: number) => `?a=${a}&b=${b}`;
