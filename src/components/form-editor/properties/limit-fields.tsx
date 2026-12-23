import { TextField } from '@/components/ui/text-field';
import { SCALE_MAX, SCALE_MIN, type FieldDef } from '@/lib/form-schema';
import { parseBound, type Bound, type BoundTexts } from '../limits';

type Bounded = Extract<FieldDef, { type: 'number' | 'scale' }>;

export function LimitFields({
  field,
  texts,
  readOnly,
  onChange,
}: {
  field: Bounded;
  texts: BoundTexts | undefined;
  readOnly: boolean;
  onChange: (bound: Bound, text: string) => void;
}) {
  const scale = field.type === 'scale';
  const shown = (bound: Bound) => {
    const value = field[bound];
    return texts?.[bound] ?? (value === undefined || Number.isNaN(value) ? '' : String(value));
  };

  function error(bound: Bound): string | undefined {
    const value = parseBound(shown(bound));
    if (value === undefined) return scale ? 'Escribe un número.' : undefined;
    if (Number.isNaN(value)) return 'Escribe un número, por ejemplo 10 o -2.';
    if (scale && (!Number.isInteger(value) || value < SCALE_MIN || value > SCALE_MAX)) {
      return `Usa un número entero entre ${SCALE_MIN} y ${SCALE_MAX}.`;
    }
    const { min, max } = field;
    if (bound === 'max' && min !== undefined && max !== undefined && min >= max) {
      return 'El máximo debe ser mayor que el mínimo.';
    }
    return undefined;
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {(['min', 'max'] as const).map((bound) => {
        const name = bound === 'min' ? 'Mínimo' : 'Máximo';
        return (
          <TextField
            key={bound}
            label={scale ? name : `${name} (opcional)`}
            value={shown(bound)}
            readOnly={readOnly}
            autoComplete="off"
            error={error(bound)}
            onChange={(event) => onChange(bound, event.target.value)}
          />
        );
      })}
    </div>
  );
}
