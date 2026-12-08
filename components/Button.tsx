import type { ComponentProps } from "react";

/**
 * The one button style, so the styling pass has a single place to change. A
 * button with aria-pressed set shows as selected.
 */
export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background ${className}`}
      {...props}
    />
  );
}
