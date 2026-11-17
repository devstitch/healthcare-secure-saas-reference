"use client";

import { toast as sonnerToast } from "sonner";

export type ToastVariant = "success" | "error";

export type ToastInput = {
  variant?: ToastVariant;
  /** Must not contain PII, tokens, or document contents. */
  message: string;
};

/** App toast helper — backed by shadcn Sonner. */
export function toast(input: ToastInput): void {
  const variant = input.variant ?? "success";
  if (variant === "error") {
    sonnerToast.error(input.message);
    return;
  }
  sonnerToast.success(input.message);
}

/** Hook-shaped API for call sites that prefer `const { toast } = useToast()`. */
export function useToast(): { toast: (input: ToastInput) => void } {
  return { toast };
}
