import { SelectField } from '@/components/ui/select-field';

// Una industria tiene al menos 2 caracteres: este valor no choca con ninguna.
const ALL = '*';

type Props = {
  value: string | undefined;
  industries: readonly string[];
  /** `true` mientras queden plantillas sin cargar: puede haber más industrias. */
  partial: boolean;
  onChange: (industry: string | undefined) => void;
};

export function IndustryFilter({ value, industries, partial, onChange }: Props) {
  return (
    <div className="w-full sm:max-w-xs">
      <SelectField
        label="Industria"
        {...(partial && { help: 'Carga más plantillas para ver más industrias.' })}
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : next)}
        options={[
          { value: ALL, label: 'Todas las industrias' },
          ...industries.map((industry) => ({ value: industry, label: industry })),
        ]}
      />
    </div>
  );
}
