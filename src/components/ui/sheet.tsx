import { Dialog as Primitive } from 'radix-ui';
import { OverlayContent, type OverlayContentProps } from '@/components/ui/overlay-parts';
import { cn } from '@/lib/cn';

export const Sheet = Primitive.Root;
export const SheetTrigger = Primitive.Trigger;
export const SheetClose = Primitive.Close;

/** Panel inferior en móvil y lateral derecho desde 768 px. */
export function SheetContent({ className, ...props }: OverlayContentProps) {
  return (
    <OverlayContent
      {...props}
      className={cn(
        'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-block border-t',
        'md:top-0 md:left-auto md:max-h-none md:w-96 md:rounded-none md:rounded-l-block md:border-t-0 md:border-l',
        'data-[state=open]:animate-sheet-up-in data-[state=closed]:animate-sheet-up-out',
        'md:data-[state=open]:animate-sheet-right-in md:data-[state=closed]:animate-sheet-right-out',
        className,
      )}
    />
  );
}
