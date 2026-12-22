import { ErrorState } from '@/components/error-state';

/** No muestra detalles técnicos. Recargar también recupera un fragmento que no se descargó. */
export function RouteError() {
  return (
    <ErrorState
      title="No pudimos mostrar esta pantalla"
      description="Recarga la página. Si vuelve a pasar, inténtalo más tarde."
      action={{ label: 'Recargar', onClick: () => window.location.reload() }}
    />
  );
}
