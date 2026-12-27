"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
export function Action({
  url,
  children,
  label = "Ruaj",
  className = "",
  reset = false,
}: {
  url: string;
  children: React.ReactNode;
  label?: string;
  className?: string;
  reset?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        try {
          const data = new FormData(form);
          for (const input of form.querySelectorAll<HTMLInputElement>("input[type=datetime-local]"))
            data.set(input.name, new Date(input.value).toISOString());
          if (Array.from(data.values()).some((v) => v instanceof File && v.size > 8388608)) {
            toast.error("Maksimumi 8 MB");
            return;
          }
          const response = await fetch(url, { method: "POST", body: data });
          const json = await response.json();
          if (!json.ok) {
            toast.error(json.error.message);
            return;
          }
          if (reset) form.reset();
          toast.success("U ruajt me sukses.");
          router.refresh();
        } catch {
          toast.error("Veprimi dështoi. Provoni përsëri.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button className="ek-button" disabled={busy}>
        {busy ? "Duke ruajtur…" : label}
      </button>
    </form>
  );
}
