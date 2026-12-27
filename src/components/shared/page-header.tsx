export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap gap-4 items-center justify-between border-b border-[var(--border)] pb-5">
      <div className="animate-rise min-w-0">
        <h1 className="text-[25px] font-bold leading-tight tracking-[-0.03em] text-[var(--ink)]">{title}</h1>
        {description ? <p className="mt-1.5 text-sm text-[var(--muted)]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
