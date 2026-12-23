import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCan } from '@/components/use-can';
import { cloneErrorMessage, isGone } from './clone-error';
import type { CloneState } from './use-clone';

type Props = { id: string; clone: CloneState; describedBy?: string };

export function UseTemplateButton({ id, clone, describedBy }: Props) {
  if (!useCan()('templates.clone')) return null;
  return (
    <Button
      aria-describedby={describedBy}
      loading={clone.pendingId === id}
      disabled={clone.pendingId !== undefined && clone.pendingId !== id}
      onClick={() => clone.start(id)}
    >
      Usar plantilla
    </Button>
  );
}

/** El de una plantilla borrada se avisa arriba: su tarjeta desaparece. */
export function CloneErrorAlert({ id, clone }: { id: string; clone: CloneState }) {
  if (clone.failedId !== id || isGone(clone.error)) return null;
  return <Alert tone="error">{cloneErrorMessage(clone.error)}</Alert>;
}
