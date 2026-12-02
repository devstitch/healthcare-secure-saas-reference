"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type DialogProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Element that opened the dialog; focus returns here on close. */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  /** Wider panel for denser forms. */
  size?: "md" | "lg";
  /** When false, only the X control closes the dialog (default true). */
  closeOnEscape?: boolean;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  title,
  onClose,
  children,
  returnFocusRef,
  size = "md",
  closeOnEscape = true,
}: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const focusFirst = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const nodes = panel.querySelectorAll<HTMLElement>(FOCUSABLE);
    (nodes[0] ?? panel).focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    focusFirst();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const returnFocusEl = returnFocusRef?.current ?? null;

    return () => {
      const target = returnFocusEl ?? previouslyFocused;
      target?.focus?.();
    };
  }, [open, focusFirst, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const { body } = document;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      htmlOverscroll: html.style.overscrollBehavior,
    };
    // Lock page scroll + scrollbar while the modal is open (avoid layout shift).
    const scrollbarGap = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    if (scrollbarGap > 0) {
      body.style.paddingRight = `${scrollbarGap}px`;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEscape) {
        event.preventDefault();
        onClose();
      }
    };
    const blockScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node) || !panelRef.current?.contains(target)) {
        event.preventDefault();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("wheel", blockScroll, { passive: false });
    document.addEventListener("touchmove", blockScroll, { passive: false });
    return () => {
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      body.style.overflow = prev.bodyOverflow;
      body.style.paddingRight = prev.bodyPaddingRight;
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("wheel", blockScroll);
      document.removeEventListener("touchmove", blockScroll);
    };
  }, [open, onClose, closeOnEscape]);

  if (!open || !mounted) return null;

  const onKeyDownTrap = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !panelRef.current) return;
    const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (nodes.length === 0) {
      event.preventDefault();
      panelRef.current.focus();
      return;
    }
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  // Portal to body so overlay covers the fixed sidebar (z-50) and layout chrome.
  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden overscroll-none p-4 sm:p-6"
      data-testid="dialog-root"
    >
      {/* Backdrop is visual only — dismiss only via the X control (or Escape). */}
      <div
        className="absolute inset-0 bg-[rgba(12,20,48,0.42)] backdrop-blur-md"
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDownTrap}
        className={cn(
          "relative z-10 w-full rounded-2xl border-0 bg-white/80 p-5 text-[var(--sf-ink)] shadow-[0_24px_80px_-24px_rgba(12,20,48,0.55)] backdrop-blur-xl sm:p-6",
          size === "lg" ? "max-w-lg" : "max-w-md",
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2
            id={titleId}
            className="text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--sf-muted)] hover:bg-white/70 hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
