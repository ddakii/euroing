import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-[var(--soft)]", className)} />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 md:rounded-[var(--radius)] md:border md:border-[var(--border)] md:bg-[var(--surface)] md:p-5">
      <Skeleton className="hidden h-7 w-48 md:block" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-[132px] w-full rounded-[var(--radius)] md:h-12 md:rounded-lg" />
      ))}
    </div>
  );
}

export function StatSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}
