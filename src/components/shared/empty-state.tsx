import { Inbox } from "lucide-react";

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--soft)]">
        <Inbox className="h-4 w-4 text-[var(--muted)]" />
      </div>
      <p className="text-sm font-medium text-[var(--ink)]">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-[var(--muted)]">{description}</p> : null}
    </div>
  );
}
