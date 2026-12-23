import { BarList } from '@/components/charts/bar-list';
import { PrivacyNote } from '@/components/stats/hidden-value';
import type { FieldDef } from '@/lib/form-schema';
import type { ChoiceStat } from '@/lib/stats';

export type ChoiceField = Extract<FieldDef, { type: 'single_choice' | 'multi_choice' | 'yes_no' }>;

function choices(field: ChoiceField) {
  return field.type === 'yes_no'
    ? [
        { key: 'true', label: 'Sí' },
        { key: 'false', label: 'No' },
      ]
    : field.options.map((option) => ({ key: option, label: option }));
}

export function ChoiceStatView({
  field,
  stat,
  anonymous,
  total,
}: {
  field: ChoiceField;
  stat: ChoiceStat;
  anonymous: boolean;
  total: number;
}) {
  const items = choices(field).map(({ key, label }) => ({
    label,
    // `hasOwn`: una opción puede llamarse «constructor» o «toString».
    count: Object.hasOwn(stat.counts, key) ? (stat.counts[key] ?? null) : anonymous ? null : 0,
  }));

  return (
    <>
      {field.type === 'multi_choice' && (
        <p className="text-sm text-muted-foreground">
          Se puede elegir varias opciones: los porcentajes pueden sumar más de 100.
        </p>
      )}
      <BarList name={field.label} column="Opción" items={items} whole={total} />
      {items.some((item) => item.count === null) && (
        <PrivacyNote>Una opción oculta puede tener de 0 a 4 respuestas.</PrivacyNote>
      )}
    </>
  );
}
