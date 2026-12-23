import { useRef } from 'react';
import { toast } from 'sonner';

/** Si no se puede copiar, deja el texto seleccionado para copiarlo a mano. */
export function useCopy<T extends HTMLInputElement | HTMLTextAreaElement>() {
  const ref = useRef<T>(null);

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      ref.current?.focus();
      ref.current?.select();
      toast.error('No pudimos copiar. Dejamos el texto seleccionado para que lo copies.');
    }
  }

  return { ref, copy };
}
