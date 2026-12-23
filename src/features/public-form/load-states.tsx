import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function PublicFormLoading() {
  return (
    <SkeletonGroup label="Cargando el formulario…" className="flex-1 gap-4">
      <Skeleton className="h-2 w-full" />
      <div className="flex flex-1 flex-col justify-center gap-4">
        <Skeleton className="h-8 w-4/5" />
        <Skeleton className="h-11 w-full" />
      </div>
      <Skeleton className="h-12 w-full" />
    </SkeletonGroup>
  );
}
