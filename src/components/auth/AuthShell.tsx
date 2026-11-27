import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";

export type AuthPanelImage = "sign_in" | "sign_up";

type AuthShellProps = {
  title: ReactNode;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  banner?: ReactNode;
  /** Left-panel brand line. */
  panelTitle?: string;
  panelBody?: string;
  /** Decorative panel image under `/public/images/`. */
  panelImage?: AuthPanelImage;
};

const PANEL_SRC: Record<AuthPanelImage, string> = {
  sign_in: "/images/sign_in.png",
  sign_up: "/images/sign_up.png",
};

/**
 * NewProton-style auth layout — photo brand plane + overlapping white form sheet.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
  banner,
  panelTitle = "SecureFlow",
  panelBody = "SecureFlow is the safest place for regulated patient intake. Access to patient information is monitored.",
  panelImage = "sign_in",
}: AuthShellProps) {
  const panelSrc =
    panelImage === "sign_up" ? PANEL_SRC.sign_up : PANEL_SRC.sign_in;

  return (
    <div className="sf-auth relative min-h-screen overflow-x-clip bg-[var(--sf-panel)] text-[var(--sf-ink)] antialiased [font-family:var(--font-home-body),system-ui,sans-serif]">
      {/* Full-bleed brand photo (desktop) — peeks under rounded form edge */}
      <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
        <Image
          src={panelSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,16,48,0.35)_0%,rgba(10,16,48,0.15)_45%,rgba(10,16,48,0.05)_100%)]" />
      </div>

      <div className="relative grid min-h-screen w-full grid-cols-1 lg:grid-cols-2">
        {/* Brand / visual column */}
        <aside className="relative hidden min-h-screen items-center justify-center px-10 py-16 text-white lg:flex xl:px-16">
          <div className="relative z-10 mx-auto flex max-w-md flex-col items-center text-center">
            <Link
              href="/"
              className="pointer-events-auto mb-3 inline-flex flex-col items-center gap-2"
            >
              <BrandLogo size={56} priority className="rounded-xl shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)]" />
              <span className="text-[1.75rem] font-semibold tracking-tight text-white [font-family:var(--font-home-display),system-ui,sans-serif]">
                {panelTitle}
              </span>
            </Link>
            <p className="text-[0.95rem] leading-relaxed text-white/85 drop-shadow-sm">{panelBody}</p>
          </div>
        </aside>

        {/* Form sheet — rounded against the brand plane */} 
        <main className="relative flex min-h-screen min-w-0 flex-col justify-center bg-white px-6 py-10 sm:px-10 lg:rounded-l-[2.5rem] lg:px-14 lg:shadow-[-24px_0_60px_-40px_rgba(12,20,60,0.35)] xl:px-20">
          <div className="mx-auto w-full max-w-[26rem] motion-safe:animate-[auth-rise_420ms_ease-out] motion-reduce:animate-none">
            {/* Mobile brand */}
            <Link
              href="/"
              className="mb-8 inline-flex items-center gap-2.5 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
            >
              <BrandLogo size={36} className="rounded-lg" />
              <span className="text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
                SecureFlow
              </span>
            </Link>

            <header className="mb-2 space-y-2 text-left">
              <h1 className="text-[clamp(1.75rem,3vw,2rem)] font-semibold leading-tight tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-[0.9375rem]">
                {description}
              </p>
            </header>

            {banner ? <div className="mb-6">{banner}</div> : null}

            <div className="space-y-5">{children}</div>

            <div className="mt-4 text-center text-sm text-[var(--sf-muted)]">{footer}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
