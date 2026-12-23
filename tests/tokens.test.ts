/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');
const css = readFileSync(join(SRC, 'styles/tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  ) as Record<string, string>;
}

function luminance(hex: string | undefined): number {
  if (!hex) throw new Error('Token sin definir en tokens.css');
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string | undefined, b: string | undefined): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ['background', 'card', 'surface-raised', 'surface-floating'];

const TEXT_PAIRS: [string, string][] = [
  ...[...SURFACES, 'muted'].flatMap((surface): [string, string][] => [
    ['foreground', surface],
    ['muted-foreground', surface],
  ]),
  ...SURFACES.flatMap((surface): [string, string][] => [
    ['primary', surface],
    ['destructive', surface],
    ['data', surface],
  ]),
  ['on-primary', 'primary'],
  ['on-primary', 'primary-hover'],
  ['on-accent', 'accent'],
  ['on-data', 'data'],
  ['on-warning', 'warning'],
  ['on-destructive', 'destructive'],
];

const GRAPHIC_PAIRS: [string, string][] = SURFACES.flatMap((surface) =>
  ['control-border', 'primary', 'chart-1', 'chart-2', 'chart-3', 'chart-4'].map(
    (token): [string, string] => [token, surface],
  ),
);

describe.each([
  ['claro', block(':root')],
  ['oscuro', block('.dark')],
])('contraste en %s', (_name, tokens) => {
  it.each(TEXT_PAIRS)('texto %s sobre %s llega a 4.5', (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHIC_PAIRS)('gráfico o borde %s sobre %s llega a 3', (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(3);
  });
});

const FIXED_COLOR = [
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i,
  /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i,
  // Clases arbitrarias de color: bg-[red], text-[var(--x)], [color:red]…
  /\b(?:bg|text|border(?:-[trblxyse])?|ring|outline|fill|stroke|from|via|to|shadow|decoration|accent|caret)-\[(?![\d.]|length:|calc\()/,
  /\[(?:color|background(?:-color)?|border-color|fill|stroke):/,
  // Estilos en línea.
  /\b(?:color|background|backgroundColor|borderColor|fill|stroke)\s*[:=]\s*['"](?!none\b|currentColor\b|transparent\b|inherit\b|var\()/,
];

const findColor = (source: string) => FIXED_COLOR.find((pattern) => pattern.test(source));

describe('colores fuera de los tokens', () => {
  it.each(['#fff', 'rgb(0 0 0)', 'oklch(0.5 0 0)', 'bg-[red]', "style={{ color: 'red' }}"])(
    'el detector reconoce %s',
    (sample) => expect(findColor(sample)).toBeDefined(),
  );

  it('src/ (salvo src/styles) no tiene colores fijos', () => {
    const offenders = readdirSync(SRC, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(SRC, join(entry.parentPath, entry.name)))
      .filter((file) => !file.startsWith('styles') && /\.(?:tsx?|jsx?|css|svg)$/.test(file))
      .filter((file) => findColor(readFileSync(join(SRC, file), 'utf8')));

    expect(offenders).toEqual([]);
  });
});

describe('clases de texto sobre color', () => {
  it('cada clase *-on-* usa un token declarado en @theme', () => {
    const declared = new Set([...css.matchAll(/--color-(on-[a-z0-9-]+):/g)].map((m) => m[1]));
    const used = readdirSync(SRC, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
      .flatMap((entry) =>
        [
          ...readFileSync(join(entry.parentPath, entry.name), 'utf8').matchAll(
            /(?<![\w-])(?:text|bg|border|outline|ring|fill|stroke)-(on-[a-z0-9-]+)/g,
          ),
        ].map((m) => m[1]),
      );

    expect(used.length).toBeGreaterThan(0);
    expect([...new Set(used)].filter((token) => !declared.has(token))).toEqual([]);
  });
});
