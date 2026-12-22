import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { OVERLAY_CLASS } from '@/components/ui/overlay-class';
import { cn } from '@/lib/cn';

export type OverlayContentProps = Omit<ComponentProps<typeof Dialog.Content>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
};

/** Cuerpo común de diálogo y panel: fondo, título obligatorio y botón de cerrar. */
export function OverlayContent({
  title,
  description,
  className,
  children,
  ...props
}: OverlayContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className={OVERLAY_CLASS} />
      <Dialog.Content
        {...props}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'elevation-floating fixed z-50 flex flex-col gap-4 overflow-y-auto p-6',
          className,
        )}
      >
        <div className="pr-10">
          <div className="flex min-w-0 flex-col gap-1">
            <Dialog.Title className="font-display text-xl font-semibold break-words">
              {title}
            </Dialog.Title>
            {description && (
              <Dialog.Description className="text-sm text-muted-foreground">
                {description}
              </Dialog.Description>
            )}
          </div>
        </div>
        {children}
        {/* Al final del DOM: el foco inicial cae en el contenido, no en «Cerrar». */}
        <Dialog.Close asChild>
          <Button size="icon" variant="ghost" aria-label="Cerrar" className="absolute top-3 right-3">
            <X aria-hidden="true" className="size-5" />
          </Button>
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
