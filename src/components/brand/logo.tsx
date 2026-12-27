import Image from "next/image";
import { cn } from "@/lib/utils";

const RATIO = 42 / 166;

export function Logo({
  className,
  width = 168,
  priority = false,
  onDark = false,
  mark = false,
}: {
  className?: string;
  width?: number;
  priority?: boolean;
  onDark?: boolean;
  mark?: boolean;
}) {
  const src = `/logo-ekipix-${mark ? "mark" : "wordmark"}${onDark ? "-dark" : ""}.svg`;
  const height = mark ? width : Math.max(1, Math.round(width * RATIO));
  return (
    <Image
      src={src}
      alt="Ekipix"
      width={width}
      height={height}
      preload={priority}
      unoptimized
      style={{ width }}
      className={cn("logo-img", className)}
    />
  );
}
