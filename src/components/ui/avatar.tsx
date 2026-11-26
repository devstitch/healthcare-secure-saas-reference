import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Shadcn-style avatar root (no extra Radix dep — initials/fallback only). */
export const Avatar = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function Avatar({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          "relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[var(--sf-surface)] ring-1 ring-[var(--sf-border)]",
          className,
        )}
        {...props}
      />
    );
  },
);

export const AvatarFallback = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function AvatarFallback({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          "flex h-full w-full items-center justify-center rounded-full bg-[linear-gradient(135deg,rgba(12,95,252,0.12)_0%,rgba(21,185,254,0.18)_100%)] text-xs font-normal text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]",
          className,
        )}
        {...props}
      />
    );
  },
);
