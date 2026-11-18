import type { ReactNode } from "react";
import { headers } from "next/headers";
import { Familjen_Grotesk, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/components/providers/AppProviders";
import { getOptionalSessionUser } from "@/server/auth/get-session-user";
import "./globals.css";

/** Nonce CSP requires a fresh HTML response per request (Next.js CSP docs). */
export const dynamic = "force-dynamic";

const display = Familjen_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-home-display",
  display: "swap",
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-home-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-home-mono",
  display: "swap",
});

export const metadata = {
  title: "SecureFlow",
  description: "Secure client onboarding and document intake portal",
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
  const initialSession = user ? { id: user.id, role: user.role, email: user.email } : null;

  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <AppProviders initialSession={initialSession}>{children}</AppProviders>
      </body>
    </html>
  );
}
