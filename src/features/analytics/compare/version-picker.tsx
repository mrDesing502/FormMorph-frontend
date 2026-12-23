import { useId } from "react";
import {
  MAX_VERSIONS,
  MIN_VERSIONS,
} from "@/features/analytics/compare/compare-model";
import { CheckboxField } from "@/components/ui/checkbox-field";

export function VersionPicker({
  versions,
  selected,
  onChange,
}: {
  /** De la más nueva a la más antigua. */
  versions: readonly number[];
  selected: readonly number[];
  onChange: (next: number[]) => void;
}) {
  const hintId = useId();
  const full = selected.length >= MAX_VERSIONS;

  return (
    <fieldset aria-describedby={hintId} className="flex min-w-0 flex-col gap-1">
      <legend className="font-semibold">Versiones a comparar</legend>
      <p id={hintId} className="text-sm text-muted-foreground">
        Elige de {MIN_VERSIONS} a {MAX_VERSIONS}. Llevas {selected.length}.
        {full &&
          versions.length > MAX_VERSIONS &&
          ` Llegaste al máximo: desmarca una para elegir otra.`}
      </p>
      <div className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-4 lg:grid-cols-6">
        {versions.map((version) => {
          const checked = selected.includes(version);
          return (
            <CheckboxField
              key={version}
              label={`Versión ${version}`}
              checked={checked}
              disabled={full && !checked}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, version]
                    : selected.filter((item) => item !== version),
                )
              }
            />
          );
        })}
      </div>
    </fieldset>
  );
}
