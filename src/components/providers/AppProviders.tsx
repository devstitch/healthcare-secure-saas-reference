"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createAppQueryClient, setAppQueryClient } from "@/client/api";
import { SessionProvider } from "@/components/providers/SessionProvider";
import type { SessionUser } from "@/client/session";
import { Toaster } from "@/components/ui/sonner";

export function AppProviders({
  children,
  initialSession,
}: {
  children: ReactNode;
  /** Resolved by the root layout on the server; null = signed out. */
  initialSession: SessionUser | null;
}) {
  const [client] = useState(() => {
    const qc = createAppQueryClient();
    setAppQueryClient(qc);
    return qc;
  });
  return (
    <QueryClientProvider client={client}>
      <SessionProvider initialUser={initialSession}>
        {children}
        <Toaster />
      </SessionProvider>
    </QueryClientProvider>
  );
}
