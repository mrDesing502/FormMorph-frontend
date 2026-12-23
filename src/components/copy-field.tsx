import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { useCopy } from '@/components/use-copy';

type CopyFieldProps = {
  label: string;
  value: string;
  /** Texto del botón («Copiar link»). */
  actionLabel: string;
  /** Aviso al copiar («Link copiado.»). */
  doneMessage: string;
  help?: string;
};

/** Valor de solo lectura con su botón de copiar. No guarda nada. */
export function CopyField({ label, value, actionLabel, doneMessage, help }: CopyFieldProps) {
  const { ref, copy } = useCopy<HTMLInputElement>();
  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={label}
        help={help}
        ref={ref}
        value={value}
        readOnly
        autoComplete="off"
        spellCheck={false}
        onFocus={(event) => event.target.select()}
      />
      <Button className="self-start" onClick={() => void copy(value, doneMessage)}>
        <Copy aria-hidden="true" className="size-4" />
        {actionLabel}
      </Button>
    </div>
  );
}
