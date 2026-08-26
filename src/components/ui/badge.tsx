import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  success: "bg-[#eef6f1] text-[#1f7a4d] border-[#cfe4d7]",
  warning: "bg-[#fbf3e8] text-[#b45309] border-[#edd6b3]",
  danger: "bg-[#f8eeee] text-[#9b1c1c] border-[#e4c8c8]",
  info: "bg-[#f3f1ed] text-[#3d4f66] border-[var(--border)]",
  brand: "bg-[var(--soft)] text-[var(--primary)] border-[color-mix(in_srgb,var(--primary)_22%,white)]",
};

export function Badge({
  className,
  tone = "info",
  ...props
}: React.ComponentProps<"span"> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] uppercase",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
