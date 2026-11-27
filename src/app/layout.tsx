import type { ReactNode } from "react";
import { headers } from "next/headers";
import localFont from "next/font/local";
import { AppProviders } from "@/components/providers/AppProviders";
import { getOptionalSessionUser } from "@/server/auth/get-session-user";
import "./globals.css";

/** Nonce CSP requires a fresh HTML response per request (Next.js CSP docs). */
export const dynamic = "force-dynamic";

/** FH-22: self-hosted — Docker build must not fetch Google Fonts over the network. */
const display = localFont({
  src: [
    { path: "./fonts/familjen-grotesk-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/familjen-grotesk-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-home-display",
  display: "swap",
});

const body = localFont({
  src: [
    { path: "./fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-home-body",
  display: "swap",
});

const mono = localFont({
  src: [
    { path: "./fonts/jetbrains-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/jetbrains-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-home-mono",
  display: "swap",
});

export const metadata = {
  title: "SecureFlow",
  description: "Secure healthcare patient intake portal",
  icons: {
    icon: [{ url: "/nav_ico.ico", type: "image/x-icon" }],
    shortcut: "/nav_ico.ico",
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Touch headers so Next extracts the middleware CSP nonce for scripts.
  await headers();
  // Resolve the session on the server so the client never has to probe /api/me on load
  // (no 401 noise on public pages). Only the /api/me fields cross into the client.
  const user = await getOptionalSessionUser();
  const initialSession = user
    ? { id: user.id, role: user.role, displayName: user.displayName, email: user.email }
    : null;

  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <AppProviders initialSession={initialSession}>{children}</AppProviders>
      </body>
    </html>
  );
}
