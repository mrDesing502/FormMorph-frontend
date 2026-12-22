import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Decorativo: quien lo usa dice «cargando» con aria-busy o con texto. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden="true" className={cn('size-4 animate-spin', className)} />;
}
