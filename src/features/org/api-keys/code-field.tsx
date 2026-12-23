import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextareaField } from '@/components/ui/text-field';
import { useCopy } from '@/components/use-copy';

/** Código de solo lectura: se desplaza dentro de su caja, recibe foco y se copia. */
export function CodeField({
  label,
  code,
  actionLabel,
  doneMessage,
}: {
  label: string;
  code: string;
  actionLabel: string;
  doneMessage: string;
}) {
  const { ref, copy } = useCopy<HTMLTextAreaElement>();
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TextareaField
        label={label}
        ref={ref}
        value={code}
        rows={code.split('\n').length + 1}
        wrap="off"
        readOnly
        autoComplete="off"
        spellCheck={false}
        className="font-mono text-sm"
      />
      <Button variant="secondary" className="self-start" onClick={() => void copy(code, doneMessage)}>
        <Copy aria-hidden="true" className="size-4" />
        {actionLabel}
      </Button>
    </div>
  );
}
