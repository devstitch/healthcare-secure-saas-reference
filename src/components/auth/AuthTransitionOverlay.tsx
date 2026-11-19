"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BrandLogo } from "@/components/brand/BrandLogo";

export type AuthTransitionVariant = "signin" | "signout";

const STATUS_LINES: Record<AuthTransitionVariant, string[]> = {
  signin: ["Signing in…", "Opening your workspace…"],
  signout: ["Signing out…", "Redirecting…"],
};

const TITLES: Record<AuthTransitionVariant, string> = {
  signin: "Welcome back",
  signout: "See you soon",
};

type AuthTransitionOverlayProps = {
  open: boolean;
  variant: AuthTransitionVariant;
  /** Optional override; defaults from variant. */
  title?: string;
};

/**
 * Brief interstitial while auth redirects — SecureFlow mark + short status.
 * Kept short so it does not feel slower than the real login/logout work.
 */
function linesFor(variant: AuthTransitionVariant): string[] {
  return variant === "signout" ? STATUS_LINES.signout : STATUS_LINES.signin;
}

function titleFor(variant: AuthTransitionVariant): string {
  return variant === "signout" ? TITLES.signout : TITLES.signin;
}

export function AuthTransitionOverlay({ open, variant, title }: AuthTransitionOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0);
  const lines = linesFor(variant);
  const heading = title ?? titleFor(variant);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setStep(0);
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const id = window.setInterval(() => {
      setStep((current) => (current < lines.length - 1 ? current + 1 : current));
    }, 450);

    return () => {
      window.clearInterval(id);
      document.body.style.overflow = prev;
    };
  }, [open, lines.length]);

  if (!open || !mounted) return null;

  const message =
    lines.find((_, index) => index === step) ?? lines.find(() => true) ?? "";

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="auth-transition-overlay"
    >
      <div
        className="absolute inset-0 bg-[rgba(12,20,48,0.42)] backdrop-blur-[3px] motion-safe:animate-[auth-overlay-fade_220ms_ease-out] motion-reduce:animate-none"
        aria-hidden
      />
      <div className="relative w-full max-w-[20rem] rounded-[1.75rem] bg-white px-8 py-10 text-center shadow-[0_24px_60px_-24px_rgba(12,20,48,0.45)] motion-safe:animate-[auth-overlay-pop_320ms_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none">
        <div className="mx-auto mb-0 flex h-16 w-16 items-center justify-center">
          <BrandLogo size={40} className="rounded-lg" />
        </div>
        <p className="text-xl font-semibold tracking-tight text-[var(--sf-ink,#171b26)] [font-family:var(--font-home-display),system-ui,sans-serif]">
          {heading}
        </p>
        <p
          key={`${variant}-${step}`}
          className="mt-1.5 min-h-[1.25rem] text-sm text-[var(--sf-muted,#5b6475)] motion-safe:animate-[auth-status-swap_360ms_ease-out] motion-reduce:animate-none"
          data-testid="auth-transition-status"
        >
          {message}
        </p>
        <div
          className="mx-auto mt-7 h-9 w-9 rounded-full border-[3px] border-[rgba(12,95,252,0.18)] border-t-[var(--sf-blue,#0c5ffc)] motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden
        />
      </div>
    </div>,
    document.body,
  );
}
