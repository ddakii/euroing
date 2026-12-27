import { Button } from "@/components/ui/button";
export function Pagination({
  page,
  total,
  take,
  onChange,
}: {
  page: number;
  total: number;
  take: number;
  onChange: (page: number) => void;
}) {
  if (total <= take) return null;
  return (
    <div className="ek-row my-4">
      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => onChange(page - 1)}>
        ← Mbrapa
      </Button>
      <span className="text-sm">
        {page} / {Math.ceil(total / take)} · {total} gjithsej
      </span>
      <Button variant="outline" size="sm" disabled={page * take >= total} onClick={() => onChange(page + 1)}>
        Tjetër →
      </Button>
    </div>
  );
}
