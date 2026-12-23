import type { Ref } from 'react';
import { Alert } from '@/components/ui/alert';

export function EraseResult({ deleted, ref }: { deleted: number; ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} tabIndex={-1} className="rounded-control">
      {deleted === 0 ? (
        <Alert title="No se encontraron respuestas con ese dato">
          Revisa que esté bien escrito o prueba con su otro dato (correo o teléfono). Si lo escribió
          en un texto libre, no aparece en esta búsqueda.
        </Alert>
      ) : (
        <Alert tone="success">
          {deleted === 1 ? 'Se borró 1 respuesta.' : `Se borraron ${deleted} respuestas.`}
        </Alert>
      )}
    </div>
  );
}
