import { cn } from "@Maintenance-Request-System/ui/lib/utils";
import type { ComponentProps } from "react";

export function NativeSelect({
  compact = false,
  className,
  ...props
}: ComponentProps<"select"> & { compact?: boolean }) {
  return (
    <select
      className={cn(
        "border bg-background",
        compact ? "h-8 px-2 text-xs" : "h-9 px-3 text-sm",
        className,
      )}
      {...props}
    />
  );
}
