import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useId, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MAX_OPTIONS, MAX_TEXT } from '@/lib/form-schema';

export interface OptionsEditorProps {
  options: readonly string[];
  readOnly: boolean;
  /** `from`: índice anterior de cada opción; `null` si es nueva. */
  onChange: (options: string[], from: (number | null)[]) => void;
  onRemove: (index: number) => void;
}

function optionError(options: readonly string[], index: number): string | undefined {
  const value = options[index]?.trim() ?? '';
  if (!value) return 'Escribe la opción o bórrala.';
  if (value.length > MAX_TEXT) return `Máximo ${MAX_TEXT} caracteres.`;
  if (options.some((other, i) => i !== index && other.trim() === value)) {
    return 'Esta opción está repetida.';
  }
  return undefined;
}

export function OptionsEditor({ options, readOnly, onChange, onRemove }: OptionsEditorProps) {
  const base = useId();
  const inputId = (index: number) => `${base}-opcion-${index}`;
  const focus = useRef<string | null>(null);
  const total = options.length;
  const full = total >= MAX_OPTIONS;
  const indexes = options.map((_, i) => i);

  // `useLayoutEffect`: un efecto pasivo pendiente de otro render gastaría la petición antes de tiempo.
  useLayoutEffect(() => {
    if (!focus.current) return;
    const element = document.getElementById(focus.current);
    focus.current = null;
    if (element instanceof HTMLButtonElement && element.disabled) {
      element.closest('li')?.querySelector('input')?.focus();
    } else element?.focus();
  });

  /** Inserta a partir de `at`, quitando `replaced` opciones. */
  function insert(at: number, values: string[], replaced = 0) {
    const added = values.slice(0, MAX_OPTIONS - total + replaced);
    if (added.length === 0) return;
    const next = [...options];
    const from: (number | null)[] = [...indexes];
    next.splice(at, replaced, ...added);
    from.splice(at, replaced, ...added.map((_, i) => (i < replaced ? at + i : null)));
    focus.current = inputId(at + added.length - 1);
    onChange(next, from);
  }

  function move(index: number, to: number, button: 'subir' | 'bajar') {
    const next = [...options];
    const from = [...indexes];
    next.splice(to, 0, ...next.splice(index, 1));
    from.splice(to, 0, ...from.splice(index, 1));
    focus.current = `${base}-${button}-${to}`;
    onChange(next, from);
  }

  function keyDown(event: KeyboardEvent, index: number) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!readOnly && options[index]?.trim()) insert(index + 1, ['']);
  }

  function paste(event: ClipboardEvent, index: number) {
    const text = event.clipboardData.getData('text');
    if (readOnly || !/[\r\n]/.test(text.trim())) return;
    event.preventDefault();
    const lines = text
      .split(/[\r\n]+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const empty = !options[index]?.trim();
    insert(empty ? index : index + 1, lines, empty ? 1 : 0);
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">Opciones</legend>
      {!readOnly && (
        <p className="text-sm text-muted-foreground">
          Enter agrega otra. Puedes pegar varias líneas a la vez.
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {options.map((option, index) => (
          <li key={index} className="flex min-w-0 flex-col gap-1">
            <TextField
              id={inputId(index)}
              label={`Opción ${index + 1}`}
              value={option}
              maxLength={MAX_TEXT}
              readOnly={readOnly}
              error={optionError(options, index)}
              onChange={(event) =>
                onChange(
                  options.map((item, i) => (i === index ? event.target.value : item)),
                  indexes,
                )
              }
              onKeyDown={(event) => keyDown(event, index)}
              onPaste={(event) => paste(event, index)}
            />
            {!readOnly && (
              <div className="flex justify-end gap-1">
                <Button
                  id={`${base}-subir-${index}`}
                  size="icon"
                  variant="ghost"
                  aria-label={`Subir la opción ${index + 1}`}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1, 'subir')}
                >
                  <ArrowUp aria-hidden="true" className="size-5" />
                </Button>
                <Button
                  id={`${base}-bajar-${index}`}
                  size="icon"
                  variant="ghost"
                  aria-label={`Bajar la opción ${index + 1}`}
                  disabled={index === total - 1}
                  onClick={() => move(index, index + 1, 'bajar')}
                >
                  <ArrowDown aria-hidden="true" className="size-5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Borrar la opción ${index + 1}`}
                  disabled={total === 1}
                  onClick={() => {
                    focus.current = inputId(Math.min(index, total - 2));
                    onRemove(index);
                  }}
                >
                  <Trash2 aria-hidden="true" className="size-5" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!readOnly && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={full}
          onClick={() => insert(total, [''])}
        >
          <Plus aria-hidden="true" className="size-4" />
          Añadir opción
        </Button>
      )}
      {full && !readOnly && (
        <p className="text-sm text-muted-foreground">Llegaste al máximo de {MAX_OPTIONS} opciones.</p>
      )}
    </fieldset>
  );
}
