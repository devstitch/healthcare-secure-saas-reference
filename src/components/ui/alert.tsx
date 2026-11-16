import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "destructive" | "success";
};

export function Alert({ className, variant = "default", ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        "relative w-full rounded-lg border px-4 py-3 text-sm",
        variant === "destructive" && "border-destructive/50 text-destructive",
        variant === "success" && "border-primary/40 text-foreground",
        variant === "default" && "border-border text-foreground",
        className,
      )}
      {...props}
    />
  );
}
