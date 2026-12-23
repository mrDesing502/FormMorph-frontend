import { Tabs as Primitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/cn';

export const Tabs = Primitive.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List
      {...props}
      className={cn('flex max-w-full gap-1 overflow-x-auto rounded-card bg-muted p-1', className)}
    />
  );
}

export function TabsTrigger({
  className,
  loading = false,
  children,
  ...props
}: ComponentProps<typeof Primitive.Trigger> & { loading?: boolean }) {
  return (
    <Primitive.Trigger
      {...props}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-control px-4 text-sm font-semibold -outline-offset-2 transition-transform duration-fast data-[state=inactive]:hover:not-disabled:bg-card active:not-disabled:scale-98 disabled:cursor-not-allowed disabled:opacity-50 data-[state=active]:bg-primary data-[state=active]:text-on-primary',
        className,
      )}
    >
      {children}
      {loading && <Spinner />}
    </Primitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content
      {...props}
      className={cn('pt-4 data-[state=active]:animate-fade-in', className)}
    />
  );
}
