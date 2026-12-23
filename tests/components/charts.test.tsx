/// <reference types="node" />
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TrendChart } from '@/components/charts/trend-chart';
import { MAX_BUCKETS, trendSeries } from '@/lib/stats';

const trend = [
  { bucket: '2026-12-01', count: 7 },
  { bucket: '2026-12-03', count: 9 },
];
const day = { granularity: 'day', anonymous: false } as const;
const cells = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[1]?.textContent);

describe('trendSeries', () => {
  it('rellena con 0 en formularios normales y con null en anónimos', () => {
    expect(trendSeries(trend, day).points.map((p) => p.count)).toEqual([7, 0, 9]);
    expect(trendSeries(trend, { ...day, anonymous: true }).points.map((p) => p.count)).toEqual([
      7,
      null,
      9,
    ]);
  });

  it('amplía el rango con from y to, sin pasar de hoy, e ignora fechas inválidas', () => {
    const range = { ...day, now: new Date('2026-12-04T12:00:00Z') };
    const { points } = trendSeries(trend, { ...range, from: '2026-11-30', to: '2027-01-01' });
    expect([points[0]?.bucket, points.at(-1)?.bucket]).toEqual(['2026-11-30', '2026-12-04']);
    expect(trendSeries(trend, { ...day, from: '2026-13-40', to: 'ayer' }).points).toHaveLength(3);
  });

  it('con from y sin to llega hasta hoy (UTC)', () => {
    const range = { ...day, from: '2026-12-01', now: new Date('2026-12-05T02:00:00Z') };
    expect(trendSeries(trend, range).points.map((p) => p.count)).toEqual([7, 0, 9, 0, 0]);
    expect(trendSeries(trend, { ...range, anonymous: true }).points.map((p) => p.count)).toEqual([
      7,
      null,
      9,
      null,
      null,
    ]);
  });

  it('con from muy antiguo y sin to sigue llegando a hoy sin pasar del tope', () => {
    const now = new Date('2026-12-05T02:00:00Z');
    const short = trendSeries(trend, { ...day, from: '0001-01-01', now });
    expect([short.points[0]?.bucket, short.points.at(-1)?.bucket, short.truncated]).toEqual([
      '2026-12-01',
      '2026-12-05',
      false,
    ]);
    const old = [{ bucket: '1990-01-01', count: 1 }, ...trend];
    const long = trendSeries(old, { ...day, from: '1990-01-01', now });
    expect(long.points).toHaveLength(MAX_BUCKETS);
    expect([long.points.at(-1)?.bucket, long.truncated]).toEqual(['2026-12-05', true]);
  });

  it('avanza de lunes a lunes por semana', () => {
    const weeks = [
      { bucket: '2026-11-30', count: 5 },
      { bucket: '2026-12-14', count: 6 },
    ];
    const now = new Date('2026-12-15T12:00:00Z');
    const { points } = trendSeries(weeks, { ...day, granularity: 'week', from: '2026-11-26', now });
    expect(points.map((p) => p.bucket)).toEqual([
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
    ]);
  });

  it('limita los rangos enormes', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    expect(trendSeries(trend, { ...day, from: '0001-01-01', now }).points).toHaveLength(3);
    const huge = trendSeries([{ bucket: '1990-01-01', count: 1 }, ...trend], day);
    expect(huge.points).toHaveLength(MAX_BUCKETS);
    expect(huge.truncated).toBe(true);
  });
});

describe('TrendChart', () => {
  it('en anónimo un día ausente es oculto en la tabla, nunca 0', async () => {
    render(<TrendChart trend={trend} granularity="day" anonymous />);
    await userEvent.click(screen.getByRole('button', { name: /Ver tabla/ }));
    expect(cells()).toEqual(['7', 'Oculto por privacidad', '9']);
    expect(screen.getByText(/Los huecos no son ceros/)).toBeInTheDocument();
  });

  it('en un formulario normal muestra 0 y vuelve a la gráfica', async () => {
    render(<TrendChart trend={trend} granularity="day" anonymous={false} />);
    expect(screen.getByRole('img', { name: /respuestas por día/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ver tabla/ }));
    expect(cells()).toEqual(['7', '0', '9']);
    expect(screen.getByText(/6:00 p\. m\. de Guatemala/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ver gráfica/ }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('sin filas explica el motivo', () => {
    const { rerender } = render(<TrendChart trend={[]} granularity="day" anonymous />);
    expect(screen.getByText(/ocultos por privacidad/)).toBeInTheDocument();
    rerender(<TrendChart trend={[]} granularity="day" anonymous={false} />);
    expect(screen.getByText('Sin respuestas en este periodo.')).toBeInTheDocument();
  });

  it('el SVG solo usa colores de los tokens y no entra al orden de tabulación', () => {
    const { container } = render(<TrendChart trend={trend} granularity="day" anonymous={false} />);
    const painted = [...container.querySelectorAll('svg [fill], svg [stroke]')];
    expect(painted.length).toBeGreaterThan(0);
    for (const node of painted) {
      for (const value of [node.getAttribute('fill'), node.getAttribute('stroke')]) {
        if (value) expect(value).toMatch(/^(var\(--[\w-]+\)|none)$/);
      }
    }
    expect(container.querySelector('svg')).not.toHaveAttribute('tabindex');
  });
});

describe('colores', () => {
  it.each(['src/components/charts', 'src/components/stats'])('%s no tiene colores fijos', (dir) => {
    const fixed =
      /#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla|oklch)\(|\b(fill|stroke|color)[=:]\s*["'](?!var\(|none)|\b(bg|text|border|fill|stroke)-(white|black|red|blue|green|gray|slate|zinc|amber|indigo|teal|orange)\b/i;
    for (const file of readdirSync(join(process.cwd(), dir))) {
      expect(readFileSync(join(process.cwd(), dir, file), 'utf8'), file).not.toMatch(fixed);
    }
  });
});
