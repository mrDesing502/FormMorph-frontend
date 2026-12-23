import { FieldStatCard } from '@/components/stats/field-stat-card';
import { SuppressedState } from '@/components/stats/suppressed-state';
import { TrendChart } from '@/components/charts/trend-chart';
import { Section } from '@/routes/dev/section';
import type { FieldDef } from '@/lib/form-schema';
import type { FieldStat, FormStats } from '@/lib/stats';

const TREND: FormStats['trend'] = [
  { bucket: '2026-12-01', count: 12 },
  { bucket: '2026-12-02', count: 8 },
  { bucket: '2026-12-05', count: 17 },
  { bucket: '2026-12-06', count: 9 },
];

const base = { required: false, sensitive: false };

interface Example {
  field: FieldDef;
  stat: FieldStat | undefined;
  hidden: FieldStat | undefined;
}

const EXAMPLES: Example[] = [
  {
    field: {
      ...base,
      fieldKey: 'canal',
      label: '¿Cómo te enteraste de nosotros?',
      type: 'multi_choice',
      options: ['Redes sociales', 'Una persona conocida', 'constructor'],
    },
    stat: { counts: { 'Redes sociales': 61, 'Una persona conocida': 40, constructor: 3 } },
    hidden: { counts: { 'Redes sociales': 61, 'Una persona conocida': 40 } },
  },
  {
    field: { ...base, fieldKey: 'volveria', label: '¿Volverías?', type: 'yes_no' },
    stat: { counts: { true: 96, false: 12 } },
    hidden: { counts: { true: 96 } },
  },
  {
    field: { ...base, fieldKey: 'trato', label: 'Califica el trato', type: 'scale', min: 1, max: 5 },
    stat: {
      avg: 4.2,
      distribution: [
        { min: 3, max: 3, count: 20 },
        { min: 4, max: 4, count: 45 },
        { min: 5, max: 5, count: 55 },
      ],
    },
    hidden: { avg: 4.2, distribution: [{ min: 4, max: 4, count: 45 }] },
  },
  {
    field: { ...base, fieldKey: 'edad', label: 'Edad', type: 'number' },
    stat: {
      avg: 34.5,
      distribution: [
        { min: 18, max: 30, count: 52 },
        { min: 30, max: 45, count: 48 },
        { min: 45, max: 70, count: 20 },
      ],
    },
    hidden: { avg: 34.5, distribution: [{ min: 18, max: 30, count: 52 }] },
  },
  {
    field: { ...base, fieldKey: 'recomienda', label: '¿Nos recomendarías?', type: 'nps' },
    stat: { nps: 41.6, promoters: 68, passives: 34, detractors: 18 },
    hidden: undefined,
  },
  {
    field: { ...base, fieldKey: 'comentario', label: 'Comentarios', type: 'long_text' },
    stat: { answeredRate: 0.63 },
    hidden: undefined,
  },
];

export function ChartsDemo() {
  return (
    <Section title="Gráficas y estadísticas">
      <h3 className="text-lg">Formulario normal</h3>
      <TrendChart trend={TREND} granularity="day" anonymous={false} />
      {EXAMPLES.map(({ field, stat }) => (
        <FieldStatCard key={field.fieldKey} field={field} stat={stat} anonymous={false} total={120} />
      ))}
      <h3 className="text-lg">Anónimo con datos ocultos</h3>
      <TrendChart trend={TREND} granularity="day" anonymous />
      {EXAMPLES.map(({ field, hidden }) => (
        <FieldStatCard key={field.fieldKey} field={field} stat={hidden} anonymous total={120} />
      ))}
      <h3 className="text-lg">Vacío y protegido</h3>
      <TrendChart trend={[]} granularity="week" anonymous={false} />
      <FieldStatCard
        field={{ ...base, fieldKey: 'vacio', label: 'Sin respuestas todavía', type: 'email' }}
        stat={{ answeredRate: 0 }}
        anonymous={false}
        total={0}
      />
      <SuppressedState />
    </Section>
  );
}
