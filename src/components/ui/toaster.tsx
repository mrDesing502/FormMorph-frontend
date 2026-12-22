import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { useThemePreference } from '@/lib/theme';

/** Se monta una vez. Para avisar: `toast.success('…')` de `sonner`. */
export function Toaster() {
  const theme = useThemePreference();

  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      // Por encima de la barra de navegación inferior.
      offset={{ bottom: 88 }}
      mobileOffset={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      closeButton
      containerAriaLabel="Avisos"
      icons={{
        success: <CircleCheck aria-hidden="true" className="size-5 text-primary" />,
        error: <CircleAlert aria-hidden="true" className="size-5 text-destructive" />,
        warning: <TriangleAlert aria-hidden="true" className="size-5" />,
        info: <Info aria-hidden="true" className="size-5 text-data" />,
        loading: <Spinner className="size-5" />,
        close: <X aria-hidden="true" className="size-4" />,
      }}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: 'Cerrar aviso',
        classNames: {
          toast:
            'elevation-floating flex w-full items-center gap-3 rounded-card border p-3 font-sans text-sm text-foreground',
          title: 'font-semibold',
          description: 'text-muted-foreground',
          // Sonner estiliza este botón incluso con `unstyled`: hace falta `!`.
          closeButton:
            '!static !order-last !flex !size-11 !shrink-0 !transform-none !cursor-pointer !items-center !justify-center !rounded-control !border-0 !bg-transparent !text-foreground hover:!bg-muted',
          actionButton:
            'ml-auto min-h-11 shrink-0 cursor-pointer rounded-control bg-primary px-3 font-semibold text-on-primary hover:bg-primary-hover',
        },
      }}
    />
  );
}
