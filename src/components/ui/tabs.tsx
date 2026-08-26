import { cn } from "@/lib/utils";

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-6 flex flex-wrap gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-1">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onChange(item.id)}
          className={cn(
            "rounded-[10px] px-3.5 py-2 text-sm font-medium transition-colors",
            value === item.id ? "bg-[var(--ink)] text-white" : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
