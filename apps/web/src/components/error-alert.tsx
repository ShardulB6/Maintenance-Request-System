import { cn } from "@Maintenance-Request-System/ui/lib/utils";

export function ErrorAlert({ error, className }: { error: string; className?: string }) {
  return error ? (
    <p
      role="alert"
      className={cn(
        "rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive",
        className,
      )}
    >
      {error}
    </p>
  ) : null;
}
