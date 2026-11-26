import { cn } from "@/lib/utils";

/** Soft Cogie-style field chrome for login/register. */
export function authFieldClassName(invalid = false, extra?: string) {
  return cn(
    "sf-auth-input h-12 px-3.5 text-[0.9375rem]",
    invalid &&
      "border border-red-500 bg-red-50 focus-visible:border-red-500 focus-visible:ring-red-500/20 focus-visible:shadow-[0_0_0_3px_rgba(239,68,68,0.18)]",
    extra,
  );
}

export function authErrorTextClassName(extra?: string) {
  return cn("mt-1.5 text-sm font-medium text-red-600", extra);
}

export function authFormErrorClassName(extra?: string) {
  return cn(
    "rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700",
    extra,
  );
}
