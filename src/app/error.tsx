"use client";

import { useEffect } from "react";
import { AppErrorFallback } from "@/components/errors/AppErrorFallback";

type DigestedError = Error & { digest?: string };

export default function AppError({
  error,
  reset,
}: {
  error: DigestedError;
  reset: () => void;
}) {
  const requestId =
    (typeof error.digest === "string" && error.digest.length > 0 && error.digest) ||
    "unknown";

  useEffect(() => {
    // Do not log stack or PII to the console in production UI paths.
  }, [error]);

  return <AppErrorFallback requestId={requestId} onReset={reset} />;
}
