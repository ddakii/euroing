import Image from "next/image";
import { cn } from "@/lib/utils";

const RATIO = 111 / 407;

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
  const src = mark
    ? onDark
      ? "/euroing-icon-white.png"
      : "/euroing-icon-teal.png"
    : onDark
      ? "/euroing-logo-white.png"
      : "/euroing-logo-teal.png";
  const height = mark ? width : Math.max(1, Math.round(width * RATIO));
  return (
    <Image
      src={src}
      alt="EUROING"
      width={width}
      height={height}
      priority={priority}
      className={cn("logo-img", className)}
    />
  );
}
