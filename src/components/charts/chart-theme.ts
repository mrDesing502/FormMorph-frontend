/** Recharts trae colores propios: todo lo que dibuja se sobrescribe con tokens. */
export const AXIS_PROPS = {
  stroke: 'var(--control-border)',
  tick: { fill: 'var(--muted-foreground)', fontSize: 12 },
  tickLine: false,
} as const;

export const GRID_PROPS = { stroke: 'var(--border)', vertical: false } as const;

export const INITIAL_SIZE = { width: 320, height: 224 };
