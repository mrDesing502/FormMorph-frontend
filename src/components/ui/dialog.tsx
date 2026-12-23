import { Dialog as Primitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { MODAL_CLASS } from '@/components/ui/overlay-class';
import { OverlayContent, type OverlayContentProps } from '@/components/ui/overlay-parts';
import { cn } from '@/lib/cn';

/* Usa <DialogTrigger> para abrirlo: así el foco vuelve a él al cerrar. */
export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({ className, ...props }: OverlayContentProps) {
  return <OverlayContent {...props} className={cn(MODAL_CLASS, className)} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div {...props} className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} />
  );
}
